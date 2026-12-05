# Launch Engineering Recipes: SEO, Social, Security Headers, Legal & Resilience

Copy-ready patterns for passing `site-audit.mjs --strict` across static HTML, Next.js, Cloudflare Workers, Vercel, and Nginx.

## 1. Complete `<head>` Metadata, Icons, Canonical, Open Graph & JSON-LD (§12 & §21)

```html
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kestrel — Cloud &amp; AI Spend Governance</title>
<meta name="description" content="Real-time cloud and multi-provider LLM cost allocation, anomaly alerts, and monthly budget caps for engineering teams.">
<link rel="canonical" href="https://kestrel.finops.internal/">

<!-- Zero-404 crisp SVG favicon + Apple Touch Icon + Manifest -->
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230f766e'/%3E%3Cpath d='M8 23V11M16 23V15M24 23V7' stroke='%23fff' stroke-width='3' stroke-linecap='round'/%3E%3C/svg%3E">

<!-- Open Graph & Social Cards (use a real 1200x630 PNG/WebP URL or verified local asset) -->
<meta property="og:type" content="website">
<meta property="og:title" content="Kestrel — Cloud &amp; AI Spend Governance">
<meta property="og:description" content="Real-time cloud and multi-provider LLM cost allocation, anomaly alerts, and budget caps.">
<meta property="og:url" content="https://kestrel.finops.internal/">
<meta property="og:image" content="shots/1440-dark.png">
<meta property="og:image:alt" content="Kestrel Cloud and AI Spend dashboard showing $41,840 month-to-date spend">
<meta name="twitter:card" content="summary_large_image">

<!-- Valid Schema.org JSON-LD (Person/ProfilePage for portfolios; SoftwareApplication/Organization/Product for apps) -->
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Kestrel FinOps",
  "applicationCategory": "BusinessApplication",
  "operatingSystem": "Web",
  "description": "Cloud and AI spend allocation and budget governance console."
}
</script>
```

## 2. Security Headers, Static CSP & `security.txt` (§15)

### HTTP Response Headers (Next.js `next.config.mjs` / Cloudflare `_headers` / Vercel)
```txt
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
Cross-Origin-Opener-Policy: same-origin
Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' mailto:;
```
*(In SSR apps with per-request middleware, replace `'unsafe-inline'` in `script-src` with `'nonce-<random>' strict-dynamic`.)*

### Static Single-File HTML CSP (`<meta http-equiv>`)
Note: `frame-ancestors` is ignored inside `<meta>` tags per W3C CSP spec — omit `frame-ancestors` in `<meta>` and set all other directives cleanly:
```html
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'self'; form-action 'self' mailto:;">
```

### RFC 9116 `/.well-known/security.txt`
```txt
Contact: mailto:security@yourdomain.tld
Expires: 2027-12-31T23:59:59.000Z
Preferred-Languages: en
```

## 3. `robots.txt` & `sitemap.xml` (§12)

```txt
# /robots.txt
User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Sitemap: https://yourdomain.tld/sitemap.xml
```

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://yourdomain.tld/</loc>
    <lastmod>2026-12-05</lastmod>
  </url>
</urlset>
```

## 4. Print Stylesheet & JS-Disabled Resilience (§4 & §9)

Every public page, dashboard, invoice, or portfolio should print cleanly and remain readable if scripts fail to execute:

```css
@media print {
  #ambient-bg, header nav, .hud-utils, .topbar-utils, .preview-plate, dialog, button:not([data-print-keep]) {
    display: none !important;
  }
  html, body { background: #ffffff !important; color: #111111 !important; }
  main, .shell { max-width: 100% !important; padding: 0 !important; }
  section, tr, .kpi-cell, .index-row { break-inside: avoid; }
}
```

## 5. Custom Error Pages, Captions & Regional Legal Templates (§5, §10, §14)
See `assets/legal-and-error-templates.md` for copy-ready templates covering:
- HTTP `404.html` (real 404 status with home/search navigation links — verified automatically by `site-audit.mjs`), `500.html`, and `503` `maintenance.html`.
- Non-decorative `<video>` `<track kind="captions">` + `<audio>` transcript requirements.
- **EAA Accessibility Statement** (EU commerce/SaaS June 2025+), **DE/AT Impressum / Imprint**, neutral age notices, and `THIRD-PARTY-LICENSES.md` asset attribution.


For client-rendered SPAs (or JS-populated lists), either server-render initial HTML or include a concise `<noscript>` fallback inside `<main>` so crawlers, corporate script blockers, and degraded networks still see core content and contact links.
