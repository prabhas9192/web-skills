#!/usr/bin/env node
// smoke-load.mjs — small concurrent smoke/load check. No dependencies (Node 18+).
// Only use against sites you own or are authorized to test.
//
//   node smoke-load.mjs <https://host/path> [--concurrency 10] [--requests 200] [--timeout 10000] [--json out.json]

import fs from 'node:fs';
const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`smoke-load.mjs — concurrent smoke/load check (authorized targets only)

Usage:
  node smoke-load.mjs <url> [options]

Options:
  --concurrency <n>  Parallel workers (default 10, max 100)
  --requests <n>     Total requests (default 200, max 5000)
  --timeout <ms>     Per-request timeout (default 10000)
  --p95-budget <ms>  Fail if p95 latency exceeds this (default 1000)
  --json <file>      Write the report as JSON`);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = args[0];
// Hard caps keep this a smoke test, not a stress tool.
const concurrency = Math.min(100, parseInt(opt('concurrency', '10'), 10));
const total = Math.min(5000, parseInt(opt('requests', '200'), 10));
const timeout = parseInt(opt('timeout', '10000'), 10);
const p95Budget = parseInt(opt('p95-budget', '1000'), 10);

const times = []; const statuses = {}; let errors = 0, next = 0;
const started = Date.now();
async function worker() {
  while (next < total) {
    next++;
    const t0 = performance.now();
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { 'User-Agent': 'smoke-load/1.0' } });
      await res.arrayBuffer();
      statuses[res.status] = (statuses[res.status] || 0) + 1;
      if (res.status >= 500) errors++;
    } catch { errors++; statuses.error = (statuses.error || 0) + 1; }
    times.push(performance.now() - t0);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
const secs = (Date.now() - started) / 1000;
times.sort((a, b) => a - b);
const pct = (p) => Math.round(times[Math.min(times.length - 1, Math.floor((p / 100) * times.length))] || 0);
const report = { url, concurrency, requests: times.length, seconds: +secs.toFixed(1), rps: +(times.length / secs).toFixed(1),
  p50: pct(50), p95: pct(95), p99: pct(99), max: Math.round(times[times.length - 1] || 0), errorRate: +(errors / times.length).toFixed(4), statuses };
const fail = report.errorRate > 0.01 || report.p95 > p95Budget;
console.log(`[smoke-load] ${url} | ${report.requests} req @ c=${concurrency} in ${report.seconds}s (${report.rps} rps)`);
console.log(`  latency ms  p50=${report.p50}  p95=${report.p95}  p99=${report.p99}  max=${report.max}`);
console.log(`  status      ${Object.entries(statuses).map(([k, v]) => `${k}:${v}`).join('  ')}  errorRate=${(report.errorRate * 100).toFixed(2)}%`);
console.log(fail ? `  ✗ FAIL (error rate > 1% or p95 > ${p95Budget}ms)` : '  ✓ within budget');
const j = opt('json'); if (j) fs.writeFileSync(j, JSON.stringify(report, null, 2));
process.exit(fail ? 1 : 0);
