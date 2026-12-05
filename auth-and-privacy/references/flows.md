# Auth flows

## Sign-up
- Ask for the minimum: email (or username) and password — or passwordless/passkey/social. Name,
  company etc. can come later.
- Email: `type="email" autocomplete="email"` (or `username` if it's the login id), `spellcheck="false"`.
- Password: `type="password" autocomplete="new-password"`, `minlength` ≥ 8 (15 if there's no MFA,
  per NIST SP 800-63B), **no maximum below 64**, all characters (spaces, unicode) allowed.
- No composition rules ("1 uppercase, 1 symbol") — check length and against breached-password
  lists instead (e.g. Have I Been Pwned range API, server-side).
- Show-password toggle (button with `aria-pressed`, keeps focus in the field). No "confirm password" field
  when there's a show toggle.
- Live strength/requirement feedback after the user pauses or on blur, not on first keystroke.
- Terms/privacy acceptance as text with links ("By creating an account you agree to…") or an
  unticked checkbox only where the law needs explicit consent; marketing opt-in is a separate,
  unticked checkbox.
- After sign-up: verify email (see below) but let users in to a limited state if possible, rather than a dead end.
- CAPTCHA only if abuse appears; prefer invisible/privacy-friendly challenges and rate limits.

## Sign-in
- Field ids/names stable (`username`/`email`, `password`) so password managers learn them.
- `autocomplete="username"` and `autocomplete="current-password"`; add `webauthn` to the
  username token (`autocomplete="username webauthn"`) when passkeys are supported.
- **Never block paste** in any auth field.
- "Forgot password?" link next to the password field, reachable by keyboard before submit.
- Generic error: "Email or password is incorrect".
- Keep the email filled after a failed attempt; clear only the password.
- "Remember me"/"Stay signed in" only if sessions are otherwise short; explain on shared devices.
- Two-step (identifier first, then password/passkey/SSO) is fine for SSO routing — keep a hidden
  username field on step 2 so password managers still work.

## Sign-out
- Always visible in the account menu; one click; invalidates the session server-side (not just
  deleting the cookie client-side).
- "Sign out of all devices" in security settings.
- After sign-out, back button must not show authenticated pages from cache (`Cache-Control: no-store` on authenticated HTML).

## Password reset
1. Request page: email field + same generic confirmation whether or not the account exists.
2. Email: single-use token, 15–60 minute expiry, link to an HTTPS page; rate-limited per email/IP.
3. Reset page: `new-password` field, token checked server-side, then **invalidate other sessions**
   (optionally ask) and sign the user in or send them to sign-in with the email prefilled.
4. Notify by email that the password was changed.
- Expired/used link: explain and offer to send a new one in one click.

## Email verification
- Send immediately; link + optional 6-digit code (`autocomplete="one-time-code" inputmode="numeric"`).
- Resend button with a visible cooldown ("Resend in 30s").
- Allow changing the email if it was mistyped.
- Verify on link click without forcing a re-login.

## Magic link / OTP
- Links single-use, short expiry (10–15 min), bound to the requesting browser where possible
  (otherwise show "Sign in on this device?" confirmation).
- OTP input: one field (not six boxes) with `autocomplete="one-time-code"`, paste allowed; if six
  boxes are used, pasting into the first must fill all.
- Lockout after a few wrong codes; generic error.

## Social / SSO login
- Use the provider's official buttons and names; don't hide the email option.
- Account linking: if the social email matches an existing account, require proving ownership
  (sign in or verified email) before linking — never auto-merge on unverified emails.
- Ask only for needed scopes; show what will be shared.
- Enterprise SSO (SAML/OIDC): route by email domain; keep a fallback for admins.

## Passkeys (WebAuthn)
- Offer "Sign in with a passkey" and conditional UI (autofill) via `autocomplete="username webauthn"`.
- Let users add passkeys in security settings, name them, and remove them; keep at least one
  other recovery path.
- Don't force passkeys on day one; offer after successful sign-in ("Sign in faster next time").

## MFA
- Prefer passkeys/WebAuthn and authenticator apps (TOTP) over SMS; SMS only as a fallback.
- Setup shows a QR and the text secret, verifies a code before enabling, then shows recovery
  codes once with download/copy.
- "Trust this device for 30 days" option; re-prompt for sensitive actions.
- Recovery flow that doesn't simply bypass MFA by email alone for high-value accounts.

## Sessions
- Re-authenticate for sensitive actions (change email/password, delete account, view API keys,
  payout details) — "sudo mode" for a few minutes.
- Session expiry mid-task: preserve the user's unsaved input, prompt to sign in again in place,
  and return them to where they were.
- Show active sessions/devices with sign-out per device.

## Account settings & deletion
- Change email: confirm on the new address, notify the old one.
- Delete account: clear consequence summary, re-auth, explicit confirmation (type the account
  name or email for high-impact accounts), grace period if you offer restore, confirmation email.
  Must actually delete or anonymize data per policy — see the **consumer-data-rights** skill.
- Data export available before deletion.

## Accessibility for all auth forms
- Visible labels, errors linked with `aria-describedby`, focus moved to the error summary on
  failure, no time limits without extension (WCAG 2.2.1), CAPTCHAs with accessible alternatives,
  and WCAG 2.2 "Accessible Authentication": no cognitive tests (puzzles, transcribing) without an
  alternative — password managers and paste must work.
