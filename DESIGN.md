# DESIGN.md: Designdrift

## Direction
Design Read: landing + report for frontend developers and designers doing design QA; precise, instrument-like.
  MODE      → Persuade (landing); Operate (report)
  PALETTE   → cool slate neutrals: canvas #eceef2, surface #f8f9fb, ink #1a1f29, muted #5a6271, line #d5d9e0; single accent drift magenta #d81b58 (kept: brand-mandated from the report); blue #1466d8 only inside diff legends
  TYPE      → Familjen Grotesk 600-700 display / Instrument Sans body / JetBrains Mono for commands
  LAYOUT    → "inspection bench": short headline row, then the comparison instrument full width with region list beside it
  MOTION    → crisp-utility 120-180ms, only the slider and region spotlight respond
  IMAGERY   → real captures of the bundled pricing example (design vs built) and its diff
  SIGNATURE → a draggable design/build slider on the first screen with numbered drift regions
Dials: VARIANCE 5 / MOTION 3 / DENSITY 5. Shape: pill segmented controls, 10px buttons, 12px panels.

## Lint waivers
- impeccable `overused-font` on Instrument Sans: it is the body face only, never display (anti-slop item 5 allows it as body).
- impeccable `cramped-padding` on full-bleed sections and `flat-type-hierarchy`: static-analysis false positives (inset comes from `.wrap`, sizes from `clamp()`); checked in screenshots at 1440, 768 and 390px.
- impeccable `em-dash-overuse`: counts CLI flags such as `--fail-above`; visible copy has no em or en dashes.
