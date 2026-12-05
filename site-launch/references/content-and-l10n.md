# Editorial Content, Readability, `hreflang` & Local SEO (Checklist §8 & §12)

## 1. Scannable Copy & Reading Level (§8)
- **Write for the visitor's task, not internal jargon**: target **Flesch-Kincaid Grade Level <= 9–10** for marketing, pricing, checkout, errors, and onboarding copy. Deep API/legal reference docs can target Grade <= 13.
- **Short sentences & paragraphs**: aim for 14–20 words per sentence on average and <= 75 words per paragraph; break walls of text with descriptive subheadings, bullet lists, and concrete numbers.
- **Banned pre-launch strings**: never ship `"Lorem ipsum"`, `"TBD"`, `"TODO"`, `"Coming soon"`, `"John/Jane Doe"`, `@example.com`, or fake phone numbers (`555-01xx` in non-doc examples).
- **Editorial workflow**: separate draft -> technical/legal review -> publish states; markdown frontmatter or CMS entries record `author`, `reviewedBy`, `publishedAt`, and `updatedAt`.
- **Freshness stamps**: blog posts, changelogs, status notices, pricing comparisons, terms, and privacy notices must show an ISO `<time datetime="YYYY-MM-DD">` visible date and matching Schema.org `datePublished` / `dateModified`.

## 2. Multilingual SEO (`hreflang`) (§12)
When serving 2+ languages or regional variants:
- Include `<html lang="xx-YY">` matching the page's actual language (plus `dir="rtl"` for Arabic, Hebrew, Persian, Urdu).
- On **every** localized page, output `<link rel="alternate" hreflang="..." href="https://...">` tags for:
  1. All alternate locale versions (using valid ISO 639-1 language + optional ISO 3166-1 Alpha-2 region, e.g. `en-US`, `en-GB`, `fr-CA` — never `en_US` underscores).
  2. **Self-referencing `hreflang`** pointing to the current page URL.
  3. **`hreflang="x-default"`** pointing to the fallback language selector or default English route.
- Bidirectional reciprocity: if Page A lists Page B as `fr`, Page B MUST list Page A as `en`. Missing return links invalidate both annotations.
- Never auto-redirect solely by IP geolocation without offering a persistent manual locale switcher.

## 3. Local SEO (§12)
For physical storefronts, clinics, restaurants, agencies, or regional service providers:
- **Exact NAP parity**: Business **N**ame, **A**ddress, and **P**hone match character-for-character across website footer/contact page, Schema.org JSON-LD, and Google Business Profile.
- Include `LocalBusiness` (or specific subtype like `Restaurant`, `MedicalClinic`, `LegalService`) JSON-LD with `name`, `address` (`PostalAddress`), `telephone`, `openingHoursSpecification`, `url`, and `geo` coordinates where relevant.
- Keep Google Business Profile verified with accurate holiday hours, primary/secondary categories, and real photos.
