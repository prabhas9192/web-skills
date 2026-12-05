#!/usr/bin/env node
// email-lint.mjs — lint an HTML email (.html) or a full message (.eml). No dependencies.
//   node email-lint.mjs <email.html | message.eml> [--marketing] [--json out.json]

import fs from 'node:fs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`email-lint.mjs — HTML email lint

Usage:
  node email-lint.mjs <email.html | message.eml> [--marketing] [--json out.json]

--marketing   also require unsubscribe link, postal address, and (for .eml) one-click
              List-Unsubscribe + List-Unsubscribe-Post headers (RFC 8058)`);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const file = args[0];
const marketing = args.includes('--marketing');
const raw = fs.readFileSync(file, 'utf8');
const fails = [], warns = [], info = {};

// ---------- split .eml ----------
let html = raw, headers = {}, textPart = null;
if (/\.eml$/i.test(file) || /^(From|To|Subject|MIME-Version):/mi.test(raw.slice(0, 2000))) {
  const [head] = raw.split(/\r?\n\r?\n/);
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) { const m = line.match(/^([\w-]+):\s*(.*)$/); if (m) headers[m[1].toLowerCase()] = m[2]; }
  const decodeQP = (s) => s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const parts = raw.split(/\r?\n--[^\r\n]+/);
  for (const p of parts) {
    const ct = (p.match(/Content-Type:\s*([^;\r\n]+)/i) || [])[1]?.toLowerCase();
    const enc = (p.match(/Content-Transfer-Encoding:\s*(\S+)/i) || [])[1]?.toLowerCase();
    const bodyStart = p.search(/\r?\n\r?\n/); if (bodyStart < 0 || !ct) continue;
    let body = p.slice(bodyStart).trim();
    if (enc === 'base64') body = Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
    else if (enc === 'quoted-printable') body = decodeQP(body);
    if (ct === 'text/html') html = body; else if (ct === 'text/plain') textPart = body;
  }
  info.subject = headers.subject || null;
  if (!headers.subject) fails.push('no Subject header');
  else if (headers.subject.length > 78) warns.push(`subject is ${headers.subject.length} chars — mobile shows ~35–45; front-load the point`);
  if (!textPart) warns.push('no text/plain part — some clients and spam filters expect one');
  const from = headers.from || ''; info.from = from;
  if (/no-?reply@/i.test(from)) warns.push('From is a no-reply address — use a monitored reply-to or a named sender');
  if (from && !/"?[^"<]+"?\s*</.test(from)) warns.push('From has no display name (e.g. "Kestrel <hello@…>")');
}

// ---------- size ----------
const bytes = Buffer.byteLength(html); info.htmlKB = Math.round(bytes / 1024);
if (bytes > 102 * 1024) fails.push(`HTML is ${info.htmlKB} KB — Gmail clips over ~102 KB (footer and unsubscribe disappear)`);
else if (bytes > 80 * 1024) warns.push(`HTML is ${info.htmlKB} KB — close to Gmail's ~102 KB clipping limit`);

