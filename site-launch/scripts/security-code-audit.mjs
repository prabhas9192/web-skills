#!/usr/bin/env node
// security-code-audit.mjs — Static security auditor for XSS/SQLi sinks, CSRF, insecure session cookies,
// weak password hashes, hardcoded secrets, unsafe CORS credentials, and insecure file uploads.
// Zero external dependencies (Node 18+).
//
// Usage:
//   node security-code-audit.mjs <./project-dir | ./file> [--json out.json] [--strict]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`security-code-audit.mjs — Server/auth/upload static security auditor

Usage:
  node security-code-audit.mjs <./project-dir | ./file> [--json out.json] [--strict]`);
  process.exit(0);
}

const opt = (n, d = null) => {
  const i = args.indexOf('--' + n);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const strict = args.includes('--strict');
const jsonPath = opt('json', null);
const target = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');

if (!target || !fs.existsSync(path.resolve(target))) {
  console.error(`Target not found: ${target || '(missing)'}`);
  process.exit(1);
}

const resolved = path.resolve(target);
const files = [];
const ignoreDirs = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.turbo']);
if (fs.statSync(resolved).isFile()) {
  files.push(resolved);
} else {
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

const fails = [];
const warns = [];

for (const fp of files) {
  const rel = path.relative(resolved, fp) || path.basename(fp);
  const src = fs.readFileSync(fp, 'utf8');
  const lines = src.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const ln = `${rel}:${idx + 1}`;
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;

    // 1. DOM / HTML XSS & eval sinks
    if (/\bdangerouslySetInnerHTML\b/.test(line) && !/DOMPurify|sanitize/i.test(line)) {
      fails.push(`[${ln}] Unsanitized dangerouslySetInnerHTML sink (sanitize with DOMPurify allowlist)`);
    }
    if (/\b(?:innerHTML|outerHTML)\s*[+]?=/.test(line) && !/DOMPurify|sanitize/i.test(line) && !/=\s*['"][^${<]*['"]/.test(line)) {
      fails.push(`[${ln}] Direct DOM innerHTML assignment with dynamic content (use textContent or sanitize)`);
    }
    if (/\bdocument\.write\s*\(|\beval\s*\(|\bnew\s+Function\s*\(/.test(line)) {
      fails.push(`[${ln}] Unsafe code/DOM evaluation sink (document.write / eval / new Function)`);
    }

    // 2. Raw string-interpolated SQL
    if (/(?:`[^`]*(?:SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b[^`]*\$\{[^}]+\}|['"][^'"]*(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[^'"]*['"]\s*\+\s*[a-zA-Z_$])/i.test(line)) {
      fails.push(`[${ln}] SQL string interpolation/concatenation detected (use parameterized query placeholders)`);
    }

    // 3. Weak password hash algorithms
    if (/createHash\(\s*['"](?:md5|sha1|sha256)['"]\s*\)/i.test(line) && /pass|pwd|auth/i.test(src.slice(Math.max(0, src.indexOf(line) - 180), src.indexOf(line) + line.length + 180))) {
      fails.push(`[${ln}] Weak non-KDF hash (md5/sha1/sha256) used near password handling — use Argon2id/scrypt/bcrypt`);
    }

    // 4. Hardcoded fallback secret in signing / session / auth
    if (/(?:JWT_SECRET|SESSION_SECRET|COOKIE_SECRET|AUTH_SECRET)\s*(?:\|\||\?\?)\s*['"][^'"]+['"]/.test(line)) {
      fails.push(`[${ln}] Hardcoded fallback secret literal (fail closed if env secret is missing)`);
    }

    // 5. Unsafe cookie flags
    if (/\bhttpOnly\s*:\s*false\b/.test(line)) {
      fails.push(`[${ln}] Session/auth cookie sets httpOnly: false (exposes cookie to XSS)`);
    }
    if (/\bsecure\s*:\s*false\b/.test(line) && !/NODE_ENV|dev|localhost/i.test(line)) {
      warns.push(`[${ln}] Cookie sets secure: false unconditionally (enable secure: process.env.NODE_ENV === 'production')`);
    }

    // 6. CORS wildcard + credentials
    if (/origin\s*:\s*(?:['"]\*['"]|true)/.test(line) && /credentials\s*:\s*true/.test(src.slice(Math.max(0, src.indexOf(line) - 200), src.indexOf(line) + 250))) {
      fails.push(`[${ln}] CORS allows wildcard/reflected origin alongside credentials: true`);
    }
  });

  // 7. File upload & form checks across full file
  if (/<input\b[^>]*type=["']?file["']?/i.test(src)) {
    const fileInputs = src.match(/<input\b[^>]*type=["']?file["']?[^>]*>/gi) || [];
    for (const inp of fileInputs) {
      if (!/\baccept=/i.test(inp)) fails.push(`[${rel}] <input type="file"> missing accept attribute allowlist`);
    }
  }
  if (/multer|formidable|busboy|multipart/i.test(src)) {
    if (!/fileSize|maxFileSize|limits\s*:/i.test(src)) {
      fails.push(`[${rel}] Server multipart upload config lacks explicit fileSize limit`);
    }
    if (/originalname/i.test(src) && !/randomUUID|uuid|crypto\.randomBytes/i.test(src)) {
      fails.push(`[${rel}] Server upload appears to trust user originalname instead of random UUID key`);
    }
    if (/public\/uploads|static\/uploads/i.test(src)) {
      fails.push(`[${rel}] Uploads saved directly under public webroot — store outside webroot/private bucket`);
    }
  }

  // 8. State-changing POST form / server route CSRF & rate-limit hints
  if (/<form\b[^>]*method=["']?post["']?/i.test(src)) {
    const hasCsrfFieldOrHeader = /csrf|_token|x-csrf-token|turnstile|honeypot/i.test(src);
    if (!hasCsrfFieldOrHeader) {
      warns.push(`[${rel}] POST <form> has no visible CSRF token or bot-protection/honeypot field`);
    }
  }
  if (/app\.post\(\s*['"]\/(?:api\/)?(?:login|signin|register|signup|reset-password|forgot-password)/i.test(src) && !/rateLimit|limiter|throttle|retryAfter/i.test(src)) {
    warns.push(`[${rel}] Auth POST route without visible rate-limit / throttling middleware`);
  }
}

const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
console.log(`[security-code-audit] ${path.basename(resolved)} | score=${score} files=${files.length} fails=${fails.length} warns=${warns.length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ target, score, fails, warns, filesScanned: files.length }, null, 2));
if (strict && fails.length > 0) process.exit(1);
