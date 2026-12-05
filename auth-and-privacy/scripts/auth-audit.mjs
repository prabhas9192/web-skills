#!/usr/bin/env node
// auth-audit.mjs — audit sign-in / sign-up / reset forms. No dependencies (Node 18+).
// Static analysis of the HTML (file or live URL) plus, for live URLs, response cookie flags
// and security headers. It cannot see the backend: hashing, rate limits and enumeration timing
// must be confirmed separately.
//
//   node auth-audit.mjs <page.html | https://site/login> [more…] [--json out.json]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`auth-audit.mjs — audit auth forms (sign-in, sign-up, reset, OTP)

Usage:
  node auth-audit.mjs <page.html | https://url> [more pages…] [--json out.json] [--strict]`);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const targets = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--json'));

const attr = (tag, n) => { const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const has = (tag, n) => new RegExp(`\\s${n}(\\s|=|>|/)`, 'i').test(tag);
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const allReports = [];
for (const target of targets) {
  const isUrl = /^https?:\/\//i.test(target);
  const fails = [], warns = [], info = { forms: [] };
  let html = '', headers = null, setCookies = [];
  if (isUrl) {
    try {
      const res = await fetch(target, { redirect: 'follow', headers: { 'User-Agent': 'auth-audit/1.0' } });
      html = await res.text(); headers = Object.fromEntries(res.headers);
      setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
      if (!res.url.startsWith('https://')) fails.push('auth page is not served over HTTPS');
    } catch (e) { fails.push(`could not load: ${e.message}`); }
  } else html = fs.readFileSync(path.resolve(target), 'utf8');

  const labelsFor = {}; for (const m of html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)) { const f = attr(m[1], 'for'); if (f) labelsFor[f] = strip(m[2]); }
  const pageText = strip(html);
  const pasteBlocked = /onpaste\s*=\s*["'][^"']*(return\s+false|preventDefault)|addEventListener\(\s*['"]paste['"][^)]*preventDefault|on(?:copy|paste)=\{?\s*\(?e?\)?\s*=>\s*e\.preventDefault/i.test(html);

  // Treat each <form> with an auth-ish field as an auth form; also catch formless password inputs.
  let forms = [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].map((m) => ({ open: m[1], inner: m[2] }));
  const formless = html.replace(/<form\b[\s\S]*?<\/form>/gi, '');
  if (/<input\b[^>]*type=["']?password/i.test(formless)) forms.push({ open: '', inner: formless, formless: true });
  forms = forms.filter((f) => /type=["']?(password|email)|autocomplete=["'][^"']*(username|one-time-code|password)/i.test(f.inner));

  for (const [i, f] of forms.entries()) {
    const inputs = [...f.inner.matchAll(/<input\b[^>]*>/gi)].map((m) => m[0]).filter((t) => !/^(hidden|submit|button|checkbox|radio)$/i.test(attr(t, 'type') || ''));
    const pw = inputs.filter((t) => (attr(t, 'type') || '').toLowerCase() === 'password');
    const email = inputs.filter((t) => /^(email)$/i.test(attr(t, 'type') || '') || /^(email|username|login|user)$/i.test(attr(t, 'name') || attr(t, 'id') || ''));
    const otp = inputs.filter((t) => /one-time-code/i.test(attr(t, 'autocomplete') || '') || /otp|code|token/i.test(attr(t, 'name') || attr(t, 'id') || ''));
    const text = strip(f.inner).toLowerCase();
    const kind = pw.length >= 2 || /sign ?up|create (an )?account|register|get started/.test(text) ? 'sign-up'
      : /reset|new password|change password/.test(text) && pw.length ? 'reset'
      : pw.length ? 'sign-in' : otp.length ? 'otp' : /forgot|reset/.test(text) ? 'reset-request' : 'email-only';
    const name = attr(f.open, 'id') || attr(f.open, 'name') || attr(f.open, 'aria-label') || `form #${i + 1}`;
    const tag = `[${name} · ${kind}]`;
    info.forms.push({ name, kind, passwordFields: pw.length, identifierFields: email.length });

    // method / action
    const method = (attr(f.open, 'method') || 'get').toLowerCase();
    const action = attr(f.open, 'action') || '';
    if (!f.formless && pw.length && method !== 'post' && !/onsubmit|addEventListener\(['"]submit|@submit|onSubmit/.test(html)) fails.push(`${tag} password form uses ${method.toUpperCase()} — passwords would end up in the URL, logs and history (use POST)`);
    if (/^http:\/\//i.test(action)) fails.push(`${tag} form posts to plain http`);
    if (f.formless) warns.push(`${tag} password input outside a <form> — password managers and Enter-to-submit work worse`);

    // password fields
    for (const p of pw) {
      const ac = (attr(p, 'autocomplete') || '').toLowerCase();
      const want = kind === 'sign-in' ? 'current-password' : 'new-password';
      if (!ac) fails.push(`${tag} password field has no autocomplete (use "${want}") — password managers guess wrong`);
      else if (/\boff\b/.test(ac)) fails.push(`${tag} password field has autocomplete="off" — blocks password managers (WCAG 2.2 accessible authentication)`);
      else if (!/current-password|new-password/.test(ac)) warns.push(`${tag} password autocomplete="${ac}" — use "${want}"`);
      else if (kind === 'sign-in' && /new-password/.test(ac)) warns.push(`${tag} sign-in uses new-password — should be current-password`);
      else if (kind !== 'sign-in' && /current-password/.test(ac) && pw.length === 1) warns.push(`${tag} ${kind} uses current-password — should be new-password`);
      const max = parseInt(attr(p, 'maxlength') || '0', 10);
      if (max && max < 64) fails.push(`${tag} password maxlength=${max} — allow at least 64 characters (long passphrases and generated passwords)`);
      const id = attr(p, 'id');
      if (!(id && labelsFor[id]) && !attr(p, 'aria-label') && !attr(p, 'aria-labelledby') && !/<label[^>]*>[^<]*<input[^>]*type=["']?password/i.test(f.inner)) warns.push(`${tag} password field has no label`);
      if (kind === 'sign-up' && !attr(p, 'minlength') && !/at least \d+|minimum \d+|\d+\+? characters/.test(text)) warns.push(`${tag} no minimum length shown or enforced (≥ 8; 15 without MFA)`);
    }
    // identifier fields
    for (const e of email) {
      const ac = (attr(e, 'autocomplete') || '').toLowerCase(); const type = (attr(e, 'type') || 'text').toLowerCase();
      if (!ac) warns.push(`${tag} identifier field has no autocomplete (use "username" or "email"${kind === 'sign-in' ? ', plus "webauthn" for passkeys' : ''})`);
      else if (/\boff\b/.test(ac)) fails.push(`${tag} identifier autocomplete="off" — breaks password managers`);
      if (/email/i.test(attr(e, 'name') || attr(e, 'id') || '') && type !== 'email') warns.push(`${tag} email field is type="${type}" — use type="email" (right keyboard on mobile)`);
      if (type === 'email' && attr(e, 'spellcheck') !== 'false' && !/autocapitalize=["']?(off|none)/i.test(e)) warns.push(`${tag} email field: add spellcheck="false" autocapitalize="none"`);
    }
    // otp
    for (const o of otp) {
      if (!/one-time-code/.test(attr(o, 'autocomplete') || '')) warns.push(`${tag} code field: add autocomplete="one-time-code" (SMS/email code autofill)`);
      if ((attr(o, 'type') || '').toLowerCase() === 'number') warns.push(`${tag} code field is type="number" — leading zeros vanish; use inputmode="numeric"`);
    }
    if (otp.length >= 4 && otp.every((o) => attr(o, 'maxlength') === '1')) warns.push(`${tag} code split into ${otp.length} single-digit boxes — make sure paste fills all boxes, or use one field`);

    // per-kind expectations
    if (kind === 'sign-in') {
      if (!/forgot|reset (your )?password|trouble signing in|can.?t sign in/i.test(text + ' ' + pageText)) fails.push(`${tag} no "Forgot password?" path on the sign-in page`);
      if (pw.length && !/show password|toggle password|aria-pressed|type\s*=\s*['"]text['"]|\.type\s*=\s*['"]text/i.test(f.inner + html)) warns.push(`${tag} no show-password control`);
      if (!/webauthn/.test(email.map((e) => attr(e, 'autocomplete') || '').join(' ')) && !/passkey|webauthn|navigator\.credentials/i.test(html)) info.passkeys = false;
    }
    if (kind === 'sign-up') {
      if (pw.length >= 2) warns.push(`${tag} "confirm password" field — a show-password toggle is friendlier and as safe`);
      const boxes = [...f.inner.matchAll(/<input\b[^>]*type=["']?checkbox[^>]*>/gi)].map((m) => m[0]);
      const pre = boxes.filter((b) => has(b, 'checked') && /newsletter|marketing|offers|updates|promo/i.test(b + text));
      if (pre.length) fails.push(`${tag} marketing opt-in checkbox is pre-ticked — consent must be opt-in`);
      if (!/privacy|terms/i.test(text + pageText)) warns.push(`${tag} no link to terms / privacy policy near sign-up`);
    }
    if (/captcha|recaptcha|hcaptcha|turnstile/i.test(f.inner)) info.captcha = true;
  }
  if (!forms.length) warns.push('no auth form found on this page (no password, email, or one-time-code field)');
  if (pasteBlocked) fails.push('paste is blocked on an input — breaks password managers and fails WCAG 2.2 accessible authentication');
  // third-party scripts on auth pages
  const thirdParty = [...html.matchAll(/<script[^>]+src=["'](https?:)?\/\/([^/"']+)/gi)].map((m) => m[2]).filter((h) => !isUrl || h !== new URL(target).host);
  const trackers = thirdParty.filter((h) => /googletagmanager|google-analytics|hotjar|fullstory|clarity\.ms|segment|mixpanel|facebook|doubleclick|logrocket|mouseflow/i.test(h));
  if (forms.length && trackers.length) warns.push(`analytics/session-replay scripts on an auth page (${[...new Set(trackers)].join(', ')}) — they can capture credentials; remove them from auth pages`);

  // live response checks
  if (headers) {
    for (const c of setCookies) {
      const n = c.split('=')[0].trim();
      const sessiony = /sess|sid|auth|token|jwt|login|remember/i.test(n);
      const flags = { secure: /;\s*secure/i.test(c), httponly: /;\s*httponly/i.test(c), samesite: (c.match(/;\s*samesite=(\w+)/i) || [])[1] };
      if (!flags.secure) (sessiony ? fails : warns).push(`cookie ${n} lacks Secure`);
      if (sessiony && !flags.httponly) fails.push(`session-like cookie ${n} lacks HttpOnly — readable by any injected script`);
      if (!flags.samesite) warns.push(`cookie ${n} has no SameSite (set Lax or Strict)`);
      else if (/none/i.test(flags.samesite) && sessiony) warns.push(`session-like cookie ${n} uses SameSite=None — needs CSRF protection`);
    }
    if (!headers['strict-transport-security']) warns.push('no Strict-Transport-Security header on the auth page');
    if (!/no-store/i.test(headers['cache-control'] || '')) warns.push('auth page not Cache-Control: no-store — may be served from cache after sign-out');
    if (!headers['content-security-policy']) warns.push('no Content-Security-Policy on the auth page');
    info.cookies = setCookies.length;
  }

  // Same finding on several fields of one form (e.g. password + confirm) is reported once.
  const dedupe = (arr) => arr.splice(0, arr.length, ...new Set(arr));
  dedupe(fails); dedupe(warns);
  const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
  const label = isUrl ? target : path.relative(process.cwd(), path.resolve(target));
  console.log(`[auth-audit] ${label} | score=${score} forms=${info.forms.map((f) => f.kind).join(',') || 'none'} fails=${fails.length} warns=${warns.length}`);
  for (const x of fails) console.log(`  ✗ ${x}`);
  for (const x of warns) console.log(`  ! ${x}`);
  allReports.push({ target, score, fails, warns, info });
}
console.log('  (backend not checked: password hashing, rate limits, enumeration timing, token lifetimes — confirm separately)');
const j = opt('json'); if (j) fs.writeFileSync(j, JSON.stringify(allReports, null, 2));
if (args.includes('--strict') && allReports.some((r) => r.fails.length)) process.exit(1);
