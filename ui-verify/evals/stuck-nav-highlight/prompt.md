---
tags: [ui-skills, track-b, navigation, interaction]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Users report that the blue active box in `portal.html` header navigation stays stuck on `Spotlight` even after clicking `Research`, `Campuses`, `Admissions`, or `Directory`, or scrolling down the page. Fix the active nav state so `aria-current="page"` follows both click and scroll navigation cleanly, and verify both `interaction-audit.mjs --strict` (`stuckNav=0`) and `audit-run.mjs --strict` pass.

Input files: portal.html
