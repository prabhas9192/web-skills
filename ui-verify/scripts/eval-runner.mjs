#!/usr/bin/env node
// eval-runner.mjs — Multi-run (default k=3) benchmark & variance runner for UI skills, HTML/URLs, and React/Tailwind codebases.
//
// Usage:
//   node eval-runner.mjs --inventory
//   node eval-runner.mjs <target1> [target2 ...] [--runs 3] [--json <bench.json>] [--strict]

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skillsRoot = path.resolve(__dirname, '../..');
const auditRunPath = path.join(__dirname, 'audit-run.mjs');
const codebaseAuditPath = path.join(__dirname, 'codebase-audit.mjs');
const interactionAuditPath = path.join(__dirname, 'interaction-audit.mjs');

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`eval-runner.mjs — k-run UI benchmark & eval-suite verifier (default --runs 3)

Usage:
  node eval-runner.mjs --inventory
  node eval-runner.mjs <html-file | url | project-dir> [...] [--runs 3] [--json <out.json>] [--strict]`);
  process.exit(0);
}

const opt = (name, def = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};
const runsCount = Math.max(1, parseInt(opt('runs', '3'), 10) || 3);
const jsonOut = opt('json', null);
const strict = args.includes('--strict');

if (args.includes('--inventory')) {
  const uiSkills = [
    'web-builder', 'ui-verify', 'ui-color', 'site-launch',
    'auth-and-privacy', 'commerce-analytics-ai', 'web-qa-and-email',
  ];
  let cases = 0, graders = 0, errors = 0;
  for (const sk of uiSkills) {
    const evalDir = path.join(skillsRoot, sk, 'evals');
    if (!fs.existsSync(evalDir)) continue;
    for (const ent of fs.readdirSync(evalDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      cases++;
      const cDir = path.join(evalDir, ent.name);
      const hasCase = fs.existsSync(path.join(cDir, 'case.yaml'));
      const hasPrompt = fs.existsSync(path.join(cDir, 'prompt.md'));
      const gDir = path.join(cDir, 'graders');
      const gList = fs.existsSync(gDir) ? fs.readdirSync(gDir).filter((f) => f.endsWith('.md')) : [];
      graders += gList.length;
      if (!hasCase || !hasPrompt || gList.length === 0) {
        console.error(`INVALID EVAL: ${sk}/${ent.name} (case=${hasCase}, prompt=${hasPrompt}, graders=${gList.length})`);
        errors++;
      }
      const placeSh = path.join(cDir, 'place-files.sh');
      if (fs.existsSync(placeSh)) {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-scaf-'));
        try {
          execFileSync('bash', [placeSh, tmp], { cwd: cDir, stdio: 'pipe' });
        } catch (e) {
          console.error(`SCAFFOLD ERROR: ${sk}/${ent.name}: ${e.message}`);
          errors++;
        } finally {
          fs.rmSync(tmp, { recursive: true, force: true });
        }
      }
      console.log(`[eval] ${sk.padEnd(16)} / ${ent.name.padEnd(34)} graders=${gList.length}`);
    }
  }
  console.log(`Inventory complete: ${cases} eval cases, ${graders} graders, ${errors} errors.`);
  process.exit(errors > 0 ? 1 : 0);
}

const targets = args.filter((a, i) => !a.startsWith('--') && !['--runs', '--json'].includes(args[i - 1]));
const stats = (nums) => {
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
  return {
    mean: +mean.toFixed(2),
    stdDev: +Math.sqrt(variance).toFixed(2),
    min: Math.min(...nums),
    max: Math.max(...nums),
  };
};

const results = [];
let anyFailed = false;

for (const rawTarget of targets) {
  const isUrl = /^https?:\/\/|^file:\/\//i.test(rawTarget);
  const resolved = isUrl ? rawTarget : path.resolve(rawTarget);
  const isDir = !isUrl && fs.existsSync(resolved) && fs.statSync(resolved).isDirectory();
  const trialScores = [];
  let passes = 0;
  const trials = [];

  for (let r = 1; r <= runsCount; r++) {
    const tmpJson = path.join(os.tmpdir(), `eval-run-${process.pid}-${r}.json`);
    const tmpIxJson = path.join(os.tmpdir(), `eval-ix-${process.pid}-${r}.json`);
    let passed = true;
    try {
      if (isDir) {
        execFileSync('node', [codebaseAuditPath, resolved, '--json', tmpJson, '--strict'], { stdio: 'pipe' });
      } else {
        execFileSync('node', [auditRunPath, resolved, '--widths', '1440,375,320', '--themes', 'dark,light', '--smoke', '--json', tmpJson, '--strict'], { stdio: 'pipe' });
        execFileSync('node', [interactionAuditPath, resolved, '--json', tmpIxJson, '--strict'], { stdio: 'pipe' });
      }
    } catch {
      passed = false;
    }
    let score = 0;
    let interactionScore = null;
    if (fs.existsSync(tmpJson)) {
      const data = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
      if (isDir) {
        score = data.score ?? 0;
      } else {
        const sList = (data.runs || []).map((x) => x.report?.score ?? 0);
        score = sList.length ? +(sList.reduce((a, b) => a + b, 0) / sList.length).toFixed(2) : 0;
      }
      fs.rmSync(tmpJson, { force: true });
    }
    if (fs.existsSync(tmpIxJson)) {
      const ixData = JSON.parse(fs.readFileSync(tmpIxJson, 'utf8'));
      interactionScore = ixData.score ?? 0;
      score = +((score + interactionScore) / 2).toFixed(2);
      fs.rmSync(tmpIxJson, { force: true });
    }
    if (passed) passes++;
    trialScores.push(score);
    trials.push({ run: r, passed, score, ...(interactionScore !== null ? { interactionScore } : {}) });
  }

  const agg = stats(trialScores);
  if (passes < runsCount) anyFailed = true;
  results.push({
    target: rawTarget,
    kind: isDir ? 'codebase' : 'dom-multi-viewport',
    runs: runsCount,
    passes,
    passAtAll: passes === runsCount,
    scoreStats: agg,
    trials,
  });
  console.log(`[bench k=${runsCount}] ${path.basename(rawTarget)} (${isDir ? 'codebase' : 'dom'}) | pass=${passes}/${runsCount} | score=${agg.mean} ± ${agg.stdDev} (min=${agg.min}, max=${agg.max})`);
}

if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify({ runsPerTarget: runsCount, results }, null, 2));
if (strict && anyFailed) process.exit(1);
