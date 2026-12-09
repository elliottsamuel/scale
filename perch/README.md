# Perch: welcome home

**A gentle companion for people navigating medical care, and the people who care for them.**

Perch is a productivity app for people navigating medical crisis, starting at
discharge. It helps patients and caregivers (first, parents of medically
complex children) keep track of medicines, appointments and logistics, and it
is built around the biggest problem they face: **guilt.** Nothing in Perch is
ever overdue, nothing turns red, and rest counts.

See **[PLAN.md](PLAN.md)** for the full product thinking: the guilt-free
rules, what the hospital gave that home doesn't, the five branches ↔ the five
domains of post-traumatic growth, and the roadmap.

## What's in the MVP

- **Welcome flow**: one guided breath, who you're caring for, where you are
  right now (in the hospital, recently home, or caring at home) and the date
  it began, a promise (no overdue, no streaks), and how Perch is arranged.
- **Your journey**: look back a week, a month or three months; how each month
  has felt; a timeline of moments; growth reflections over time.
- **Settle in**: a 5-minute guided lift of the essentials out of discharge
  papers: who to call, warning signs, medicines, follow-ups, pharmacy.
- **Three places**: **Nest** (where you land: a check-in with a feelings
  wheel and tools for what you find, practices, "Enough for today"), **Branches** (everything to do: today's
  plan, dose logging, waiting-for-you, questions to ask, the coming-home
  checklist, all branches) and **Birdsong** (ask a question, guides,
  growth).
- **Who to call**: 911, after-hours line, care team, pharmacy and warning
  signs, one tap from every screen.
- **Branches** come in five kinds: Care, Connection, Rest, Plans, Spirit.
  Medicines have a type-ahead list with dose dropdowns (common strengths,
  with a "check the label" note), daily frequency or "as needed."
  Appointments have **five intentions** and an **appointment mode**.
- **Ask a question**: type it, or be guided (topic → starter phrases → your
  own words), then choose who it's for: care team (pick or add a provider,
  then attach to an appointment, add one, or add a call reminder),
  pharmacist, friends or family, the Birdsong community, or "not sure yet."
- **Growth reflection**: the post-traumatic growth invitation and explainer,
  a 3-minute reflection, and results drawn as a watercolour branch.
- **Preview with an example family** (on the welcome screen) for demos.

## Running it

A single self-contained file with no build step. Open `index.html`, or visit
`/perch/` on the GitHub Pages site and use "Add to Home Screen".

Everything is stored on the device (`localStorage`, key `perch-mvp-v1`).
Nothing is uploaded and there is no account.

## Adding Christina's meditations

Near the top of the `<script>` in `index.html`:

```js
var NEST_AUDIO = { landing: "", minute: "" };
```

Paste a direct mp3 URL for a practice and it plays the recording; until then
it runs as a text-guided session. To add more practices, extend `PRACTICES`
and move titles out of the `PROGRAM` teaser list.

## Before a clinical trial

- Swap the original growth items for the licensed **PTGI-SF**, and consider
  adding a self-compassion scale (see `GROWTH` in `index.html`).
- Have a nurse educator review the Birdsong guides and "when to call" copy.
- Reminders/notifications are not built yet (they need a service worker or a
  native wrapper).
