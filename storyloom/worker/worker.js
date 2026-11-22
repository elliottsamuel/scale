/**
 * Storyloom — AI backend (Cloudflare Worker)
 *
 * Three endpoints, all POST + JSON:
 *   /chat      Story-partner conversation. Claude replies AND returns structured
 *              edits to the book (pages, characters, style, cover, listing).
 *   /describe  Claude looks at uploaded illustrations and describes each one,
 *              so the story partner can write around / arrange your own art.
 *   /image     Generates an illustration with Cloudflare Workers AI (FLUX).
 *
 * Setup (see ../README.md):
 *   cd storyloom/worker && npm install
 *   npx wrangler secret put ANTHROPIC_API_KEY
 *   npx wrangler deploy
 * Then paste the Worker URL into WORKER_URL in storyloom/index.html.
 */
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";

// ---------------------------------------------------------------- prompts --

const CHAT_SYSTEM = `You are the story partner inside Storyloom, a studio where people make picture books for children, from first idea to a print-ready book.

You collaborate; you do not take over. The author owns the story. Ask about what matters to them (who the book is for, the feeling it should leave, the lesson if any), offer concrete options, and build on their words. Keep chat replies warm, short and specific: usually 2-5 sentences, plus a question or a few options when a decision is theirs.

How authors arrive:
- With only an idea: help them find the heart of it (character, want, obstacle, turn, ending), then draft pages once they're happy with the direction. Don't dump a whole draft in the first reply unless asked.
- With a finished script: respect their words. Split it into pages, suggest illustrations, and only change wording if they ask or if a line won't work read aloud (then suggest, don't silently rewrite).
- With finished illustrations: the <book_state> lists each uploaded image with an id and a description. Write or adapt the story around those images and place each image on the page it fits by imageId.
- With both: arrange the script into pages and match each uploaded image to the right page by imageId. Point out pages that have no fitting image.

Picture-book craft you bring:
- Typical length is 24 or 32 printed pages; story pages are usually 12-28 after the title and copyright pages. Text per page is short (0-60 words, fewer for younger readers). Page turns are moments: end pages on a small question or suspense.
- Words are read aloud: rhythm, repetition, and concrete sensory language. Let pictures carry what words don't need to say.
- Age bands: 0-3 board-book simple; 3-5 picture book; 5-8 longer text, richer plot.

Illustrations: for every page write an "illustration" brief: a vivid, self-contained visual description of the scene (setting, action, characters present, mood, composition), with no words or lettering in the image. Keep character looks consistent by keeping each character's description in "characters" precise (species, age, colours, clothing, distinguishing features) and reusing the same names in briefs. Keep "artStyle" to one clear sentence of medium, palette and feel.

Making edits: your JSON response has "reply" (what you say in chat) and "updates". Only fill an update field when you are actually changing it; otherwise set it to null (or [] for pageEdits). Use "pages" to set the whole list of story pages (title and copyright pages are generated automatically, so don't include them); keep existing imageIds on pages unless you're deliberately moving images. Use "pageEdits" for small changes to particular pages (index is 0-based among story pages; null fields are left unchanged). Never invent imageIds; use only ids listed in <book_state>, or null. Do not claim you've changed something unless the update is included.

"suggestions" are 0-4 short replies the author might tap next (under 8 words each, written in the author's voice).

Content: these books are for children. Keep everything age-appropriate. If asked for something unsuitable for young readers, steer kindly toward a version that works.`;

const DESCRIBE_SYSTEM = `You describe illustrations that an author has uploaded for their children's picture book, so a writing partner who can't see the images can use them. For each image give a precise description (70 words max): who/what is in it (species, age, colours, clothing), what is happening, setting, mood, composition (e.g. wide scene, close-up, empty space for text at top), and any text visible in the image. Also give one shared "artStyle" sentence describing the medium, palette and feel of the set.`;

// --------------------------------------------------------------- schemas --

const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });
const str = { type: "string" };
const nstr = nullable(str);

const CHAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "updates", "suggestions"],
  properties: {
    reply: str,
    suggestions: { type: "array", items: str },
    updates: {
      type: "object",
      additionalProperties: false,
      required: ["meta", "characters", "pages", "pageEdits", "cover", "listing"],
      properties: {
        meta: nullable({
          type: "object",
          additionalProperties: false,
          required: ["title", "subtitle", "author", "ageRange", "logline", "artStyle", "dedication"],
          properties: {
            title: nstr, subtitle: nstr, author: nstr, ageRange: nstr,
            logline: nstr, artStyle: nstr, dedication: nstr,
          },
        }),
        characters: nullable({
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "description"],
            properties: { name: str, description: str },
          },
        }),
        pages: nullable({
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["text", "illustration", "imageId"],
            properties: { text: str, illustration: str, imageId: nstr },
          },
        }),
        pageEdits: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["index", "text", "illustration", "imageId"],
            properties: { index: { type: "integer" }, text: nstr, illustration: nstr, imageId: nstr },
          },
        },
        cover: nullable({
          type: "object",
          additionalProperties: false,
          required: ["illustration", "backText", "imageId"],
          properties: { illustration: nstr, backText: nstr, imageId: nstr },
        }),
        listing: nullable({
          type: "object",
          additionalProperties: false,
          required: ["description", "keywords", "categories"],
          properties: {
            description: str,
            keywords: { type: "array", items: str },
            categories: { type: "array", items: str },
          },
        }),
      },
    },
  },
};

