#!/usr/bin/env node
// analytics-audit.mjs — Audits consent-gated analytics, PII leaks in tracking/error calls,
// tracking-plan.json conformance, and calculates minimum A/B sample sizes (--ab-calc).
// Zero external dependencies (Node 18+).
//
// Usage:
//   node analytics-audit.mjs <./project-dir | ./file> [--plan tracking-plan.json] [--json out.json] [--strict]
//   node analytics-audit.mjs --ab-calc --baseline 0.03 --mde 0.20 --daily 400

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`analytics-audit.mjs — Analytics PII, consent, tracking-plan & A/B power auditor

Usage:
  node analytics-audit.mjs <./project-dir | ./file> [--plan tracking-plan.json] [--json out.json] [--strict]
  node analytics-audit.mjs --ab-calc --baseline <0.03> --mde <0.20> [--daily <400>]`);
  process.exit(0);
}

const opt = (n, d = null) => {
  const i = args.indexOf('--' + n);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

// A/B Sample Size Calculator Mode
if (args.includes('--ab-calc')) {
  const p1 = parseFloat(opt('baseline', '0.03'));
  const relMde = parseFloat(opt('mde', '0.20'));
  const daily = parseFloat(opt('daily', '500'));
  const p2 = p1 * (1 + relMde);
  const pbar = (p1 + p2) / 2;
  const zAlpha = 1.96; // 95% two-sided
  const zBeta = 0.8416; // 80% power
  const nPerVariant = Math.ceil(
    (zAlpha * Math.sqrt(2 * pbar * (1 - pbar)) + zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 /
    (p2 - p1) ** 2
  );
  const totalSample = nPerVariant * 2;
  const days = Math.ceil(totalSample / Math.max(1, daily));
  console.log(
    `[analytics-audit:ab-calc] baseline=${(p1 * 100).toFixed(2)}% target=${(p2 * 100).toFixed(2)}% (+${Math.round(relMde * 100)}% rel) ` +
    `perVariant=${nPerVariant} totalSample=${totalSample} estDays@${daily}/day=${days}d`
  );
  if (days > 42) console.log('  ! Runtime > 6 weeks — traffic too low for this MDE; improve UX/copy directly instead of A/B testing.');
  process.exit(0);
}

const strict = args.includes('--strict');
const requireRum = args.includes('--require-rum');
const planArg = opt('plan', null);
const jsonPath = opt('json', null);
const target = args.find((a, i) => !a.startsWith('--') && !['--plan', '--json', '--baseline', '--mde', '--daily'].includes(args[i - 1]));

if (!target || !fs.existsSync(path.resolve(target))) {
  console.error(`Target not found: ${target || '(missing)'}`);
  process.exit(1);
}

const resolved = path.resolve(target);
const files = [];
const ignoreDirs = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage']);
if (fs.statSync(resolved).isFile()) files.push(resolved);
else {
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      if (ignoreDirs.has(ent.name)) continue;
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (/\.(?:html?|js|mjs|cjs|ts|tsx|jsx)$/i.test(ent.name)) files.push(p);
    }
  };
  walk(resolved);
}

let planEvents = null;
const autoPlan = planArg
  ? path.resolve(planArg)
  : ['tracking-plan.json', 'analytics/tracking-plan.json', 'docs/tracking-plan.json'].map((p) => path.join(resolved, p)).find((p) => fs.existsSync(p));
if (autoPlan && fs.existsSync(autoPlan)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(autoPlan, 'utf8'));
    planEvents = new Set(Object.keys(parsed.events || {}));
  } catch {}
}

const fails = [];
const warns = [];
const emittedEvents = new Set();
let hasAnyTracker = false;
let hasErrorTracker = false;
let hasRumWebVitals = false;
let cookielessProvider = null;

const unconsentedTrackerRe = /<script\b[^>]*src=["']https?:\/\/(?:www\.googletagmanager\.com|www\.google-analytics\.com|connect\.facebook\.net|static\.hotjar\.com|www\.clarity\.ms|cdn\.segment\.com|cdn\.mxpnl\.com)/i;
const trackCallRe = /\b(?:analytics\.track|posthog\.capture|mixpanel\.track|plausible)\(\s*(['"`])([a-zA-Z0-9_.:-]+)\1([^)]*)\)/g;
const gtagCallRe = /\bgtag\(\s*(['"`])event\1\s*,\s*(['"`])([a-zA-Z0-9_.:-]+)\2([^)]*)\)/g;
const piiKeyRe = /\b(?:email|user_?email|phone|mobile|full_?name|first_?name|last_?name|address|street|ssn|password|token)\b/i;

for (const fp of files) {
  const rel = path.relative(resolved, fp) || path.basename(fp);
  const src = fs.readFileSync(fp, 'utf8');

  if (unconsentedTrackerRe.test(src)) {
    hasAnyTracker = true;
    fails.push(`[${rel}] Third-party cookie/analytics <script src> loaded statically on initial HTML (gate script injection behind explicit consent)`);
  }

  for (const re of [trackCallRe, gtagCallRe]) {
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(src))) {
      hasAnyTracker = true;
      const evName = re === gtagCallRe ? m[3] : m[2];
      const payload = re === gtagCallRe ? (m[4] || '') : (m[3] || '');
      emittedEvents.add(evName);
      if (piiKeyRe.test(payload)) {
        fails.push(`[${rel}] Analytics event "${evName}" references potential PII property (${payload.match(piiKeyRe)[0]})`);
      }
      if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(evName)) {
        warns.push(`[${rel}] Event "${evName}" breaks consistent snake_case naming`);
      }
      if (planEvents && !planEvents.has(evName)) {
        fails.push(`[${rel}] Undocumented event "${evName}" not in tracking-plan.json`);
      }
    }
  }

  if (/web-vitals|onLCP\(|onINP\(|onCLS\(|getLCP\(|PerformanceObserver/i.test(src)) {
    hasRumWebVitals = true;
  }
  const clMatch = src.match(/\b(plausible|umami|usefathom)\b/i);
  if (clMatch) cookielessProvider = clMatch[1].toLowerCase();

  if (/Sentry\.init|@sentry\/|window\.addEventListener\(\s*['"]error['"]/i.test(src)) {
    hasErrorTracker = true;
    if (/Sentry\.init/.test(src) && /sendDefaultPii\s*:\s*true/.test(src)) {
      fails.push(`[${rel}] Sentry.init enables sendDefaultPii: true (captures IP/user headers unexpectedly)`);
    }
  }
}

if (hasAnyTracker && !planEvents) {
  warns.push('Analytics events found without a tracking-plan.json schema in repo');
}
if (!hasErrorTracker && files.length > 1) {
  warns.push('No client error monitoring setup detected (Sentry / global error handler)');
}
if (requireRum && !hasRumWebVitals) {
  fails.push('--require-rum specified but no web-vitals (onLCP/onINP/onCLS) or PerformanceObserver field instrumentation found');
}

const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
console.log(`[analytics-audit] ${path.basename(resolved)} | score=${score} events=${emittedEvents.size} rum=${hasRumWebVitals} fails=${fails.length} warns=${warns.length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ target, score, hasRumWebVitals, cookielessProvider, events: [...emittedEvents], fails, warns }, null, 2));
if (strict && fails.length > 0) process.exit(1);
