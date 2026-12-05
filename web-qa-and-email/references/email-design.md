# Email design & rendering

Email HTML is roughly 2008-era HTML: Outlook for Windows (Word rendering engine), Gmail strips
some CSS, mobile apps resize and invert colors.

## Layout
- Table-based layout for structure; `role="presentation"` on layout tables.
- Max width 600px, single column on mobile; fluid images (`width:100%; max-width:…`).
- Inline critical styles; a `<style>` block is fine for media queries and dark mode, but layout
  must survive without it.
- Avoid: flexbox, grid, `position`, background images for critical content, web fonts as the only
  font (always include a system fallback stack), JavaScript, forms, embedded video.

## Size
- Gmail clips messages over ~102 KB of HTML ("[Message clipped] View entire message") — the
  unsubscribe link and footer vanish. Keep HTML well under that.

## Images
- Every image has `alt`, `width`, `height`; content still makes sense with images off (many
  clients block by default).
- Host on HTTPS; 2× resolution for retina, compressed.
- Never put the key message or the CTA only inside an image.

## Buttons & links
- "Bulletproof" buttons: a table cell with background color + padded link, ≥ 44px tall.
- Link text describes the action ("Reset your password"), not "click here".
- One primary CTA per email.
- All links HTTPS; avoid link shorteners; for resets/verification use single-use, expiring tokens.

## Dark mode
- Declare `<meta name="color-scheme" content="light dark">` and
  `<meta name="supported-color-schemes" content="light dark">`, plus `:root { color-scheme: light dark; }`.
- Provide `@media (prefers-color-scheme: dark)` overrides where supported (Apple Mail, some others).
- Gmail/Outlook apps may force-invert: avoid pure-black text on transparent PNG logos (provide a
  logo with a light outline or a solid background), test both modes.

## Content structure
- Preheader text (hidden preview line) that complements the subject.
- Clear sender name ("Kestrel" not "noreply"), and a reply-to that reaches a human where sensible.
- Footer: company name and postal address (required for marketing in many laws), why they got it,
  manage preferences / unsubscribe.
- Plain-text part with the same content and links.
- `lang` attribute and `dir` for RTL; readable font size (≥ 14px body, 16px on mobile).

## Accessibility
- Semantic headings, sufficient contrast, logical reading order in tables, meaningful alt, no
  information conveyed by color alone.
