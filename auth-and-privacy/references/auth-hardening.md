# Authentication, Sessions & Social Login (Checklist §15 & §18)

## 1. Core Flows Without Enumeration (§18)
- **Sign up**: validate email syntax, check password breach corpus / length >= 12 chars (prefer length over brittle composition tricks like "must contain `%`"), hash with **Argon2id** (or scrypt / bcrypt cost >= 12), and require email verification before activating privileged capabilities or granting recovery trust.
- **Sign in**: constant response time + generic error (`"Email or password is incorrect"`) regardless of whether the account exists or password failed; log failed attempts and apply tiered rate limits / progressive delay + MFA challenge instead of brittle permanent account lockouts (which enable DoS).
- **Sign out**: `POST /auth/logout` verified by CSRF/Origin check; revoke server-side session ID/refresh token AND clear cookie cleanly (`Max-Age=0`).
- **Password reset**: `POST /auth/forgot-password` always shows `"If an account exists for that email, we sent a reset link"` (zero enumeration); tokens >= 128 bits entropy, single-use, expire <= 30 min, stored hashed (`SHA-256`) in DB, and invalidate all active sessions + email security alert after reset (`transactional-email`).

## 2. Session & Cookie Security (§15)
- Store opaque random session IDs (`256-bit`) in DB/Redis; send only the cookie (`HttpOnly; Secure; SameSite=Lax; Path=/`) with prefix `__Host-sid` on HTTPS production.
- Regenerate session ID on login, MFA elevation, and privilege changes (prevents session fixation).
- Short access token lifetime (<= 15 min) with rotating refresh tokens if bearer JWTs are required for native/mobile clients.

## 3. Multi-Factor Authentication (§18)
- Support **WebAuthn / Passkeys** and standard **TOTP** authenticator apps; avoid SMS OTP as the sole high-assurance factor (SIM swap risk).
- Provide single-use recovery backup codes (hashed at rest, shown once on enrollment with print/download option).

## 4. OAuth2 / OIDC Social Login Account Linking (§18)
- Use authorization code flow with **PKCE**, opaque **`state`** (CSRF binding to browser session), and **`nonce`** (replay prevention on ID tokens).
- **Critical account-hijack trap**: NEVER auto-merge an OAuth sign-in into an existing email/password account solely because the `email` claim matches *unless* the IdP explicitly asserts **`email_verified === true`** AND you either confirm with password/passkey re-auth or treat unverified social claims as separate / requiring explicit confirmation. Otherwise an attacker registers `victim@corp.com` on a lax OAuth provider and hijacks the victim's account.
