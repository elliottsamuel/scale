# Storyloom

Make a children's picture book with an AI story partner, from first idea to
print-ready files for print-on-demand.

Served at `/storyloom/`. Like the other apps here it's a single
self-contained `index.html` with no build step. The AI lives in a small
Cloudflare Worker in [`worker/`](worker/).

## What it does

**Four ways in**

| You bring | Storyloom helps with |
|---|---|
| 💡 Just an idea | Developing the story in conversation, then drafting pages, characters, an art style and every illustration |
| 📝 A finished script | Splitting it into pages (your wording kept), writing illustration briefs, painting the art |
| 🎨 Finished illustrations | Claude looks at each image, then you build the story around them together |
| 📚 Both | Arranging the script into pages and matching each of your images to the right page |

**The studio**

- **Chat:** a story partner (Claude) that talks the book through with you
  *and* edits it directly: pages, characters, art style, cover, blurb and store
  listing. Every AI change can be undone in one click.
- **Pages:** edit text and illustration briefs, reorder, pick a layout per page
  (text over art, art above text, art only, text only), paint pictures with AI,
  upload your own art, or pick from your image library.
- **Story & style:** title, author, dedication, book size, art style, and a
  character sheet that's sent with every illustration so characters stay
  consistent. Cover art and back-cover blurb.
- **Preview:** a flip-through of the whole printed book, spread by spread,
  including the front and back cover.
- **Publish:** a readiness checklist (missing art, low-resolution images, AI
  disclosure), **print-ready PDFs** (interior at 300 DPI with bleed, plus a
  wraparound cover with the spine width calculated), a price/royalty calculator,
  an AI-written store listing, and step-by-step instructions for
  **Amazon KDP**, **Lulu** and **IngramSpark**.

Books are saved in the browser (IndexedDB). *Download project file* exports a
book with all its images for backup or moving between devices.

### Print specs it produces

- Trim sizes: 8.5×8.5 (most popular for picture books), 8.25×8.25, 8×10,
  8.5×11, 6×9.
- Interior: title page + copyright/dedication page + story pages, padded with
  blank pages to an even count of at least 24 (the common POD minimum).
- Bleed: KDP style (0.125" on the outside edge, top and bottom) or Lulu/IngramSpark
  style (0.125" on all sides), chosen by the selected platform.
- Cover: back + spine + front with 0.125" bleed and a clear area for the ISBN
  barcode. KDP's per-page spine formula is built in; for Lulu/IngramSpark, paste
  the spine width from their cover template.

### Honest limits

- **Image resolution.** The AI image model makes 1024 px pictures. That's
  about 117 DPI on an 8.5" page, below the 300 DPI printers want. The checklist
  flags this. For sharp print, run AI images through an upscaler and re-upload
  them, or upload high-res art.
- **Listing for sale is done on the platform.** KDP, Lulu and IngramSpark don't
  offer a public API for creating store listings, so Storyloom gets you to the
  upload step with correct files, listing copy and a checklist. You click
  publish in your own account. (Lulu's Print API could later be wired in for
  automated order fulfilment from your own store.)
- **AI disclosure.** KDP asks whether content is AI-generated. Storyloom
  reminds you and notes AI-assisted illustrations on the copyright page.

## Turning on the AI

The site works without AI: you can write, upload, arrange, preview and export
by hand. To turn on the story partner and illustration painting, deploy the
Worker:

```bash
cd storyloom/worker
npm install
npx wrangler secret put ANTHROPIC_API_KEY   # your Claude API key
npx wrangler deploy
```

Then either paste the Worker URL into `WORKER_URL` near the top of the
`<script>` in `index.html`, or open **AI** (top right of the site) and paste
it there. That setting is saved per browser.

The Worker needs:

- `ANTHROPIC_API_KEY` (secret): used for the story conversation and for
  reading uploaded illustrations, with Claude (`claude-opus-5-5`).
- A **Workers AI** binding named `AI` (already in `wrangler.toml`): used for
  illustrations with FLUX.1 [schnell].
- Optional `ACCESS_CODE` (secret): if set, the site must send the same code
  (entered in the AI settings dialog). Recommended, since anyone who finds the
  Worker URL could otherwise spend your API credits.
- Optional `ALLOWED_ORIGIN` var to lock CORS to your site.

### Endpoints

| Path | What it does |
|---|---|
| `POST /chat` | `{ book, messages }` → `{ reply, updates, suggestions }`. Claude replies and returns structured edits (JSON schema enforced) that the site applies to the book. |
| `POST /describe` | `{ images: [{ id, name, dataUrl }] }` → descriptions of uploaded art plus a shared style sentence. |
| `POST /image` | `{ prompt }` → `{ image: dataURL }` from Workers AI. |
