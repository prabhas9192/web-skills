#!/usr/bin/env node
// infra-audit.mjs — Audits repository setup (.env boundaries, lint/format/TS strict, license hygiene,
// code-split JS chunks, sourcemap leaks) and live domain infrastructure (DNS A/AAAA/CAA, HTTP->HTTPS, www<->apex).
// Zero external dependencies (Node 18+).
//
// Usage:
//   node infra-audit.mjs <./project-dir | https://example.com> [--max-chunk-kb 250] [--json out.json] [--strict]

import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`infra-audit.mjs — Repo tooling, licenses, env safety, bundle splitting, DNS & TLS redirect auditor

Usage:
  node infra-audit.mjs <./project-dir | https://example.com> [options]

Options:
  --max-chunk-kb <n>   Warn/fail threshold for single raw JS chunk in dist/build (default 250)
  --json <file>        Write JSON report
  --strict             Exit 1 if any failure occurs`);
  process.exit(0);
}

const opt = (n, d = null) => {
  const i = args.indexOf('--' + n);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const strict = args.includes('--strict');
const maxChunkKB = parseInt(opt('max-chunk-kb', '250'), 10) || 250;
const jsonPath = opt('json', null);
const target = args.find((a, i) => !a.startsWith('--') && !['--max-chunk-kb', '--json'].includes(args[i - 1]));

if (!target) {
  console.error('Error: Provide a project directory or URL.');
  process.exit(1);
}

const fails = [];
const warns = [];
const info = {};

if (/^https?:\/\//i.test(target) || /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(target)) {
  const url = /^https?:\/\//i.test(target) ? new URL(target) : new URL('https://' + target);
  const host = url.hostname;
  const bareHost = host.replace(/^www\./i, '');
  const wwwHost = 'www.' + bareHost;

  // 1. DNS A / AAAA / CAA
  const [aRecs, aaaaRecs, caaRecs] = await Promise.all([
    dns.resolve4(host).catch(() => []),
    dns.resolve6(host).catch(() => []),
    dns.resolveCaa(bareHost).catch(() => []),
  ]);
  info.dns = { host, a: aRecs.length, aaaa: aaaaRecs.length, caa: caaRecs.length };
  if (aRecs.length === 0 && aaaaRecs.length === 0) fails.push(`DNS has no A or AAAA records for ${host}`);
  if (aaaaRecs.length === 0) warns.push(`No IPv6 AAAA record found for ${host}`);
  if (caaRecs.length === 0) warns.push(`No DNS CAA record restricting TLS certificate issuers on ${bareHost}`);

  // 2. HTTP -> HTTPS redirect
  const httpRes = await fetch(`http://${host}/`, { redirect: 'manual', signal: AbortSignal.timeout(8000) }).catch((e) => ({ status: 0, headers: new Headers(), error: e.message }));
  const httpLoc = httpRes.headers?.get?.('location') || '';
  info.httpRedirect = { status: httpRes.status, location: httpLoc };
  if (![301, 302, 307, 308].includes(httpRes.status) || !httpLoc.startsWith('https://')) {
    fails.push(`http://${host}/ does not redirect cleanly to https:// (status=${httpRes.status}, location=${httpLoc || 'none'})`);
  }

  // 3. www <-> apex canonical redirect check (flag dual-live duplicate serving)
  const [apexRes, wwwRes] = await Promise.all([
    fetch(`https://${bareHost}/`, { redirect: 'manual', signal: AbortSignal.timeout(8000) }).catch(() => null),
    fetch(`https://${wwwHost}/`, { redirect: 'manual', signal: AbortSignal.timeout(8000) }).catch(() => null),
  ]);
  if (apexRes && wwwRes) {
    const apex200 = apexRes.status >= 200 && apexRes.status < 300;
    const www200 = wwwRes.status >= 200 && wwwRes.status < 300;
    info.canonicalHost = { apexStatus: apexRes.status, wwwStatus: wwwRes.status };
    if (apex200 && www200) {
      fails.push(`Both https://${bareHost}/ and https://${wwwHost}/ return 200 OK instead of canonical 301/308 redirect`);
    }
  }

  // 4. Caching & Compression on primary HTTPS endpoint
  const httpsRes = await fetch(url.href, { headers: { 'Accept-Encoding': 'br, gzip' }, signal: AbortSignal.timeout(8000) }).catch((e) => ({ ok: false, status: 0, headers: new Headers(), error: e.message }));
  if (!httpsRes.ok) fails.push(`HTTPS probe failed for ${url.href}: HTTP ${httpsRes.status}`);
  else {
    const ce = httpsRes.headers.get('content-encoding') || '';
    const cc = httpsRes.headers.get('cache-control') || '';
    info.headers = { contentEncoding: ce || null, cacheControl: cc || null };
    if (!/br|gzip/i.test(ce)) warns.push(`Primary HTML served without br/gzip Content-Encoding (${ce || 'none'})`);
    if (!cc) warns.push('Primary HTML missing Cache-Control header');
  }
} else {
  const root = path.resolve(target);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    console.error(`Directory not found: ${target}`);
    process.exit(1);
  }
  const has = (...rel) => rel.some((p) => fs.existsSync(path.join(root, p)));

  // 1. Environments & .env boundary
  const gitignorePath = path.join(root, '.gitignore');
  const gitignore = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
  const ignoresEnv = /(?:^|\n)\s*\.env(?:\.\*|\s|$)/m.test(gitignore);
  const realEnvFiles = ['.env', '.env.local', '.env.production'].filter((f) => fs.existsSync(path.join(root, f)));
  const hasEnvExample = fs.existsSync(path.join(root, '.env.example'));
  info.env = { hasGitignore: Boolean(gitignore), ignoresEnv, realEnvFiles, hasEnvExample };

  if (realEnvFiles.length && !ignoresEnv) {
    fails.push(`.env file(s) present (${realEnvFiles.join(', ')}) but .gitignore does not exclude .env`);
  } else if (!ignoresEnv && (fs.existsSync(path.join(root, 'package.json')) || has('.git'))) {
    warns.push('.gitignore should ignore .env / .env.local so secrets cannot be committed accidentally');
  }
  if ((realEnvFiles.length || has('package.json')) && !hasEnvExample) {
    fails.push('Missing .env.example template documenting required environment variables');
  }
  if (fs.existsSync(path.join(root, '.env')) && hasEnvExample) {
    const envKeys = fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=/)?.[1]).filter(Boolean);
    const exText = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
    const missingDoc = envKeys.filter((k) => !new RegExp(`^${k}=`, 'm').test(exText));
    if (missingDoc.length) warns.push(`.env keys undocumented in .env.example: ${missingDoc.join(', ')}`);
  }

  // 2. Lint, format, TypeScript strict, package scripts
  const pkgPath = path.join(root, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : null;
  if (pkg) {
    const scripts = pkg.scripts || {};
    const hasLinter = has('eslint.config.js', 'eslint.config.mjs', 'eslint.config.ts', '.eslintrc.json', '.eslintrc.js', '.eslintrc.cjs', 'biome.json', 'biome.jsonc') || Boolean(pkg.eslintConfig);
    const hasFormatter = has('.prettierrc', '.prettierrc.json', '.prettierrc.js', 'prettier.config.js', 'prettier.config.mjs', 'biome.json', 'biome.jsonc') || Boolean(pkg.prettier);
    const hasTsFiles = (() => {
      const srcDir = fs.existsSync(path.join(root, 'src')) ? path.join(root, 'src') : root;
      const walk = (d, depth = 0) => {
        if (depth > 3) return false;
        for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
          if (['node_modules', '.git', 'dist', 'build', '.next'].includes(ent.name)) continue;
          if (ent.isFile() && /\.(ts|tsx)$/.test(ent.name)) return true;
          if (ent.isDirectory() && walk(path.join(d, ent.name), depth + 1)) return true;
        }
        return false;
      };
      return walk(srcDir);
    })();
    info.tooling = { hasLinter, hasFormatter, hasTsFiles, scripts: Object.keys(scripts) };

    if (!hasLinter) fails.push('No linter configuration found (ESLint eslint.config.* or Biome biome.json)');
    if (!hasFormatter) warns.push('No formatter configuration found (.prettierrc* or biome.json)');
    for (const s of ['lint', 'build', 'test']) {
      if (!scripts[s]) fails.push(`package.json missing "${s}" script`);
    }
    const tsconfigPath = path.join(root, 'tsconfig.json');
    if (hasTsFiles || fs.existsSync(tsconfigPath)) {
      if (!fs.existsSync(tsconfigPath)) {
        fails.push('TypeScript files found without tsconfig.json');
      } else {
        try {
          const tsRaw = fs.readFileSync(tsconfigPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
          const ts = JSON.parse(tsRaw);
          if (ts.compilerOptions?.strict !== true) fails.push('tsconfig.json does not enable compilerOptions.strict: true');
        } catch {
          warns.push('Could not parse tsconfig.json to verify strict mode');
        }
      }
      if (!scripts.typecheck) warns.push('package.json missing "typecheck" script (e.g. tsc --noEmit)');
    }

    // 3. Dependency license audit (copyleft surprise / missing license)
    const riskyRe = /^(GPL|AGPL|SSPL|EUPL|CPOL|WTFPL)/i;
    const copyleftFound = [];
    const nmDir = path.join(root, 'node_modules');
    if (fs.existsSync(nmDir)) {
      for (const dep of Object.keys({ ...(pkg.dependencies || {}) })) {
        const depPkgPath = path.join(nmDir, dep, 'package.json');
        if (fs.existsSync(depPkgPath)) {
          try {
            const dp = JSON.parse(fs.readFileSync(depPkgPath, 'utf8'));
            const lic = String(dp.license || '');
            if (!lic) warns.push(`Runtime dependency "${dep}" declares no license field`);
            else if (riskyRe.test(lic)) copyleftFound.push(`${dep} (${lic})`);
          } catch {}
        }
      }
    }
    const lockPath = path.join(root, 'package-lock.json');
    if (fs.existsSync(lockPath)) {
      try {
        const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
        for (const [k, meta] of Object.entries(lock.packages || {})) {
          if (!k || k.includes('node_modules/@types/')) continue;
          if (!meta.dev && meta.license && riskyRe.test(String(meta.license))) {
            const pkgName = k.replace(/^.*node_modules\//, '');
            if (!copyleftFound.some((x) => x.startsWith(pkgName + ' '))) copyleftFound.push(`${pkgName} (${meta.license})`);
          }
        }
      } catch {}
    }
    if (copyleftFound.length) {
      fails.push(`Strong-copyleft runtime license detected (${copyleftFound.slice(0, 5).join(', ')}) — review legal compatibility before shipping`);
    }
    if (!pkg.license) warns.push('Root package.json has no "license" field (set UNLICENSED/PROPRIETARY or OSS SPDX ID)');
  }

  // 4. Built bundle analysis (code splitting & exposed public sourcemaps)
  const outDir = ['dist', 'build', 'out', '.next/static/chunks', '.output/public'].map((d) => path.join(root, d)).find((p) => fs.existsSync(p));
  if (outDir) {
    const jsFiles = [];
    const mapFiles = [];
    const walkOut = (d) => {
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, ent.name);
        if (ent.isDirectory()) walkOut(p);
        else if (/\.m?js$/i.test(ent.name)) jsFiles.push({ name: path.relative(root, p), kb: Math.round(fs.statSync(p).size / 1024) });
        else if (/\.js\.map$/i.test(ent.name)) mapFiles.push(path.relative(root, p));
      }
    };
    walkOut(outDir);
    const bigChunks = jsFiles.filter((f) => f.kb > maxChunkKB);
    info.bundle = { outDir: path.relative(root, outDir), jsChunks: jsFiles.length, largestKB: Math.max(0, ...jsFiles.map((f) => f.kb)), sourceMapsExposed: mapFiles.length };
    if (mapFiles.length) fails.push(`${mapFiles.length} public .js.map sourcemap file(s) in build output (${mapFiles[0]}) — strip public maps or upload privately to error tracker`);
    if (bigChunks.length && jsFiles.length === 1) {
      fails.push(`Single monolithic JS bundle (${bigChunks[0].name}: ${bigChunks[0].kb} KB > ${maxChunkKB} KB) — enable route/vendor code splitting`);
    } else if (bigChunks.length) {
      warns.push(`${bigChunks.length} oversized JS chunk(s) > ${maxChunkKB} KB: ${bigChunks.map((b) => `${b.name} (${b.kb}KB)`).slice(0, 3).join(', ')}`);
    }
  }
}

const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
console.log(`[infra-audit] ${target} | score=${score} fails=${fails.length} warns=${warns.length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ target, score, fails, warns, info }, null, 2));
if (strict && fails.length > 0) process.exit(1);
