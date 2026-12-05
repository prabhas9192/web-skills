#!/usr/bin/env node
// privacy-rights-audit.mjs — Audits consumer data rights implementation in app/site directories:
// account deletion flow, data portability export (JSON/CSV), grievance/DPO contact,
// cookie category/withdrawal disclosure, and client-only RBAC trap detection.
// Zero dependencies (Node 18+).
//
// Usage:
//   node privacy-rights-audit.mjs <./project-dir | ./file> [--json out.json] [--strict]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`privacy-rights-audit.mjs — Data subject rights (deletion, export, grievance, cookie list, RBAC) auditor

Usage:
  node privacy-rights-audit.mjs <./project-dir | ./file> [--json out.json] [--strict]`);
  process.exit(0);
}

const opt = (n, d = null) => { const i = args.indexOf('--' + n); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; };
const strict = args.includes('--strict');
const jsonPath = opt('json', null);
const target = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');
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

let allSrc = '';
const fails = [];
const warns = [];
let hasClientRoleCheck = false;
let hasServerRoleCheck = false;

for (const fp of files) {
  const rel = path.relative(resolved, fp) || path.basename(fp);
  const src = fs.readFileSync(fp, 'utf8');
  allSrc += '\n' + src;

  if (/(?:role\s*===?\s*['"]admin['"]|isAdmin\s*&&)/i.test(src)) {
    if (/(?:app\.|router\.|middleware|req\.user|session\.user|requireRole|authorize)/i.test(src)) hasServerRoleCheck = true;
    else hasClientRoleCheck = true;
  }
  if (/delete[-_\s]?account|erase|purge/i.test(src) && /method=["']?get["']?|app\.get\([^)]*delete/i.test(src)) {
    fails.push(`[${rel}] Account deletion uses HTTP GET instead of POST/DELETE with confirmation`);
  }
}

const holdsPersonalData = /(?:type=["']?password|createUser|prisma\.user|req\.user|session\.user|\/api\/(?:auth|signup|register|account|users)|document\.cookie\s*=|const\s+signup\b)/i.test(allSrc);
const hasDeleteFlow = /(?:delete\s+(?:my\s+)?account|account\s+deletion|erase\s+data|\/api\/.*delete|deleteAccount)/i.test(allSrc);
const hasExportFlow = /(?:export\s+(?:my\s+)?data|download\s+(?:my\s+)?data|data\s+portability|\/api\/.*export|exportUserData)/i.test(allSrc);
const hasCorrectionFlow = /(?:update\s+profile|edit\s+profile|rectify|correction|\/api\/.*profile)/i.test(allSrc);
const hasCookieBannerOrWriter = /(?:document\.cookie\s*=|cookie[-_\s]?(?:banner|consent|bar|modal|settings|preferences))/i.test(allSrc);
const hasCookieDisclosure = /(?:essential|strictly\s+necessary)/i.test(allSrc) && /(?:analytics|marketing|withdraw|cookie\s+settings|privacy\s+choices)/i.test(allSrc);
const hasGrievanceOrDpo = /(?:grievance|dpo@|data\s+protection\s+officer|privacy@|privacy_requests)/i.test(allSrc);

if (holdsPersonalData) {
  if (!hasDeleteFlow) fails.push('App handles user/account data without an account/data deletion flow ("Delete account")');
  if (!hasExportFlow) fails.push('App handles user/account data without a machine-readable data export flow (JSON/CSV portability)');
  if (!hasCorrectionFlow) warns.push('No clear user profile/data correction path detected');
  if (!hasGrievanceOrDpo) warns.push('No DPO / Grievance Officer / privacy contact disclosure found');
}
if (!hasCookieDisclosure && hasCookieBannerOrWriter) {
  fails.push('Cookie notice lacks itemized category disclosure (essential vs analytics/marketing) and withdrawal link');
}
if (hasClientRoleCheck && !hasServerRoleCheck) {
  fails.push('Client-side admin/role UI check detected without server-side authorization middleware in codebase');
}

const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
console.log(`[privacy-rights-audit] ${path.basename(resolved)} | score=${score} files=${files.length} fails=${fails.length} warns=${warns.length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ target, score, fails, warns, checks: { hasDeleteFlow, hasExportFlow, hasCorrectionFlow, hasCookieDisclosure, hasGrievanceOrDpo } }, null, 2));
if (strict && fails.length > 0) process.exit(1);
