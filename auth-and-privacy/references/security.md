# Server-side rules the auth UI depends on

The UI can't make auth secure on its own. When reviewing a frontend, list these as
"confirm with backend" unless you can see the code.

## Passwords
- Hash with a slow, salted algorithm: Argon2id (preferred), scrypt, or bcrypt (cost ≥ 10).
  Never MD5/SHA-x alone, never reversible encryption, never plain text.
- Check new passwords against known-breached lists; enforce length, not composition.
- Rate-limit and slow down repeated failures per account and per IP; avoid permanent lockouts
  that let attackers lock out real users (prefer progressive delays + notification).

## Enumeration safety
- Same response (message, status code, and roughly the same timing) for "no such account" and
  "wrong password", and for reset requests on existing vs. non-existing emails.
- Sign-up with an existing email: tell the user via email ("someone tried to sign up with your
  address"), not on screen — or accept that sign-up reveals existence and rate-limit it.

## Tokens
| Token | Lifetime | Rules |
|---|---|---|
| Password reset | 15–60 min | single-use, high entropy (≥ 128 bits), stored hashed, invalidated on use or new request |
| Email verification | 24–72 h | single-use |
| Magic link | 10–15 min | single-use, bound to device/session where possible |
| OTP code | 5–10 min | ≥ 6 digits, limited attempts |
| Invitation | days | single-use, revocable |
Tokens never go in logs, analytics, or Referer headers (set `Referrer-Policy: no-referrer` on
token pages and redirect to a clean URL after reading the token).

## Session cookies
- `Secure; HttpOnly; SameSite=Lax` (or `Strict`), `Path=/`, and a `__Host-` prefix when possible.
- Rotate the session id on sign-in and privilege change (prevents fixation).
- Idle and absolute timeouts appropriate to risk (banking: short; content apps: long with re-auth for sensitive actions).
- Server-side invalidation on sign-out and password change.
- Don't keep access tokens in `localStorage`; if you must use bearer tokens in a SPA, keep them in
  memory and refresh via an HttpOnly cookie.

## CSRF & transport
- State-changing requests need CSRF protection (SameSite cookies + token or origin checks).
- HTTPS everywhere with HSTS; auth pages never load third-party scripts that could read fields
  (no analytics/tag managers/session-replay on login and reset pages).

## Logging & alerts
- Log auth events (sign-in, failure, reset, MFA change) without secrets; alert users on
  security-relevant changes by email.