const lower = html.toLowerCase();
const attr = (tag, n) => { const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const text = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// ---------- structure ----------
if (!/<html[^>]*\slang=/i.test(html)) warns.push('<html> has no lang attribute (screen readers mispronounce)');
if (!/<meta[^>]+name=["']viewport/i.test(html)) warns.push('no viewport meta — mobile clients may render desktop width');
if (!/color-scheme/i.test(html)) warns.push('no color-scheme / supported-color-schemes meta — dark-mode clients may invert colors unpredictably');
if (/<script\b/i.test(html)) fails.push('contains <script> — stripped by every client and a spam signal');
if (/<form\b/i.test(html)) warns.push('contains <form> — most clients block or break forms in email');
if (/<link[^>]+rel=["']stylesheet/i.test(html)) fails.push('external stylesheet — clients ignore it; inline critical styles');
if (/display\s*:\s*(flex|grid)/i.test(html)) warns.push('uses display:flex/grid — Outlook (Windows) and some apps ignore it; use tables for layout');
if (/position\s*:\s*(absolute|fixed)/i.test(html)) warns.push('uses position:absolute/fixed — unsupported in many clients');
if (/<video\b|<iframe\b|<object\b|<embed\b/i.test(html)) fails.push('embedded video/iframe/object — not supported; link to it with a thumbnail image');
const preheader = /class=["'][^"']*preheader|display\s*:\s*none[^"]*max-height\s*:\s*0|mso-hide\s*:\s*all/i.test(html);
if (!preheader) warns.push('no preheader (hidden preview text) — inboxes show random body text instead');
const width = [...html.matchAll(/(?:max-)?width\s*[:=]\s*["']?(\d{3,4})(px)?/gi)].map((m) => +m[1]).filter((w) => w > 400);
if (width.length && Math.max(...width) > 640) warns.push(`layout width ${Math.max(...width)}px — keep the main container ≤ 600–640px`);

// ---------- images ----------
const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
info.images = imgs.length;
const noAlt = imgs.filter((t) => attr(t, 'alt') === null);
const noDims = imgs.filter((t) => !attr(t, 'width') && !/width\s*:/i.test(attr(t, 'style') || ''));
const httpImg = imgs.filter((t) => /^http:\/\//i.test(attr(t, 'src') || ''));
if (noAlt.length) fails.push(`${noAlt.length} image(s) without alt — content disappears when images are blocked`);
if (noDims.length) warns.push(`${noDims.length} image(s) without width — Outlook may render them at full size`);
if (httpImg.length) fails.push(`${httpImg.length} image(s) over plain http — blocked or warned by clients`);
if (imgs.length && text.length < 80) fails.push('mostly images, almost no text — spam signal and unreadable with images off');

// ---------- links & buttons ----------
const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: attr(m[1], 'href') || '', text: m[2].replace(/<[^>]+>/g, '').trim(), tag: m[1] }));
info.links = links.length;
const httpLinks = links.filter((l) => /^http:\/\//i.test(l.href));
if (httpLinks.length) warns.push(`${httpLinks.length} link(s) use http:// — use https`);
const vague = links.filter((l) => /^(click here|here|link|this|read more)$/i.test(l.text));
if (vague.length) warns.push(`${vague.length} vague link text(s) ("${vague[0].text}") — say what happens`);
const shorteners = links.filter((l) => /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd)\//i.test(l.href));
if (shorteners.length) fails.push('URL shorteners in links — strong spam signal');
const mismatch = links.filter((l) => /^https?:\/\/[^\s]+$/i.test(l.text) && l.href && (() => { try { return new URL(l.text).hostname !== new URL(l.href).hostname; } catch { return false; } })());
if (mismatch.length) fails.push('link text shows one domain but points to another — phishing signal');
const unsub = links.some((l) => /unsubscribe|opt[- ]?out|manage (your )?(email )?preferences|email settings/i.test(l.text + ' ' + l.href));

// ---------- marketing requirements ----------
if (marketing) {
  if (!unsub) fails.push('marketing email without an unsubscribe / manage-preferences link');
  if (!/\d{3,6}|\b(street|st\.|road|rd\.|avenue|ave|suite|floor|po box|lane)\b/i.test(text.slice(-1500))) warns.push('no postal address found in the footer (required for commercial email under CAN-SPAM and similar laws)');
  if (Object.keys(headers).length) {
    if (!headers['list-unsubscribe']) fails.push('no List-Unsubscribe header (required by Gmail/Yahoo for bulk senders)');
    else if (!/^\s*<https:/i.test(headers['list-unsubscribe']) && !/,\s*<https:/i.test(headers['list-unsubscribe'])) warns.push('List-Unsubscribe has no https URL — one-click needs one');
    if (!/List-Unsubscribe=One-Click/i.test(headers['list-unsubscribe-post'] || '')) fails.push('no "List-Unsubscribe-Post: List-Unsubscribe=One-Click" header (RFC 8058 one-click)');
  } else warns.push('HTML only — re-run on the sent .eml to verify List-Unsubscribe headers');
}

// ---------- copy ----------
if (/\b(woo+hoo+|supercharge|unlock your potential|act now|100% free|risk[- ]free|winner)\b/i.test(text)) warns.push('hype/spam-trigger wording in body — keep it calm and specific');
if (headers.subject && (/^[^a-z]*[A-Z]{6,}[^a-z]*$/.test(headers.subject) || /!!|\$\$\$/.test(headers.subject))) warns.push('subject in all caps or with !!/$$$ — spam signal');

const score = Math.max(0, 100 - fails.length * 15 - warns.length * 5);
console.log(`[email-lint] ${file} | score=${score} fails=${fails.length} warns=${warns.length} html=${info.htmlKB}KB images=${info.images} links=${info.links}${marketing ? ' (marketing)' : ''}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
const j = opt('json'); if (j) fs.writeFileSync(j, JSON.stringify({ file, score, fails, warns, info }, null, 2));
process.exit(fails.length ? 1 : 0);
