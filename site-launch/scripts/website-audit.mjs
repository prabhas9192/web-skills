#!/usr/bin/env node
// website-audit.mjs — Unified 24-section orchestrator across the entire web skill suite.
// Auto-detects target shape (directory, HTML file, or live URL) and runs every applicable auditor
// in one command, producing a pillar scorecard and consolidated JSON report.
//
// Usage:
//   node website-audit.mjs <./project-dir | ./index.html | https://...>
//     [--profile auto|portfolio|marketing|saas|ecommerce] [--strict] [--json out.json]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skillsRoot = path.resolve(__dirname, '../..');

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`website-audit.mjs — Unified one-command website & app auditor

Usage:
  node website-audit.mjs <./project-dir | ./index.html | https://...> [options]

Options:
  --profile <kind>   auto (default) | portfolio | marketing | saas | ecommerce
  --strict           Propagate --strict to every applicable auditor and exit 1 on any failure
  --json <file>      Save combined pillar report as JSON`);
  process.exit(0);
}

const opt = (n, d = null) => { const i = args.indexOf('--' + n); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; };
const strict = args.includes('--strict');
const profile = opt('profile', 'auto');
const jsonOut = opt('json', null);
const target = args.find((a, i) => !a.startsWith('--') && !['--profile', '--json'].includes(args[i - 1]));

if (!target) {
  console.error('Error: Provide a project directory, HTML file, or URL.');
  process.exit(1);
}

const isUrl = /^https?:\/\//i.test(target);
const absTarget = isUrl ? target : path.resolve(target);
if (!isUrl && !fs.existsSync(absTarget)) {
  console.error(`Target not found: ${target}`);
  process.exit(1);
}

const isDir = !isUrl && fs.statSync(absTarget).isDirectory();
const isFile = !isUrl && fs.statSync(absTarget).isFile();

let htmlEntry = null;
let combinedText = '';
let hasPkgJson = false;
let emlFiles = [];

if (isUrl) {
  htmlEntry = absTarget;
} else if (isFile) {
  if (/\.html?$/i.test(absTarget)) htmlEntry = absTarget;
  combinedText = fs.readFileSync(absTarget, 'utf8');
} else if (isDir) {
  hasPkgJson = fs.existsSync(path.join(absTarget, 'package.json'));
  htmlEntry = ['index.html', 'public/index.html', 'dist/index.html', 'build/index.html', 'out/index.html']
    .map((f) => path.join(absTarget, f)).find((p) => fs.existsSync(p)) || null;
  const ignoreDirs = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage']);
  const walk = (d, depth = 0) => {
    if (depth > 4 || combinedText.length > 500000) return;
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      if (ignoreDirs.has(ent.name)) continue;
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p, depth + 1);
      else if (/\.eml$/i.test(ent.name)) emlFiles.push(p);
      else if (/\.(?:html?|js|mjs|ts|tsx|jsx)$/i.test(ent.name)) {
        try { combinedText += '\n' + fs.readFileSync(p, 'utf8').slice(0, 60000); } catch {}
      }
    }
  };
  walk(absTarget);
}

const checks = [];
const pushCheck = (pillar, relScript, scriptArgs) => {
  const fullScript = path.join(skillsRoot, relScript);
  if (fs.existsSync(fullScript)) checks.push({ pillar, script: fullScript, args: scriptArgs });
};

const strictFlag = strict ? ['--strict'] : [];

if (htmlEntry) {
  pushCheck('ui-visual-a11y', 'ui-verify/scripts/audit-run.mjs', [htmlEntry, '--widths', '375,1440', '--themes', 'dark,light', '--smoke', ...strictFlag]);
  pushCheck('interactions', 'ui-verify/scripts/interaction-audit.mjs', [htmlEntry, ...strictFlag]);
  pushCheck('site-readiness', 'site-launch/scripts/site-audit.mjs', [htmlEntry, '--profile', profile, ...strictFlag]);
}
pushCheck('strategy-content', 'site-launch/scripts/strategy-content-audit.mjs', [absTarget, ...strictFlag]);
if (isDir || isUrl) {
  pushCheck('infrastructure', 'site-launch/scripts/infra-audit.mjs', [absTarget, ...strictFlag]);
  pushCheck('operations', 'site-launch/scripts/ops-check.mjs', [absTarget, ...strictFlag]);
}
if (isDir && (hasPkgJson || /\.tsx|\.jsx|\.css/i.test(combinedText))) {
  pushCheck('codebase-tokens', 'ui-verify/scripts/codebase-audit.mjs', [absTarget, ...strictFlag]);
}
if (isDir || combinedText.length > 0) {
  pushCheck('security-code', 'site-launch/scripts/security-code-audit.mjs', [absTarget, ...strictFlag]);
  if (/type=["']?password|autocomplete=["'][^"']*(?:current-password|new-password|username)|sign-?in|sign-?up/i.test(combinedText) && htmlEntry) {
    pushCheck('auth-forms', 'auth-and-privacy/scripts/auth-audit.mjs', [htmlEntry, ...strictFlag]);
  }
  if (/checkout|stripe|razorpay|paymentIntents|cc-number/i.test(combinedText)) {
    pushCheck('commerce', 'commerce-analytics-ai/scripts/commerce-audit.mjs', [absTarget, ...strictFlag]);
  }
  if (/gtag|posthog|mixpanel|plausible|Sentry\.init|web-vitals|onLCP/i.test(combinedText)) {
    pushCheck('analytics', 'commerce-analytics-ai/scripts/analytics-audit.mjs', [absTarget, ...strictFlag]);
  }
  if (/deleteAccount|exportUserData|cookie|grievance|dpo@|role\s*===/i.test(combinedText)) {
    pushCheck('consumer-rights', 'auth-and-privacy/scripts/privacy-rights-audit.mjs', [absTarget, ...strictFlag]);
  }
  if (/getReader\(\)|EventSource|useChat|ai-generated|copilot|assistant/i.test(combinedText)) {
    pushCheck('ai-interface', 'commerce-analytics-ai/scripts/ai-ux-audit.mjs', [absTarget, ...strictFlag]);
  }
}
for (const eml of emlFiles.slice(0, 3)) {
  pushCheck(`email:${path.basename(eml)}`, 'web-qa-and-email/scripts/email-lint.mjs', [eml, '--marketing', ...strictFlag]);
}

const results = [];
let anyFailed = false;
console.log(`=== website-audit: ${target} (${checks.length} pillars matched) ===`);
for (const c of checks) {
  const res = spawnSync('node', [c.script, ...c.args], { encoding: 'utf8' });
  const lines = (res.stdout || res.stderr || '').trim().split('\n').filter(Boolean);
  const summary = lines[0] || `exit=${res.status}`;
  const passed = res.status === 0;
  if (!passed) anyFailed = true;
  results.push({ pillar: c.pillar, passed, exitCode: res.status, summary, details: lines.slice(1, 8) });
  console.log(`[${passed ? 'PASS' : 'FAIL'}] ${c.pillar.padEnd(18)} | ${summary}`);
  for (const d of lines.slice(1, 5)) console.log(`    ${d}`);
}

const passCount = results.filter((r) => r.passed).length;
console.log(`Summary: ${passCount}/${results.length} pillars passed.`);
if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify({ target, profile, passCount, total: results.length, results }, null, 2));
if (strict && anyFailed) process.exit(1);
