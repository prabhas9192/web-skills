# Domain, DNS, Hosting, Environments & Rollback (Checklist §1 & §21)

## 1. Domain Registration & DNS Hygiene (§1)
- **Registrar lock + auto-renew + WHOIS privacy**: enable domain transfer lock, auto-renew on an active billing method owned by a company role account (not an ex-employee's personal card), and privacy protection where supported.
- **DNS essentials**:
  - Publish both `A` (IPv4) and `AAAA` (IPv6) — or CDN `ALIAS`/`ANAME`/`CNAME` on supported apex DNS.
  - Canonicalize **`www` ↔ apex**: pick ONE primary host and configure a permanent `301`/`308` redirect from the other (never serve identical 200 content on both hosts).
  - Add a **`CAA`** record restricting which Certificate Authorities (e.g., `letsencrypt.org`, `pki.goog`) may issue TLS certs for your domain.
  - **Pre-cutover TTL drop**: 24–48 hours before a DNS migration, lower TTL from 3600+ to `60–300` seconds; raise back to `3600` once healthy.
- **HTTPS everywhere**: automatic TLS cert renewal + HTTP port 80 -> `301 https://...` + `Strict-Transport-Security`.

## 2. Hosting & Caching (§1 & §11)
- Match architecture to need: static/SSG on global edge CDN (Cloudflare Pages, Vercel Edge, Netlify) for marketing/docs; regional compute near primary database for dynamic SaaS/commerce (`workers`/`containers`/`VPS`).
- Immutable cache headers for fingerprinted assets (`Cache-Control: public, max-age=31536000, immutable`), short/revalidated HTML (`max-age=0, must-revalidate` or CDN edge surrogate control), and **Brotli (`br`)** compression ahead of gzip.

## 3. Environments & Secrets Boundary (§1)
- Keep distinct **`local`**, **`preview/staging`** (per-PR deploy previews with seeded non-production data), and **`production`** environments.
- Never reuse production API keys, DB credentials, or webhook secrets in staging/local.
- Commit `.env.example` with dummy placeholder descriptions (`STRIPE_SECRET_KEY=sk_test_replace_me`), never `.env`, `.env.local`, or `.env.production`.

## 4. Launch-Day Monitoring & Rollback Plan (§21)
Every production deploy needs a < 5-minute reversible rollback documented before launch:
- Keep previous build artifact / container digest / immutable deployment ID ready (`vercel rollback`, Cloudflare Workers gradual/version rollback, blue/green target swap).
- Never deploy irreversible destructive SQL column drops in the same PR as app code — expand schema first (backwards compatible), deploy app, verify, then prune old columns later.
- Monitor 5xx rate, auth/checkout success rate, and Core Web Vitals continuously for the first 2 hours post-launch.