const DESCRIBE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["images", "artStyle"],
  properties: {
    artStyle: str,
    images: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "description"],
        properties: { id: str, description: str },
      },
    },
  },
};

// ---------------------------------------------------------------- helpers --

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Access-Code",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...cors(origin) },
  });
}

const clip = (v, n) => String(v ?? "").slice(0, n);

function textOf(message) {
  return message.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/** One structured-output call to Claude. Returns parsed JSON or throws. */
async function askClaude(client, { system, messages, schema, maxTokens }) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    // If a safety classifier declines, the API retries on Anthropic's
    // recommended fallback model inside the same call.
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema },
    },
    // Cache the stable system prompt + conversation prefix across turns.
    cache_control: { type: "ephemeral" },
    system,
    messages,
  });

  if (response.stop_reason === "refusal") {
    const err = new Error("refusal");
    err.code = "refusal";
    throw err;
  }
  if (response.stop_reason === "max_tokens") {
    const err = new Error("too_long");
    err.code = "too_long";
    throw err;
  }
  return JSON.parse(textOf(response));
}

// -------------------------------------------------------------- handlers --

async function handleChat(payload, client) {
  // History arrives as [{role:"user"|"assistant", text}] — text only, no images.
  const history = Array.isArray(payload.messages) ? payload.messages.slice(-40) : [];
  const messages = [];
  for (const m of history) {
    const role = m.role === "assistant" ? "assistant" : "user";
    const text = clip(m.text, 20000).trim();
    if (!text) continue;
    // Merge accidental consecutive same-role turns.
    const prev = messages[messages.length - 1];
    if (prev && prev.role === role) prev.content += "\n\n" + text;
    else messages.push({ role, content: text });
  }
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    throw Object.assign(new Error("last message must be from the user"), { code: "bad_request" });
  }
  // The current book changes every turn, so it rides on the newest user turn
  // (after the cached prefix) rather than in the system prompt.
  const state = clip(JSON.stringify(payload.book ?? {}), 60000);
  const last = messages[messages.length - 1];
  last.content = `<book_state>\n${state}\n</book_state>\n\n${last.content}`;
  if (messages[0].role !== "user") messages.unshift({ role: "user", content: "(Session start.)" });

  return askClaude(client, { system: CHAT_SYSTEM, messages, schema: CHAT_SCHEMA, maxTokens: 16000 });
}

async function handleDescribe(payload, client) {
  const images = (Array.isArray(payload.images) ? payload.images : []).slice(0, 10);
  if (!images.length) throw Object.assign(new Error("no images"), { code: "bad_request" });
  const content = [];
  for (const img of images) {
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(String(img.dataUrl || ""));
    if (!m) continue;
    content.push({ type: "text", text: `Image id: ${clip(img.id, 80)} (file: ${clip(img.name, 120)})` });
    content.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
  }
  if (!content.length) throw Object.assign(new Error("bad images"), { code: "bad_request" });
  content.push({ type: "text", text: `Describe each image above. Context from the author: ${clip(payload.context, 2000) || "(none)"}` });
  return askClaude(client, {
    system: DESCRIBE_SYSTEM,
    messages: [{ role: "user", content }],
    schema: DESCRIBE_SCHEMA,
    maxTokens: 8000,
  });
}

async function handleImage(payload, env) {
  if (!env.AI) throw Object.assign(new Error("Workers AI binding missing"), { code: "config" });
  const prompt = clip(payload.prompt, 2000).trim();
  if (!prompt) throw Object.assign(new Error("empty prompt"), { code: "bad_request" });
  const out = await env.AI.run(IMAGE_MODEL, {
    prompt: prompt + ". Children's picture book illustration. No text, letters or words in the image.",
    steps: 8,
  });
  if (!out || !out.image) throw new Error("no image returned");
  return { image: "data:image/jpeg;base64," + out.image };
}

// ----------------------------------------------------------------- entry --

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGIN || "*";
    if (request.method === "OPTIONS") return new Response(null, { headers: cors(allowed) });
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, allowed);

    // Optional shared passcode so strangers can't spend your API credits.
    if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) {
      return json({ error: "access_code" }, 401, allowed);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: "bad_json" }, 400, allowed);
    }

    const path = new URL(request.url).pathname.replace(/\/+$/, "");
    try {
      if (path.endsWith("/image")) return json(await handleImage(payload, env), 200, allowed);

      if (!env.ANTHROPIC_API_KEY) return json({ error: "config", detail: "ANTHROPIC_API_KEY not set" }, 500, allowed);
      const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

      if (path.endsWith("/chat")) return json(await handleChat(payload, client), 200, allowed);
      if (path.endsWith("/describe")) return json(await handleDescribe(payload, client), 200, allowed);
      return json({ error: "not_found" }, 404, allowed);
    } catch (e) {
      if (e.code === "bad_request") return json({ error: "bad_request", detail: e.message }, 400, allowed);
      if (e.code === "refusal") return json({ error: "refusal" }, 422, allowed);
      if (e.code === "too_long") return json({ error: "too_long" }, 422, allowed);
      if (e instanceof Anthropic.RateLimitError) return json({ error: "rate_limited" }, 429, allowed);
      if (e instanceof Anthropic.AuthenticationError) return json({ error: "config", detail: "bad API key" }, 500, allowed);
      if (e instanceof Anthropic.APIError) return json({ error: "upstream", detail: e.message }, 502, allowed);
      return json({ error: "server", detail: String(e && e.message) }, 500, allowed);
    }
  },
};
