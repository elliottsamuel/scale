# Perch: welcome home

**A gentle companion for coming home from the hospital.**

Perch is a productivity app for people navigating medical crisis, starting at
discharge. It helps patients and caregivers (first, parents of medically
complex children) keep track of medicines, appointments and logistics, and it
is built around the biggest problem they face: **guilt.** Nothing in Perch is
ever overdue, nothing turns red, and rest counts.

See **[PLAN.md](PLAN.md)** for the full product thinking: the guilt-free
rules, what the hospital gave that home doesn't, the five branches ↔ the five
domains of post-traumatic growth, and the roadmap.

## What's in the MVP

- **Welcome flow**: one guided breath, who you're caring for, when you came
  home, a promise (no overdue, no streaks), and how Perch is arranged.
- **Settle in**: a 5-minute guided lift of the essentials out of discharge
  papers: who to call, warning signs, medicines, follow-ups, pharmacy.
- **Today**: the day's plan brought to you; medicine doses logged with a
  timestamp ("Given 8:12 AM"); "Waiting for you · no rush" instead of overdue;
  quick question capture for the next appointment; **Enough for today**,
  where the invisible work counts too.
- **Who to call**: 911, after-hours line, care team, pharmacy and warning
  signs, one tap from every screen.
- **Branches**: five kinds of care: Care, Connection, Rest, Plans, Spirit.
  Each has its own kinds, suggestions and form. Appointments have **five
  intentions** (Share, Ask, Understand, Leave with, Feel) and an
  **appointment mode** for taking notes during the visit and reflecting after.
- **Nest**: text-guided practices (Landing, A minute to breathe), **A softer
  voice** (self-compassion), and a teaser for the full 12-practice program.
- **Birdsong**: a coming-home checklist, seven guides (discharge papers,
  medicines, appointments, guilt, letting people help, post-traumatic
  growth…), and a "Gatherings are coming" community teaser.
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
