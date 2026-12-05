#!/usr/bin/env node
// strategy-content-audit.mjs — Audits copy readability, placeholder leaks, freshness dates,
// hreflang localization tags, LocalBusiness JSON-LD, and URL redirect CSV/JSON maps.
// Zero external dependencies (Node 18+).
//
// Usage:
//   node strategy-content-audit.mjs <https://url | ./dir | ./file.html>
//     [--redirects redirects.csv] [--local] [--max-grade 10] [--json out.json] [--strict]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`strategy-content-audit.mjs — Copy, readability, hreflang, Local SEO & redirect auditor

Usage:
  node strategy-content-audit.mjs <https://url | ./dir | ./file.html> [options]

Options:
  --redirects <file>   Validate old->new CSV or JSON redirect map (loops, chains, targets)
  --local              Enforce LocalBusiness / PostalAddress JSON-LD completeness
  --max-grade <n>      Max Flesch-Kincaid reading grade before warning/failure (default 11)
  --json <file>        Write full JSON report
  --strict             Exit 1 if any failure occurs`);
  process.exit(0);
}

const opt = (n, d = null) => {
  const i = args.indexOf('--' + n);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const strict = args.includes('--strict');
const localMode = args.includes('--local');
const maxGrade = parseFloat(opt('max-grade', '11')) || 11;
const redirectsFile = opt('redirects', null);
const jsonPath = opt('json', null);
const target = args.find((a, i) => !a.startsWith('--') && !['--redirects', '--max-grade', '--json'].includes(args[i - 1]));

if (!target) {
  console.error('Error: Provide a target URL, directory, or HTML file.');
  process.exit(1);
}

const fails = [];
const warns = [];
const info = {};

function stripHtmlToProse(html) {
  const noHead = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');
  return noHead
    .replace(/<\/(p|li|h[1-6]|div|section|article|blockquote|td|th)>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = cleaned.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

function readabilityMetrics(text) {
  const words = text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  const sentences = text.split(/[.!?]+(?:\s+|$)/).map((s) => s.trim()).filter((s) => (s.match(/[A-Za-z]+/g) || []).length >= 3);
  if (words.length < 40 || sentences.length === 0) return { words: words.length, sentences: sentences.length, grade: null, avgSentenceLen: null };
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const wPerS = words.length / sentences.length;
  const sPerW = syllables / words.length;
  const grade = +(0.39 * wPerS + 11.8 * sPerW - 15.59).toFixed(1);
  return { words: words.length, sentences: sentences.length, grade, avgSentenceLen: +wPerS.toFixed(1) };
}

function extractAttrs(tag) {
  const attrs = {};
  const re = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m;
  while ((m = re.exec(tag))) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return attrs;
}

const htmlFiles = [];
let loadedFromUrl = false;
if (/^https?:\/\//i.test(target)) {
  loadedFromUrl = true;
  const res = await fetch(target, { headers: { 'User-Agent': 'StrategyContentAudit/1.0' } });
  const html = await res.text();
  if (!res.ok) fails.push(`Target URL returned HTTP ${res.status}`);
  htmlFiles.push({ name: target, html });
} else {
  const resolved = path.resolve(target);
  if (!fs.existsSync(resolved)) {
    console.error(`Not found: ${target}`);
    process.exit(1);
  }
  const st = fs.statSync(resolved);
  if (st.isFile()) {
    htmlFiles.push({ name: path.basename(resolved), html: fs.readFileSync(resolved, 'utf8') });
  } else {
    const ignoreDirs = new Set(['node_modules', '.git', '.next', 'coverage', '.turbo']);
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ignoreDirs.has(ent.name)) continue;
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(p);
        else if (/\.html?$/i.test(ent.name)) htmlFiles.push({ name: path.relative(resolved, p), html: fs.readFileSync(p, 'utf8') });
      }
    };
    walk(resolved);
    // Detect & validate strategy brief if present
    const briefPath = ['SITE-BRIEF.md', 'site-brief.md', 'docs/site-brief.md', 'docs/strategy.md', 'BRIEF.md']
      .map((f) => path.join(resolved, f)).find((p) => fs.existsSync(p));
    info.hasStrategyBrief = Boolean(briefPath);
    if (!briefPath) {
      warns.push('No strategy/content brief found (recommended: docs/site-brief.md before launch)');
    } else {
      const briefTxt = fs.readFileSync(briefPath, 'utf8');
      if (/^#\s+Website Strategy/i.test(briefTxt)) {
        const emptyFields = ['One primary visitor action', 'Success metric', 'Site / incident owner', 'Company legal entity']
          .filter((lbl) => new RegExp(`\\*\\*${lbl}[^*]*\\*\\*:\\s*$`, 'mi').test(briefTxt));
        if (emptyFields.length) {
          fails.push(`[${path.relative(resolved, briefPath)}] Strategy brief leaves core fields blank: ${emptyFields.join(', ')}`);
        }
      }
    }
  }
}

if (htmlFiles.length === 0) {
  warns.push('No HTML files found to audit');
}

const placeholderRules = [
  { name: 'Lorem ipsum filler', re: /\blorem ipsum\b|\bdolor sit amet\b/i },
  { name: 'TBD/TODO placeholder', re: /\b(?:TBD|TODO|FIXME|COMING SOON)\b/ },
  { name: 'Dummy contact/persona', re: /\b(?:john doe|jane doe|acme corp|123 main st(?:reet)?)\b|@example\.com/i },
  { name: 'Square-bracket template token', re: /\[(?:insert|your company|company name|date|city|email)[^\]]{0,32}\]/i },
];

const jsonLdAll = [];
const pageSummaries = [];

for (const file of htmlFiles.slice(0, 30)) {
  const html = file.html;
  const visibleProse = stripHtmlToProse(html);

  // 1. Placeholders
  for (const pr of placeholderRules) {
    if (pr.re.test(visibleProse)) {
      fails.push(`[${file.name}] Placeholder copy detected (${pr.name})`);
    }
  }

  // 2. Readability
  const read = readabilityMetrics(visibleProse);
  if (read.grade !== null && read.grade > maxGrade + 3) {
    fails.push(`[${file.name}] Reading level FK grade ${read.grade} exceeds hard ceiling ${maxGrade + 3} (avg sentence ${read.avgSentenceLen} words)`);
  } else if (read.grade !== null && read.grade > maxGrade) {
    warns.push(`[${file.name}] Reading level FK grade ${read.grade} above target ${maxGrade} (simplify sentences; avg ${read.avgSentenceLen} words)`);
  }

  // 3. Freshness date checks for articles/blog/docs/changelog/legal
  const isTimeSensitive = /article|blog|guide|changelog|release|privacy|terms|pricing|status/i.test(file.name)
    || /<article\b/i.test(html);
  const hasTimeEl = /<time\b[^>]*datetime=["']?\d{4}-\d{2}-\d{2}/i.test(html);
  const hasVisibleUpdated = /\b(?:last updated|updated on|effective date|published)\s*:?\s*(?:\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4})/i.test(visibleProse);
  const hasSchemaDate = /"(?:dateModified|datePublished)"\s*:\s*"\d{4}-\d{2}-\d{2}/i.test(html);
  if (isTimeSensitive && !hasTimeEl && !hasVisibleUpdated && !hasSchemaDate) {
    fails.push(`[${file.name}] Time-sensitive/article/legal page lacks <time datetime="YYYY-MM-DD"> or updated date stamp`);
  }

  // 4. Multilingual hreflang & RTL checks
  const htmlLangMatch = html.match(/<html\b[^>]*\blang=["']([^"']+)["']/i);
  const htmlLang = htmlLangMatch ? htmlLangMatch[1].trim() : '';
  const htmlDirMatch = html.match(/<html\b[^>]*\bdir=["']([^"']+)["']/i);
  const htmlDir = htmlDirMatch ? htmlDirMatch[1].trim().toLowerCase() : '';
  if (htmlLang && /^(ar|he|fa|ur)(?:-|$)/i.test(htmlLang) && htmlDir !== 'rtl') {
    fails.push(`[${file.name}] RTL language lang="${htmlLang}" requires <html dir="rtl">`);
  }
  if (htmlDir === 'rtl' && /style=["'][^"']*text-align\s*:\s*left/i.test(html)) {
    warns.push(`[${file.name}] RTL document uses hardcoded inline text-align: left (use text-align: start)`);
  }

  // 4b. Vague action labels on buttons/CTAs (§8 microcopy)
  const btnRe = /<(?:button|a)\b([^>]*)>([\s\S]*?)<\/(?:button|a)>/gi;
  let bm;
  while ((bm = btnRe.exec(html))) {
    const attrs = extractAttrs(bm[1]);
    if (bm[0].toLowerCase().startsWith('<a') && attrs.role !== 'button' && !/\bbtn\b|cta/i.test(attrs.class || '')) continue;
    if (attrs['aria-label']) continue;
    const labelTxt = bm[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (/^(?:click here|read more|learn more|submit|ok|go|yes|no|more)$/i.test(labelTxt)) {
      fails.push(`[${file.name}] Vague action label "${labelTxt}" on button/CTA — name the specific verb + object`);
    }
  }
  const hreflangs = [];
  const linkRe = /<link\b[^>]*>/gi;
  let lm;
  while ((lm = linkRe.exec(html))) {
    const attrs = extractAttrs(lm[0]);
    if (attrs.rel && attrs.rel.toLowerCase().split(/\s+/).includes('alternate') && attrs.hreflang) {
      hreflangs.push({ hreflang: attrs.hreflang.trim(), href: (attrs.href || '').trim() });
    }
  }
  if (hreflangs.length > 0) {
    for (const h of hreflangs) {
      if (/_/.test(h.hreflang)) fails.push(`[${file.name}] Invalid hreflang underscore "${h.hreflang}" (use hyphen like en-US)`);
      if (!/^(x-default|[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2}|\-\d{3})?)$/.test(h.hreflang)) {
        fails.push(`[${file.name}] Malformed hreflang BCP-47 code "${h.hreflang}"`);
      }
      if (!h.href) fails.push(`[${file.name}] hreflang="${h.hreflang}" missing href URL`);
    }
    const nonDefault = hreflangs.filter((h) => h.hreflang !== 'x-default');
    if (nonDefault.length >= 2 && !hreflangs.some((h) => h.hreflang === 'x-default')) {
      warns.push(`[${file.name}] Multilingual hreflang list (${nonDefault.length} locales) missing hreflang="x-default" fallback`);
    }
    if (htmlLang) {
      const langPrefix = htmlLang.split('-')[0].toLowerCase();
      const hasSelf = nonDefault.some((h) => h.hreflang.toLowerCase() === htmlLang.toLowerCase() || h.hreflang.toLowerCase() === langPrefix);
      if (!hasSelf) warns.push(`[${file.name}] Page declares hreflang alternates without self-referencing "${htmlLang}"`);
    }
  }

  // 5. Extract JSON-LD for Local SEO checks
  const ldRe = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let jm;
  while ((jm = ldRe.exec(html))) {
    try {
      const parsed = JSON.parse(jm[1]);
      for (const item of Array.isArray(parsed) ? parsed : [parsed]) jsonLdAll.push(item);
    } catch {}
  }

  pageSummaries.push({ file: file.name, htmlLang: htmlLang || null, hreflangs: hreflangs.length, readability: read, hasFreshnessDate: hasTimeEl || hasVisibleUpdated || hasSchemaDate });
}

if (localMode) {
  const localItem = jsonLdAll.find((j) => /LocalBusiness|Restaurant|Store|MedicalClinic|LegalService|Organization/i.test(String(j['@type'] || '')));
  if (!localItem) {
    fails.push('--local specified but no LocalBusiness Schema.org JSON-LD found');
  } else {
    const missingNap = ['name', 'address', 'telephone'].filter((k) => !localItem[k]);
    if (missingNap.length) fails.push(`LocalBusiness JSON-LD missing NAP fields: ${missingNap.join(', ')}`);
  }
}

// 6. Redirect map validation
if (redirectsFile) {
  const rfPath = path.resolve(redirectsFile);
  if (!fs.existsSync(rfPath)) {
    fails.push(`Redirects file not found: ${redirectsFile}`);
  } else {
    const raw = fs.readFileSync(rfPath, 'utf8').trim();
    const pairs = [];
    if (rfPath.endsWith('.json')) {
      const parsed = JSON.parse(raw);
      for (const row of Array.isArray(parsed) ? parsed : Object.entries(parsed).map(([oldUrl, newUrl]) => ({ old: oldUrl, new: newUrl, status: 301 }))) {
        pairs.push({ old: String(row.old || row.from || '').trim(), new: String(row.new || row.to || '').trim(), status: Number(row.status || 301) });
      }
    } else {
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
        if (i === 0 && /^(old|from|source)$/i.test(cols[0])) continue;
        pairs.push({ old: cols[0] || '', new: cols[1] || '', status: Number(cols[2] || 301) });
      }
    }
    const sources = new Map();
    for (const p of pairs) {
      if (!p.old || !p.new) { fails.push(`Redirect entry missing source or destination: ${JSON.stringify(p)}`); continue; }
      if (p.old === p.new) fails.push(`Redirect self-loop: ${p.old} -> ${p.new}`);
      if (!p.old.startsWith('/') && !/^https?:\/\//.test(p.old)) warns.push(`Redirect source should start with /: ${p.old}`);
      if (![301, 302, 307, 308].includes(p.status)) warns.push(`Unusual redirect status ${p.status} on ${p.old}`);
      if (sources.has(p.old)) fails.push(`Duplicate redirect source path: ${p.old}`);
      sources.set(p.old, p.new);
    }
    for (const [src, dst] of sources.entries()) {
      if (sources.has(dst)) fails.push(`Multi-hop redirect chain (${src} -> ${dst} -> ${sources.get(dst)}); flatten to 1 hop`);
    }
    info.redirectsChecked = pairs.length;
  }
}

info.pages = pageSummaries;
const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
const label = loadedFromUrl ? target : path.basename(path.resolve(target));
console.log(`[strategy-content-audit] ${label} | score=${score} pages=${htmlFiles.length} fails=${fails.length} warns=${warns.length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ target, score, fails, warns, info }, null, 2));
if (strict && fails.length > 0) process.exit(1);
