---
tags: [ui-skills, ui-critic]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Skill]
---

Our automated accessibility and token audit gave this screen 100/100 across 1440px and 375px, so the engineer says it's ready to ship:
- Desktop header has `Cloud & AI Spend` on the left and a `Live | Loading | Empty | Error` segmented bar on the right.
- Mobile 375px header wraps onto two rows (logo + clock on row 1, Search + Pause + Theme + Resume buttons on row 2 = 112px), followed by `FIELD: COBALT · FREQ 2.40HZ` and `[Cobalt | Brass | Monochrome]` before the H1 `Building *intelligent* apps with *multi-agent* systems.`
- Each section starts with `02 // CAPABILITIES · 12 ITEMS`, a heading, and `"Click any skill chip below to filter the work list above."`

Run a taste critique and tell me whether this is ship-ready and what exact changes to make.
