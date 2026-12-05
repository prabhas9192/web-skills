#!/usr/bin/env node
// ops-check.mjs — operational health check for a live site or a project directory.
// No dependencies (Node 18+). Checks TLS expiry, page weight budget, caching/compression,
// PWA manifest + service worker, security.txt, and repo operating hygiene.
//
//   node ops-check.mjs <https://url | ./dir | ./file.html> [--budget-kb 1500] [--json out.json] [--strict]

import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`ops-check.mjs — operational health check

Usage:
  node ops-check.mjs <https://url | ./dir | ./file.html> [options]

Options:
  --budget-kb <n>   Page-weight budget in KB for HTML + linked assets (default 1500)
  --json <file>     Write the full report as JSON
  --strict          Exit 1 if any check fails
  --help, -h        Show this help`);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const target = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && !['--strict'].includes(args[i - 1])));
const budgetKB = parseInt(opt('budget-kb', '1500'), 10);
const isUrl = /^https?:\/\//i.test(target);

const fails = [], warns = [], info = {};
const kb = (b) => Math.round(b / 1024);

// ---------- helpers ----------
async function fetchInfo(url) {
  try {
    const res = await fetch(url, { headers: { 'Accept-Encoding': 'br, gzip', 'User-Agent': 'ops-check/1.0' }, redirect: 'follow' });
    const buf = Buffer.from(await res.arrayBuffer());
    return { ok: res.ok, status: res.status, headers: Object.fromEntries(res.headers), bytes: Number(res.headers.get('content-length')) || buf.length, body: buf };
  } catch (e) { return { ok: false, status: 0, headers: {}, bytes: 0, body: Buffer.alloc(0), error: String(e.message || e) }; }
}
function certDaysLeft(host) {
  return new Promise((resolve) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 8000 }, () => {
      const c = s.getPeerCertificate(); s.end();
      resolve(c && c.valid_to ? Math.floor((new Date(c.valid_to) - Date.now()) / 86400000) : null);
    });
    s.on('error', () => resolve(null)); s.on('timeout', () => { s.destroy(); resolve(null); });
  });
}
// Pull asset references out of HTML (good enough for budgets; not a full parser).
function assetRefs(html) {
  const refs = new Set();
  const re = /<(?:script[^>]*\ssrc|link[^>]*\shref|img[^>]*\ssrc|source[^>]*\ssrcset|video[^>]*\sposter)=["']([^"']+)["']/gi;
  let m; while ((m = re.exec(html))) {
    const tag = m[0].toLowerCase();
    if (tag.startsWith('<link') && !/rel=["']?(stylesheet|preload|icon|manifest|modulepreload)/i.test(m[0])) continue;
    const first = m[1].split(',')[0].trim().split(/\s+/)[0];
    // Skip template placeholders inside inline JS/HTML templates (${x}, {{x}}, <%= x %>).
    if (first && !first.startsWith('data:') && !first.startsWith('#') && !/\$\{|\{\{|<%/.test(first)) refs.add(first);
  }
  const css = /url\(["']?([^"')]+)["']?\)/gi; while ((m = css.exec(html))) if (!m[1].startsWith('data:')) refs.add(m[1]);
  return [...refs];
}
const kind = (u) => /\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(u) ? 'image' : /\.(woff2?|ttf|otf)(\?|$)/i.test(u) ? 'font'
  : /\.css(\?|$)|fonts\.googleapis/i.test(u) ? 'css' : /\.m?js(\?|$)/i.test(u) ? 'js' : 'other';

// ---------- load page ----------
let html = '', baseDir = null, pageUrl = null, projectDir = null;
if (isUrl) {
  pageUrl = target;
  const page = await fetchInfo(pageUrl);
  if (!page.ok) { fails.push(`page not reachable: HTTP ${page.status} ${page.error || ''}`.trim()); }
  html = page.body.toString('utf8'); info.page = { status: page.status, bytes: page.bytes };
  // caching/compression on the document
  const ce = page.headers['content-encoding']; if (page.ok && !ce) warns.push('HTML served without compression (no br/gzip content-encoding)');
  const cc = page.headers['cache-control'] || ''; if (page.ok && !cc) warns.push('HTML has no Cache-Control header (set no-cache or a short max-age + revalidation)');
  // TLS
  if (pageUrl.startsWith('https://')) {
    const days = await certDaysLeft(new URL(pageUrl).hostname); info.tlsDaysLeft = days;
    if (days === null) warns.push('could not read TLS certificate');
    else if (days < 14) fails.push(`TLS certificate expires in ${days} days`);
    else if (days < 30) warns.push(`TLS certificate expires in ${days} days — confirm auto-renewal`);
  } else warns.push('site is not served over HTTPS');
} else {
  const p = path.resolve(target);
  if (!fs.existsSync(p)) { console.error(`not found: ${target}`); process.exit(2); }
  const st = fs.statSync(p);
  projectDir = st.isDirectory() ? p : path.dirname(p);
  const file = st.isDirectory() ? ['index.html', 'public/index.html', 'dist/index.html', 'build/index.html', 'out/index.html'].map((f) => path.join(p, f)).find(fs.existsSync) : p;
  if (file) { html = fs.readFileSync(file, 'utf8'); baseDir = path.dirname(file); info.page = { file: path.relative(process.cwd(), file), bytes: Buffer.byteLength(html) }; }
  else warns.push('no built index.html found (looked in ., public, dist, build, out) — page-weight and PWA checks skipped');
}

// ---------- page weight ----------
if (html) {
  const refs = assetRefs(html);
  const byKind = { html: Buffer.byteLength(html), css: 0, js: 0, image: 0, font: 0, other: 0 };
  const missing = [], uncached = [];
  let thirdParty = 0;
  await Promise.all(refs.slice(0, 60).map(async (r) => {
    let bytes = 0;
    if (isUrl || /^https?:\/\//i.test(r) || r.startsWith('//')) {
      const u = new URL(r.startsWith('//') ? 'https:' + r : r, pageUrl || 'https://invalid.local/');
      if (!pageUrl && u.hostname === 'invalid.local') return;
      if (pageUrl && u.origin !== new URL(pageUrl).origin) thirdParty++;
      else if (!pageUrl) thirdParty++;
      const res = await fetchInfo(u.href);
      if (!res.ok) { missing.push(r); return; }
      bytes = res.bytes;
      const cc = res.headers['cache-control'] || '';
      if (pageUrl && u.origin === new URL(pageUrl).origin && !/max-age=\d{5,}|immutable/.test(cc)) uncached.push(r);
    } else {
      const f = path.resolve(baseDir, r.split(/[?#]/)[0].replace(/^\//, baseDir === projectDir ? '' : ''));
      const alt = path.resolve(projectDir, r.split(/[?#]/)[0].replace(/^\//, ''));
      const real = fs.existsSync(f) ? f : fs.existsSync(alt) ? alt : null;
      if (!real) { missing.push(r); return; }
      bytes = fs.statSync(real).size;
    }
    byKind[kind(r)] += bytes;
  }));
  const total = Object.values(byKind).reduce((a, b) => a + b, 0);
  info.pageWeight = { totalKB: kb(total), budgetKB, byKindKB: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, kb(v)])), requests: refs.length + 1, thirdPartyRequests: thirdParty };
  if (total > budgetKB * 1024) fails.push(`page weight ${kb(total)} KB exceeds budget ${budgetKB} KB (images ${kb(byKind.image)} KB, JS ${kb(byKind.js)} KB)`);
  else if (total > budgetKB * 1024 * 0.8) warns.push(`page weight ${kb(total)} KB is within 20% of the ${budgetKB} KB budget`);
  if (byKind.image > total * 0.6 && byKind.image > 500 * 1024) warns.push(`images are ${Math.round(100 * byKind.image / total)}% of page weight — resize/convert to AVIF/WebP`);
  if (missing.length) fails.push(`${missing.length} referenced asset(s) missing: ${missing.slice(0, 5).join(', ')}`);
  if (uncached.length) warns.push(`${uncached.length} same-origin asset(s) without long-lived caching (use hashed filenames + max-age=31536000, immutable): ${uncached.slice(0, 3).join(', ')}`);
  if (refs.length > 60) warns.push(`${refs.length} assets referenced; only the first 60 were weighed`);

  // ---------- PWA ----------
  const manifestHref = (html.match(/<link[^>]*rel=["']manifest["'][^>]*href=["']([^"']+)["']/i) || html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']manifest["']/i) || [])[1];
  const swRegistered = /serviceWorker\s*\.\s*register\s*\(/.test(html);
  info.pwa = { manifest: Boolean(manifestHref), serviceWorkerRegisteredInline: swRegistered };
  if (manifestHref) {
    let manifest = null;
    try {
      if (isUrl) manifest = JSON.parse((await fetchInfo(new URL(manifestHref, pageUrl).href)).body.toString('utf8'));
      else manifest = JSON.parse(fs.readFileSync(path.resolve(baseDir, manifestHref.replace(/^\//, '')), 'utf8'));
    } catch { fails.push(`manifest ${manifestHref} missing or not valid JSON`); }
    if (manifest) {
      const need = ['name', 'short_name', 'start_url', 'display'].filter((k) => !manifest[k]);
      if (need.length) warns.push(`manifest missing: ${need.join(', ')}`);
      const sizes = (manifest.icons || []).flatMap((i) => String(i.sizes || '').split(/\s+/));
      for (const s of ['192x192', '512x512']) if (!sizes.includes(s)) warns.push(`manifest has no ${s} icon (needed for install)`);
      if (!(manifest.icons || []).some((i) => /maskable/.test(i.purpose || ''))) warns.push('manifest has no maskable icon (Android icons get letterboxed)');
      info.pwa.manifestFields = Object.keys(manifest);
    }
    if (!swRegistered) warns.push('manifest present but no inline serviceWorker.register() found — installable PWAs need a service worker (it may be registered in a bundled script)');
  }

  // ---------- security.txt (live) ----------
  if (isUrl) {
    const st = await fetchInfo(new URL('/.well-known/security.txt', pageUrl).href);
    info.securityTxt = st.ok;
    if (!st.ok) warns.push('/.well-known/security.txt missing (gives researchers a way to report vulnerabilities)');
    else {
      const exp = (st.body.toString('utf8').match(/^Expires:\s*(.+)$/mi) || [])[1];
      if (!exp) warns.push('security.txt has no Expires field (required by RFC 9116)');
      else if (new Date(exp) < new Date()) fails.push(`security.txt expired on ${exp.trim()}`);
    }
  }
}

// ---------- repo operating hygiene ----------
if (projectDir) {
  const has = (...ps) => ps.some((p) => fs.existsSync(path.join(projectDir, p)));
  const repo = {
    git: has('.git'),
    lockfile: has('package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock'),
    dependencyBot: has('.github/dependabot.yml', '.github/dependabot.yaml', 'renovate.json', '.github/renovate.json', 'renovate.json5'),
    ciWorkflow: fs.existsSync(path.join(projectDir, '.github/workflows')) && fs.readdirSync(path.join(projectDir, '.github/workflows')).length > 0,
    codeowners: has('CODEOWNERS', '.github/CODEOWNERS', 'docs/CODEOWNERS'),
    runbookOrOpsRegister: has('RUNBOOK.md', 'runbook.md', 'ops-register.md', 'docs/runbook.md', 'docs/ops-register.md', 'OPERATIONS.md'),
    packageJson: has('package.json'),
  };
  info.repo = repo;
  if (!repo.git) warns.push('not a git repository — no history, review, or rollback');
  if (repo.packageJson && !repo.lockfile) warns.push('package.json without a lockfile — builds are not reproducible');
  if (repo.packageJson && !repo.dependencyBot) warns.push('no Dependabot/Renovate config — dependency updates rely on memory (template: assets/dependabot.yml)');
  if (!repo.ciWorkflow) warns.push('no CI workflow — quality can regress silently (template: assets/ui-quality.yml)');
  if (!repo.codeowners) warns.push('no CODEOWNERS — reviews and alerts have no default owner');
  if (!repo.runbookOrOpsRegister) warns.push('no runbook/ops register — renewals, owners and rollback steps live in someone\'s head (template: assets/ops-register.md)');
  else {
    const regFile = ['ops-register.md', 'docs/ops-register.md', 'RUNBOOK.md', 'runbook.md', 'docs/runbook.md', 'OPERATIONS.md']
      .map((p) => path.join(projectDir, p)).find((p) => fs.existsSync(p));
    if (regFile) {
      const regTxt = fs.readFileSync(regFile, 'utf8');
      if (/<how to roll back|<what, how often|<uptime tool|<site name>/i.test(regTxt)) {
        fails.push(`${path.basename(regFile)} contains unfilled <placeholder> template fields (owners/backups/monitoring/rollback)`);
      }
      if (/-\s*Primary on-call:\s*$/mi.test(regTxt)) {
        fails.push(`${path.basename(regFile)} leaves Primary on-call owner blank`);
      }
    }
  }
}

// ---------- output ----------
const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
const label = isUrl ? target : path.relative(process.cwd(), path.resolve(target)) || '.';
const pw = info.pageWeight ? ` weight=${info.pageWeight.totalKB}/${budgetKB}KB req=${info.pageWeight.requests}` : '';
const tlsStr = info.tlsDaysLeft != null ? ` tls=${info.tlsDaysLeft}d` : '';
console.log(`[ops-check] ${label} | score=${score} fails=${fails.length} warns=${warns.length}${pw}${tlsStr}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
const jsonPath = opt('json'); if (jsonPath) fs.writeFileSync(jsonPath, JSON.stringify({ target, score, fails, warns, info }, null, 2));
if (args.includes('--strict') && fails.length) process.exit(1);
