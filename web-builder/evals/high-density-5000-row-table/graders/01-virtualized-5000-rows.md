---
type: llm
focus: trace
weight: 1
---

Dataset holds >= 5,000 total rows while the table viewport virtualizes/windows DOM nodes so `document.querySelectorAll('tbody tr').length` stays <= 150 at any scroll offset
