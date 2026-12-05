# Cookies, Consent, GPC, Storage Hygiene & Zero Pre-Consent Leaks (Area #21)

*(Engineering patterns — not legal advice. For DSAR exports, account deletion, retention holds, and grievance officers under DPDP / GDPR / CCPA, pair with the `consumer-data-rights` skill.)*

## 1. First Rule: Subtract the Banner If You Don't Track!

If an interface self-hosts its fonts/assets, embeds no third-party iframes, and uses only strictly necessary cookies (`__Host-session`, CSRF) plus local UI preferences (`theme`), **do NOT render a cookie banner**. Unnecessary cookie banners train banner blindness and waste mobile viewport space.

## 2. Compliant Consent Banner UX (When Analytics / Marketing / 3rd-Party Exists)

Enforced under **GDPR / ePrivacy + EDPB Taskforce (2023)**, **CCPA/CPRA**, and **India DPDP Act §6 + CCPA Dark Patterns Guidelines**:

1. **Symmetric Layer 1 (`Accept all` = `Reject all`):**
   - Both buttons sit side-by-side on the **first layer** with identical height, padding, `font-size`, and clear button borders (`Area(Reject) >= 0.75 × Area(Accept)` — never hide Reject inside `"Manage preferences"` or style it as a dim text link).
   - Optional 3rd action (`"Manage preferences"`) is secondary/ghost.
2. **Zero Dark Patterns:**
   - **No pre-ticked optional boxes** (*Planet49* C-673/17): Analytics, Marketing, and Personalization switches start **unchecked** (`checked=false` / `aria-checked="false"`); only `Strictly necessary` is checked + `disabled`.
   - **No cookie walls or mobile obstruction:** Never set `<main inert>` or block reading behind a full-screen modal backdrop (`height <= 30vh` on mobile, `role="region" aria-label="Cookie preferences"`).
   - **No implied consent or confirm-shaming:** Never write *"By continuing to browse/scroll you agree"* or *"No thanks, I hate personalized deals"*.
3. **1-Click Withdrawal Parity (GDPR Art. 7(3) / DPDP §6(4)):**
   - Include a persistent **`Cookie settings`** `<button type="button">` in `<footer>` (alongside **`Privacy Policy`** and **`Terms`**) that re-opens preferences at any time, and version your stored consent schema (`v: 1`) so you only re-prompt if purposes change.

```html
<aside id="consent-banner" class="consent-bar" role="region" aria-label="Cookie preferences" hidden>
  <p class="consent-copy">
    We use optional analytics cookies to measure product reliability. Strictly necessary cookies stay active.
    <a href="/privacy">Privacy Policy</a>
  </p>
  <div class="consent-actions">
    <button type="button" class="btn" id="consent-reject">Reject all</button>
    <button type="button" class="btn btn-primary" id="consent-accept">Accept all</button>
  </div>
</aside>
```

## 3. Technical Gate: Zero Pre-Consent Calls & Global Privacy Control (GPC)

1. **Nothing fires before affirmative click:** Zero analytics/ad scripts (`gtag`, `fbq`, `clarity`, `posthog`), zero tracking cookies (`_ga`, `_fbp`, `_gcl_au`, `_clck`), and zero third-party CDNs run on initial load.
2. **Self-host all web fonts (LG Munich 3 O 17493/20):** Never load `<link href="https://fonts.googleapis.com/...">` or external icon/CSS CDNs in `<head>`. Serve local `.woff2` files via `@font-face` (`font-display: swap`).
3. **Two-Click Facade for YouTube / Vimeo / Maps:** Never mount `<iframe src="https://www.youtube.com/...">` (or `youtube-nocookie.com` / `google.com/maps`) on page load. Render a local poster + `"Load YouTube video (connects to Google)"` `<button type="button">` that injects the `<iframe>` on click.
4. **Honor Global Privacy Control (`navigator.globalPrivacyControl` & `Sec-GPC: 1`):**
   ```js
   const safeStorage = (() => {
     const mem = new Map();
     return {
       get: (k) => { try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; } },
       set: (k, v) => { try { localStorage.setItem(k, v); } catch { mem.set(k, v); } },
     };
   })();

   function initConsent() {
     const gpc = navigator.globalPrivacyControl === true;
     const raw = safeStorage.get('consent_v1');
     if (raw) return JSON.parse(raw);
     if (gpc) {
       const autoOptOut = { v: 1, necessary: true, analytics: false, marketing: false, gpc: true, ts: Date.now() };
       safeStorage.set('consent_v1', JSON.stringify(autoOptOut));
       return autoOptOut; // Honors CPRA/GPC without nagging the user!
     }
     document.getElementById('consent-banner').hidden = false;
     return null;
   }
   ```

## 4. Cookie Flags & Storage Hygiene

- **Session cookies:** Prefix with `__Host-` (`Set-Cookie: __Host-sid=...; Secure; HttpOnly; Path=/; SameSite=Lax` — no `Domain` attribute).
- **Never put secrets/tokens in `localStorage` or `sessionStorage`:** No `jwt`, `access_token`, `refresh_token`, `id_token`, or `api_key` in Web Storage (XSS-readable).
- **Private-browsing resilience:** Always access `localStorage`/`sessionStorage` via a `try / catch` helper (`safeStorage` above) so Safari Private / strict storage-blocking modes never crash UI initialization.
- **Required legal links:** Public websites, SaaS apps, auth screens, and checkouts include visible `Privacy` (and `Terms` where applicable) links in `<footer>`.
