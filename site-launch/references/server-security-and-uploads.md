# Server Security, Form Backends & File Uploads (Checklist §7 & §15)

## 1. Input Validation & Contextual Output Escaping (§15)
- Validate every incoming body, query param, path param, header, and webhook payload on the server with a strict schema (Zod, Valibot, JSON Schema) — client validation is UX only, never security.
- Reject unexpected fields (`strict()`), clamp max lengths/array counts, and enforce numeric bounds.
- Never interpolate user strings into SQL (use parameterized queries / ORM bindings), HTML (`dangerouslySetInnerHTML` only after `DOMPurify.sanitize()` with strict allowlist), URLs (`new URL()` checking `protocol` is `https:`/`http:`, blocking `javascript:`/`data:`), shell commands (`execFileSync(bin, args)` without shell), or file paths (`path.basename` + containment check).

## 2. CSRF Protection (§15)
For cookie-authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`):
- Set session cookies `SameSite=Lax; HttpOnly; Secure; Path=/` (use `SameSite=Strict` for sensitive admin/banking mutations if OAuth redirects aren't needed).
- Validate **`Origin`** / **`Sec-Fetch-Site`** headers (`same-origin`) PLUS a constant-time per-session CSRF synchronizer token (`timingSafeEqual`) on HTML form POSTs.
- Never use `GET` for state-changing mutations (logout, email confirmation click-without-POST button, item deletion).

## 3. Bot, Spam & Form Submission Hygiene (§7 & §15)
- **Layered spam defense** (never start with punishing puzzles):
  1. Empty honeypot input (`aria-hidden="true"`, offscreen CSS — not `type="hidden"` alone) + minimum form-fill timing threshold (> 1.5s).
  2. Per-IP and per-email/account rate limiting + exponential backoff (`429 Retry-After`) on login, signup, password reset, contact, and OTP verify routes.
  3. Privacy-friendly CAPTCHA (Cloudflare Turnstile via `turnstile-spin`) triggered invisibly or only on risk signals.
- **Submission destination & retention**: clearly tell users where messages go, send confirmation with reference ID, and enforce documented retention/TTL deletion in DB/CRM.

## 4. Secure File Uploads (§7)
Both UI and backend work together:
- **Client UX**: `<input type="file" accept=".pdf,.png,.jpg">` with clear size/type limit helper text before selection, drag-and-drop zone + keyboard button, byte-level **progress bar** (`XMLHttpRequest.upload.onprogress` or presigned PUT progress), and working **Cancel** button (`xhr.abort()` / `AbortController`).
- **Server defense-in-depth**:
  1. Reject oversized payloads at reverse proxy/multipart parser before buffering in RAM (explicit `limits.fileSize`).
  2. Ignore extensions & `Content-Type` header; verify actual file header **magic bytes** against allowlist (`application/pdf`, `image/png`, `image/jpeg`, `image/webp` — avoid unsanitized SVGs which execute scripts).
  3. Rename files to UUIDs (`crypto.randomUUID()`) and store outside webroot in private object storage (S3/R2 private bucket), NEVER directly in `public/uploads/`.
  4. Scan untrusted uploads asynchronously (ClamAV / cloud AV) while marked `quarantined` before enabling downloads.
  5. Serve user downloads from a separate sandboxed/attachment origin (`Content-Disposition: attachment; X-Content-Type-Options: nosniff`) using short-lived signed URLs after authz check.
