/* ------------------------------------------------------------------
   Midlife Mystic: the “Let’s talk” form, usable from any page.
   Add <script src="talk.js" defer></script> (with the right path), and
   give any link or button the attribute data-talk to open it.
   A link to any page with #talk at the end also opens it on arrival.

   FORM_ENDPOINT: where requests are sent (e.g. a Formspree URL).
     Until it’s set, requests are NOT sent anywhere.
------------------------------------------------------------------- */
(function () {
  const FORM_ENDPOINT = "";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(.22,1,.36,1)";
  const ARROW = '<span class="arrow" aria-hidden="true">→</span>';
  const chip = (type, name, v) => `<label class="opt-chip"><input type="${type}" name="${name}" value="${v}"><span>${v}</span></label>`;
  const chips = (type, name, list) => list.map(v => chip(type, name, v)).join("");

  document.body.insertAdjacentHTML("beforeend", `
<dialog id="dlg" aria-labelledby="dlg-title">
  <div class="dlg-head">
    <div class="steps" aria-hidden="true"><i class="on"></i><i></i><i></i><i></i></div>
    <span class="stepcount" id="stepcount">1 of 4</span>
    <button class="x" type="button" data-close aria-label="Close">✕</button>
  </div>
  <form id="form" novalidate>
    <div class="fstep on" data-step="1">
      <h2 id="dlg-title">What conversations <em>are you interested in?</em></h2>
      <p class="hint">Pick as many as you like.</p>
      <div class="opts stack" role="group" aria-labelledby="dlg-title">
        ${chips("checkbox", "conversations", ["The evolution of consciousness", "The creative process", "Marketing"])}
      </div>
    </div>
    <div class="fstep" data-step="2">
      <h2 id="q-format">In what context <em>would you like to have them?</em></h2>
      <p class="hint">We run our own group programs, host them on site at businesses, and take on a limited number of one-on-one clients.</p>
      <div class="opts stack" role="group" aria-labelledby="q-format">
        ${chips("checkbox", "format", ["One-on-one", "Group programs"])}
      </div>
    </div>
    <div class="fstep" data-step="3">
      <h2 id="q-work">What type of work <em>do you do?</em></h2>
      <div class="field"><textarea id="f-work" name="work" aria-labelledby="q-work" placeholder="What do you do?"></textarea></div>
      <div class="field"><label for="f-site">Website or social <span class="opt">(optional)</span></label><input id="f-site" name="website" type="text" placeholder="yourwork.com or @handle"></div>
      <div class="field">
        <span class="q" id="q-team">How many people are you?</span>
        <div class="opts" role="radiogroup" aria-labelledby="q-team">
          ${chips("radio", "team", ["Just me", "2–10", "11–50", "51–250", "251–1,000", "1,000+"])}
        </div>
      </div>
      <div class="field">
        <span class="q" id="q-spend">Roughly how much do you spend on marketing each month?</span>
        <div class="opts" role="radiogroup" aria-labelledby="q-spend">
          ${chips("radio", "ad_spend", ["Nothing yet", "Under $1k", "$1k–$10k", "$10k–$50k", "$50k–$250k", "$250k+"])}
        </div>
      </div>
    </div>
    <div class="fstep" data-step="4">
      <h2>How can we <em>reach you?</em></h2>
      <div class="row2">
        <div class="field"><label for="f-name">Your name</label><input id="f-name" name="name" type="text" autocomplete="name" required></div>
        <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>
      </div>
      <div class="field"><label for="f-msg">Anything you’d like to tell us? <span class="opt">(optional)</span></label><textarea id="f-msg" name="message"></textarea></div>
      <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
    </div>
    <div class="fstep" data-step="done">
      <h2>Thank you.<br><em>We’ll be in touch.</em></h2>
      <p class="hint">We appreciate your interest in what we’re doing, and we’re excited to have more authentic conversations with people like you doing meaningful work in the world. We look forward to being in touch soon.</p>
    </div>
    <p class="err" id="err" role="alert"></p>
    <div class="dlg-foot" id="foot">
      <button type="button" class="back" id="back" hidden>← Back</button>
      <button type="submit" class="btn" id="next">Continue ${ARROW}</button>
    </div>
  </form>
</dialog>`);

  const dlg = $("#dlg"), form = $("#form"), err = $("#err");
  const steps = ["1", "2", "3", "4"];
  let cur = 0, sent = false, busy = false;

  /* while any modal is open, only the modal scrolls, and the page stays exactly where it was */
  /* every dialog fades out instead of vanishing */
  function softClose(dg) {
    if (!dg.open || dg.classList.contains("closing")) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return dg.close();
    dg.classList.add("closing");
    setTimeout(() => { dg.classList.remove("closing"); dg.close(); }, 340);
  }
  window.MMClose = softClose;
  $$("dialog").forEach(dg => dg.addEventListener("cancel", e => { e.preventDefault(); softClose(dg); }));

  let lockY = 0;
  function lock(on) {
    const root = document.documentElement, body = document.body;
    if (on && !root.classList.contains("lock")) {
      lockY = scrollY; root.classList.add("lock"); body.style.top = -lockY + "px";
    } else if (!on && root.classList.contains("lock")) {
      root.classList.remove("lock"); body.style.top = "";
      const prev = root.style.scrollBehavior; root.style.scrollBehavior = "auto";
      scrollTo(0, lockY); root.style.scrollBehavior = prev;
    }
  }
  $$("dialog").forEach(dg => new MutationObserver(() => lock(!!$("dialog[open]")))
    .observe(dg, { attributes: true, attributeFilter: ["open"] }));

  /* tapping an option shouldn't move focus (on phones that can scroll the screen) */
  $$(".opt-chip", form).forEach(l => l.addEventListener("mousedown", e => e.preventDefault()));

  function header(i) {
    $$(".steps i", dlg).forEach((b, k) => b.classList.toggle("on", k <= i));
    $("#stepcount").textContent = `${i + 1} of ${steps.length}`;
    $("#back").hidden = i === 0;
    $("#next").innerHTML = (i === steps.length - 1 ? "Send " : "Continue ") + ARROW;
    err.textContent = "";
  }

  /* move between steps: the old one drifts out, the box eases to its new height, the new one drifts in */
  function goTo(name, dir, done) {
    const from = $(".fstep.on", form), to = $(`.fstep[data-step="${name}"]`, form);
    if (from === to) { if (done) done(); return; }
    if (reduce || !dlg.open) {
      from.classList.remove("on"); to.classList.add("on"); if (done) done(); return;
    }
    busy = true;
    const h0 = form.offsetHeight;
    from.animate([{ opacity: 1, transform: "none", filter: "blur(0)" },
                  { opacity: 0, transform: `translateX(${-28 * dir}px)`, filter: "blur(4px)" }],
                 { duration: 240, easing: "cubic-bezier(.55,0,.45,1)" }).onfinish = () => {
      from.classList.remove("on"); to.classList.add("on");
      if (done) done();
      const h1 = form.offsetHeight;
      form.style.overflow = "hidden";
      form.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 520, easing: EASE })
        .onfinish = () => { form.style.overflow = ""; };
      [...to.children].forEach((c, k) => c.animate(
        [{ opacity: 0, transform: `translateX(${28 * dir}px)`, filter: "blur(4px)" },
         { opacity: 1, transform: "none", filter: "blur(0)" }],
        { duration: 640, delay: 40 + k * 60, easing: EASE, fill: "backwards" }));
      dlg.scrollTo({ top: 0 });
      setTimeout(() => { busy = false; }, 300);
    };
  }
  function show(i) {
    const dir = i >= cur ? 1 : -1;
    cur = i; header(i);
    goTo(steps[i], dir, () => {
      const first = $(`.fstep[data-step="${steps[i]}"] input:not([type=checkbox]):not([type=radio]), .fstep[data-step="${steps[i]}"] textarea`, form);
      if (first && matchMedia("(pointer:fine)").matches) first.focus({ preventScroll: true });
    });
  }
  function finish() {
    sent = true;
    $$(".steps i", dlg).forEach(b => b.classList.add("on"));
    $("#stepcount").textContent = "Sent";
    err.textContent = "";
    goTo("done", 1, () => { $("#foot").style.display = "none"; });
  }
  function open() {
    if (!sent) { header(cur); }
    if (!dlg.open) dlg.showModal();
  }
  window.MMTalk = { open };

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-talk]");
    if (!t) return;
    e.preventDefault(); open();
  });
  if (location.hash === "#talk") { history.replaceState(null, "", location.pathname + location.search); open(); }

  $("[data-close]", dlg).addEventListener("click", () => softClose(dlg));
  dlg.addEventListener("click", e => { if (e.target === dlg) softClose(dlg); });
  $("#back").addEventListener("click", () => { if (!busy) show(Math.max(0, cur - 1)); });

  function validStep(i) {
    const step = $(`.fstep[data-step="${steps[i]}"]`, form);
    for (const el of $$("input[required], textarea[required]", step)) {
      if (!el.value.trim()) { err.textContent = "A couple of things are still blank."; el.focus(); return false; }
      if (el.type === "email" && !/^\S+@\S+\.\S+$/.test(el.value.trim())) { err.textContent = "That email doesn’t look quite right."; el.focus(); return false; }
    }
    return true;
  }
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (busy || !validStep(cur)) return;
    if (cur < steps.length - 1) { show(cur + 1); return; }
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    data.conversations = fd.getAll("conversations").join(", ");
    data.format = fd.getAll("format").join(", ");
    if (data._gotcha) { finish(); return; }
    delete data._gotcha;
    data._subject = `Let’s talk: ${data.name}`;
    const btn = $("#next"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      if (FORM_ENDPOINT) {
        const res = await fetch(FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error("bad status " + res.status);
      } else {
        console.warn("FORM_ENDPOINT is not set; this request was not sent anywhere:", data);
      }
      finish();
    } catch (x) {
      header(cur);
      err.textContent = "Something went wrong sending that. Please try again in a moment.";
    } finally { btn.disabled = false; }
  });
})();
