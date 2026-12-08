---
name: design-review
description: Review a website's UI/UX against its own design system and the rendered page, then report prioritised, evidence-backed fixes. Use when asked to review or improve UI/UX, when a design feels "off" but nobody can say why, before a redesign, or when copy/layout/contrast/spacing needs a second opinion rather than a rewrite.
---

# Design review

Review what is rendered, not what the code intends. A component can look correct in
source and be broken on screen.

## Read the system first (never invent rules)

Before judging anything, read the project's own authority:

- `design-system/**/MASTER.md` (or equivalent) — colours, type scale, spacing,
  geometry, motion timings. **The system overrules taste.** If it says "no bounce,
  no random spring", a magnetic cursor button is a defect, not an improvement.
- Token files / `globals.css` — actual contrast values.
- `PROJECT.md`, `AGENTS.md` — known gotchas (e.g. "do not re-add static export").

## Measure, don't eyeball

For each page under review, capture:

1. **Screenshots** at 1440×900 and 390×844, via Playwright against the running dev
   server. Look at them before writing a single line of the report.
2. **Section inventory** — every `<section>`: id (or missing), heading, rendered
   height. Compute `scrollHeight / viewportHeight` — anything past ~8 viewports
   needs orientation (section nav) or stronger grouping.
3. **Contrast ratios** — compute WCAG from the resolved `color` and background.
   Report the ratio and PASS/FAIL, never a vague "low contrast".
4. **Interaction inventory** — every button/link: label, target size, `aria-label`.
   Flag targets under 44 px and duplicate CTAs with identical text going to
   different intents.
5. **State coverage** — does the page have empty / loading / error states, or only
   the happy path?

## What to judge

- **Hierarchy** — can you tell in 3 seconds what matters? One primary action?
- **Rhythm** — does section spacing repeat, or is it improvised per section?
- **Density** — is anything crammed or floating in dead space?
- **Consistency** — same shape for same-purpose elements; the system's geometry used everywhere.
- **Motion** — every animation must justify itself; all must honour `prefers-reduced-motion`.
- **Orientation** — on long pages, does the reader know where they are?

## Deliver

A prioritised table: **priority, finding, evidence (measurement/screenshot), fix.**
Separate "real defects" from "taste". If a finding cannot be backed by a
measurement or a screenshot, label it as opinion — or drop it.

## Traps learned the hard way

- A page can render **completely unstyled** from a corrupt build chunk while source
  is fine. Always check a computed style (e.g. `h1` font-size) before blaming CSS.
- A gallery may already have a counter/progress even when the mobile arrows are the
  only visible controls — inspect the DOM before reporting "no position indicator".
- Cross-origin dev hydration fails silently when the host is missing from
  `allowedDevOrigins`; the page looks static and every form appears dead.
