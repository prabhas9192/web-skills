#!/usr/bin/env node
// email-dns.mjs — check SPF, DKIM, DMARC and MX for a sending domain. No dependencies.
//   node email-dns.mjs example.com [--dkim-selector s1,google,resend] [--json out.json]

import dns from 'node:dns/promises';
import fs from 'node:fs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`email-dns.mjs — SPF / DKIM / DMARC / MX check

Usage:
  node email-dns.mjs <domain> [--dkim-selector a,b,c] [--json out.json]

Common DKIM selectors are tried automatically if none are given
(google, selector1, selector2, s1, s2, k1, default, resend, mail, dkim, smtp, pm, mandrill, mxvault).`);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const domain = args[0].replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
const selectors = (opt('dkim-selector', '') || 'google,selector1,selector2,s1,s2,k1,default,resend,mail,dkim,smtp,pm,mandrill,mxvault').split(',').map((s) => s.trim()).filter(Boolean);

const fails = [], warns = [], info = {};
const txt = async (name) => { try { return (await dns.resolveTxt(name)).map((r) => r.join('')); } catch { return []; } };

// ---------- SPF ----------
const spfRecords = (await txt(domain)).filter((r) => /^v=spf1\b/i.test(r));
info.spf = spfRecords;
if (!spfRecords.length) fails.push('no SPF record (TXT "v=spf1 …") — receivers can\'t verify who may send for this domain');
else if (spfRecords.length > 1) fails.push(`${spfRecords.length} SPF records — exactly one is allowed (merge them), otherwise SPF fails (permerror)`);
else {
  const spf = spfRecords[0];
  if (/\+all\b/.test(spf)) fails.push('SPF ends in +all — anyone may send as this domain');
  else if (/\?all\b/.test(spf)) warns.push('SPF uses ?all (neutral) — use ~all while testing, then -all');
  else if (!/[-~]all\b/.test(spf) && !/\bredirect=/i.test(spf)) warns.push('SPF has no all mechanism at the end'); // redirect= inherits the target's all
  // Count DNS-querying mechanisms recursively (limit 10)
  let lookups = 0; const seen = new Set();
  async function count(record, depth) {
    for (const term of record.split(/\s+/)) {
      const m = term.replace(/^[+~?-]/, '').match(/^(include|a|mx|ptr|exists|redirect)(?::|=|$)(.*)/i);
      if (!m) continue;
      lookups++;
      const target = m[2];
      if (/^(include|redirect)$/i.test(m[1]) && target && !seen.has(target) && depth < 5) {
        seen.add(target);
        const inner = (await txt(target)).find((r) => /^v=spf1\b/i.test(r));
        if (inner) await count(inner, depth + 1);
      }
    }
  }
  await count(spf, 0); info.spfLookups = lookups;
  if (lookups > 10) fails.push(`SPF needs ${lookups} DNS lookups — the limit is 10 (permerror); flatten or remove includes`);
  else if (lookups > 8) warns.push(`SPF uses ${lookups}/10 DNS lookups — close to the limit`);
}

// ---------- DMARC ----------
const dmarc = (await txt(`_dmarc.${domain}`)).find((r) => /^v=DMARC1\b/i.test(r));
info.dmarc = dmarc || null;
if (!dmarc) fails.push('no DMARC record at _dmarc.' + domain + ' — required by Gmail/Yahoo for bulk senders; start with "v=DMARC1; p=none; rua=mailto:dmarc@' + domain + '"');
else {
  const p = (dmarc.match(/;\s*p=(\w+)/i) || [])[1]?.toLowerCase();
  if (!p) fails.push('DMARC record has no p= policy');
  else if (p === 'none') warns.push('DMARC p=none (monitoring only) — move to quarantine, then reject, once reports are clean');
  if (!/rua=/i.test(dmarc)) warns.push('DMARC has no rua= reporting address — you won\'t see spoofing or misconfigured senders');
  const pct = (dmarc.match(/pct=(\d+)/i) || [])[1]; if (pct && +pct < 100) warns.push(`DMARC applies to only ${pct}% of mail`);
}

// ---------- DKIM ----------
const dkimFound = [];
await Promise.all(selectors.map(async (s) => {
  const recs = await txt(`${s}._domainkey.${domain}`);
  const r = recs.find((x) => /v=DKIM1|k=rsa|k=ed25519|p=/i.test(x));
  if (r) {
    const key = (r.match(/p=([A-Za-z0-9+/=]*)/) || [])[1] || '';
    dkimFound.push({ selector: s, keyBits: key ? Math.round((key.length * 6) / 8) * 8 : 0, revoked: key === '' });
  } else {
    try { const c = await dns.resolveCname(`${s}._domainkey.${domain}`); if (c.length) dkimFound.push({ selector: s, cname: c[0] }); } catch {}
  }
}));
info.dkim = dkimFound;
if (!dkimFound.length) warns.push(`no DKIM key found for selectors [${selectors.join(', ')}] — pass --dkim-selector with your provider's selector (DKIM is required for good deliverability)`);
// A null-sender domain (SPF "v=spf1 -all" with no mechanisms) declares it sends no mail;
// empty DKIM keys there are intentional, not a misconfiguration.
const nullSender = spfRecords.length === 1 && /^v=spf1\s+-all\s*$/i.test(spfRecords[0].trim());
if (nullSender) { info.nullSender = true; warns.splice(0, warns.length, ...warns.filter((w) => !/DKIM|DMARC has no rua/.test(w))); console.error(`[email-dns] ${domain} declares it sends no email (SPF "-all" only) — fine if intended; don't send from it.`); }
for (const d of nullSender ? [] : dkimFound) {
  if (d.revoked) warns.push(`DKIM selector "${d.selector}" has an empty key (revoked)`);
  else if (d.keyBits && d.keyBits < 1500) warns.push(`DKIM selector "${d.selector}" key looks ~1024-bit — use 2048-bit`);
}

// ---------- MX ----------
try { const mx = await dns.resolveMx(domain); info.mx = mx.sort((a, b) => a.priority - b.priority).map((m) => m.exchange); }
catch { info.mx = []; warns.push('no MX record — replies to this domain bounce; set a Reply-To that reaches a person'); }

// ---------- output ----------
const score = Math.max(0, 100 - fails.length * 25 - warns.length * 8);
console.log(`[email-dns] ${domain} | score=${score} spf=${spfRecords.length ? 'yes' : 'no'} dmarc=${dmarc ? 'yes' : 'no'} dkim=${dkimFound.map((d) => d.selector).join(',') || 'none'} mx=${(info.mx || []).length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
const j = opt('json'); if (j) fs.writeFileSync(j, JSON.stringify({ domain, score, fails, warns, info }, null, 2));
process.exit(fails.length ? 1 : 0);
