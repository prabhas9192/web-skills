#!/usr/bin/env node
// codebase-audit.mjs — Zero-dependency static auditor & design-system discovery for real UI codebases
// (React, Next.js, Vite, Remix, Astro, Vue, Svelte + Tailwind CSS v3/v4 + shadcn/ui).
//
// Usage:
//   node codebase-audit.mjs <project-dir> [--json <report.json>] [--strict]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`codebase-audit.mjs — Discover existing tokens/components & flag token-bypass violations

Usage:
  node codebase-audit.mjs <project-dir> [--json <report.json>] [--strict]`);
  process.exit(0);
}

const opt = (name, def = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};
const strict = args.includes('--strict');
const jsonOut = opt('json', null);
const rootDir = path.resolve(args.find((a) => !a.startsWith('--') && a !== jsonOut) || '.');

if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
  console.error(`Error: Directory not found: ${rootDir}`);
  process.exit(1);
}

const IGNORE_DIRS = new Set(['node_modules', '.next', 'dist', 'build', '.git', '.turbo', '.vercel', 'coverage', 'out', 'shots', 'ui-refine']);
const CODE_EXTS = new Set(['.tsx', '.jsx', '.vue', '.svelte', '.ts', '.js', '.css']);
const MAX_EXAMPLES = 20;

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(ent.name) || ent.name.startsWith('.')) {
      if (ent.name !== '.storybook') continue;
    }
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, acc);
    else if (CODE_EXTS.has(path.extname(ent.name))) acc.push(full);
  }
  return acc;
}

// 1. Stack & package.json discovery
let pkg = {};
const pkgPath = path.join(rootDir, 'package.json');
if (fs.existsSync(pkgPath)) {
  try { pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')); } catch {}
}
const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
const hasDep = (k) => Boolean(deps[k]);
const framework = hasDep('next') ? 'nextjs'
  : hasDep('@remix-run/react') || hasDep('react-router') ? 'react-router/remix'
  : hasDep('astro') ? 'astro'
  : hasDep('@sveltejs/kit') || hasDep('svelte') ? 'svelte'
  : hasDep('nuxt') || hasDep('vue') ? 'vue'
  : hasDep('react') ? 'react' : 'unknown';

const devScript = pkg.scripts?.dev || pkg.scripts?.start || null;
const portMatch = devScript && devScript.match(/(?:-p|--port)\s+(\d{4,5})/);
const defaultPort = portMatch ? Number(portMatch[1]) : (framework === 'nextjs' ? 3000 : framework === 'astro' ? 4321 : 5173);

const shadcnPath = path.join(rootDir, 'components.json');
const hasShadcn = fs.existsSync(shadcnPath);
const tailwindConfigs = ['tailwind.config.ts', 'tailwind.config.js', 'tailwind.config.mjs', 'tailwind.config.cjs']
  .filter((f) => fs.existsSync(path.join(rootDir, f)));

const files = walk(rootDir);
const rel = (f) => path.relative(rootDir, f);

// 2. Discover CSS role tokens & reusable UI primitives
const roleTokens = new Set();
let hasTailwindV4Theme = false;
const tokenFileSet = new Set();
const uiPrimitives = [];
const storyFiles = [];

for (const f of files) {
  const r = rel(f);
  if (/\.stories\.(?:tsx|jsx|ts|js|mdx)$/i.test(r)) {
    storyFiles.push(r);
    continue;
  }
  if (/(?:^|\/)components\/ui\/[^/]+\.(?:tsx|jsx|vue|svelte)$/.test(r)) {
    uiPrimitives.push(path.basename(f, path.extname(f)));
  }
  if (f.endsWith('.css')) {
    const txt = fs.readFileSync(f, 'utf8');
    if (/@theme\b/.test(txt)) hasTailwindV4Theme = true;
    const defs = [...txt.matchAll(/(--(?:background|foreground|card|popover|primary|secondary|muted|accent|destructive|border|input|ring|bg|surface|text|scroll-thumb)[a-z0-9-]*)\s*:/g)];
    if (defs.length) {
      tokenFileSet.add(f);
      for (const m of defs) roleTokens.add(m[1]);
    }
  }
  if (/tokens\.(?:ts|js|json|css)$|theme\.(?:ts|js|css)$/.test(r)) tokenFileSet.add(f);
}

const hasRoleSystem = roleTokens.size >= 3 || hasShadcn || tailwindConfigs.length > 0 || hasTailwindV4Theme;

// 3. Scan component/style files for token-bypass & anti-pattern violations
const violations = {
  arbitraryTailwindValues: [],
  rawColorLiterals: [],
  rawPaletteClasses: [],
  inlineStyleOverrides: [],
  transitionAll: [],
  cursorNone: [],
  hiddenScrollbars: [],
  secretsInStorage: [],
  thirdPartyPreConsentAssets: [],
};
const pushV = (bucket, item) => { if (bucket.length < MAX_EXAMPLES) bucket.push(item); };
const counts = Object.fromEntries(Object.keys(violations).map((k) => [k, 0]));
const bumpV = (k, item) => { counts[k]++; pushV(violations[k], item); };

// Arbitrary spacing/sizing/radius/font-size classes (p-[13px], gap-[18px], text-[15px], rounded-[9px], w-[347px])
const arbSpacingTypeRe = /\b(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|text|rounded|leading|tracking|top|right|bottom|left|inset)-\[([^\]]+)\]/g;
const allowedArbExpr = /^(?:var\(|calc\(|clamp\(|min\(|max\(|0|100%|auto|inherit)/i;

// Arbitrary hex/rgb Tailwind color classes: bg-[#6366f1], text-[rgb(...)], border-[#eee]
const arbColorClassRe = /\b(?:bg|text|border|ring|fill|stroke|from|via|to)-\[(#[0-9a-fA-F]{3,8}|rgba?\([^\]]+\)|hsla?\([^\]]+\))\]/g;

// Raw Tailwind palette classes (bg-gray-500, text-slate-400, bg-indigo-600) when role tokens exist
const rawPaletteRe = /\b(?:bg|text|border|ring)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950)(?:\/\d+)?\b/g;

// JSX static literal style={{ padding: '13px', color: '#fff' }}
const jsxStaticStyleRe = /style=\{\{([^}]+)\}\}/g;
const rawColorInJsxPropRe = /\b(?:color|background|backgroundColor|borderColor)\s*:\s*['"`](#[0-9a-fA-F]{3,8}|rgba?\([^'"`]+\)|hsla?\([^'"`]+\))['"`]/g;
const offGridInlinePxRe = /\b(?:padding|paddingTop|paddingBottom|paddingLeft|paddingRight|margin|marginTop|marginBottom|gap|borderRadius|fontSize)\s*:\s*(?:['"`](\d+)px['"`]|(\d+)\b)/g;

for (const f of files) {
  if (tokenFileSet.has(f)) continue;
  const r = rel(f);
  if (/\.(?:test|spec|stories)\.[tj]sx?$/.test(r) || r.endsWith('.d.ts')) continue;
  const isUiMarkup = /\.(?:tsx|jsx|vue|svelte)$/.test(f);
  const isCss = f.endsWith('.css');
  if (!isUiMarkup && !isCss) continue;

  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    if (/ui-audit-ignore/.test(line)) return;
    const loc = `${r}:${idx + 1}`;

    if (/(?:localStorage|sessionStorage)\.setItem\(\s*['"`][^'"`]*(?:jwt|access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|secret)/i.test(line)) {
      bumpV('secretsInStorage', { loc, match: line.trim().slice(0, 64) });
    }
    if (/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|googletagmanager\.com\/gtag|youtube\.com\/embed|youtube-nocookie\.com\/embed|google\.com\/maps\/embed)/i.test(line)) {
      bumpV('thirdPartyPreConsentAssets', { loc, match: line.trim().slice(0, 68) });
    }

    if (isUiMarkup) {
      for (const m of line.matchAll(arbSpacingTypeRe)) {
        const expr = m[1].trim();
        if (allowedArbExpr.test(expr) || /^(?:#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\()/i.test(expr)) continue;
        bumpV('arbitraryTailwindValues', { loc, match: m[0] });
      }
      for (const m of line.matchAll(arbColorClassRe)) {
        bumpV('rawColorLiterals', { loc, match: m[0] });
      }
      if (hasRoleSystem) {
        for (const m of line.matchAll(rawPaletteRe)) {
          bumpV('rawPaletteClasses', { loc, match: m[0] });
        }
      }
      if (/\btransition-all\b/.test(line)) bumpV('transitionAll', { loc, match: 'transition-all' });
      if (/\bcursor-none\b/.test(line)) bumpV('cursorNone', { loc, match: 'cursor-none' });
      if (/\b(?:scrollbar-none|no-scrollbar)\b/.test(line) && /\boverflow-y-(?:auto|scroll)\b/.test(line)) {
        bumpV('hiddenScrollbars', { loc, match: 'scrollbar-none on overflow-y container' });
      }
      for (const sm of line.matchAll(jsxStaticStyleRe)) {
        const body = sm[1];
        for (const cm of body.matchAll(rawColorInJsxPropRe)) {
          bumpV('rawColorLiterals', { loc, match: cm[0] });
        }
        for (const pm of body.matchAll(offGridInlinePxRe)) {
          const px = Number(pm[1] ?? pm[2]);
          if (px > 2 && px % 4 !== 0) bumpV('inlineStyleOverrides', { loc, match: pm[0] });
        }
      }
    } else if (isCss) {
      if (/transition\s*:\s*all\b/.test(line)) bumpV('transitionAll', { loc, match: line.trim().slice(0, 60) });
      if (/cursor\s*:\s*none\b/.test(line) && !/\.reticle/.test(line)) bumpV('cursorNone', { loc, match: line.trim().slice(0, 60) });
    }
  });
}

const totalViolations = Object.values(counts).reduce((a, b) => a + b, 0);
const penalty =
  counts.arbitraryTailwindValues * 2 +
  counts.rawColorLiterals * 2.5 +
  Math.min(25, counts.rawPaletteClasses * 1.2) +
  counts.inlineStyleOverrides * 2 +
  counts.transitionAll * 3 +
  counts.cursorNone * 5 +
  counts.hiddenScrollbars * 4 +
  counts.secretsInStorage * 8 +
  counts.thirdPartyPreConsentAssets * 4;
const score = Math.round(100 * Math.exp(-penalty / 60));

const report = {
  rootDir,
  score,
  stack: {
    framework,
    shadcn: hasShadcn,
    tailwind: hasTailwindV4Theme ? 'v4' : tailwindConfigs.length ? 'v3' : hasDep('tailwindcss') ? 'present' : 'none',
    headlessLibs: ['@radix-ui/react-dialog', '@base-ui-components/react', 'react-aria-components', '@tanstack/react-table']
      .filter((k) => Object.keys(deps).some((d) => d.startsWith(k.split('/')[0] === '@radix-ui' ? '@radix-ui/' : k))),
    devCommand: devScript,
    inferredDevUrl: `http://localhost:${defaultPort}`,
  },
  designSystem: {
    hasRoleSystem,
    roleTokensCount: roleTokens.size,
    roleTokensSample: [...roleTokens].slice(0, 16),
    uiPrimitives: uiPrimitives.sort(),
    hasStorybook: storyFiles.length > 0 || fs.existsSync(path.join(rootDir, '.storybook')),
    storyFilesCount: storyFiles.length,
  },
  summary: { totalViolations, ...counts },
  violations,
};

if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(report, null, 2));

console.log(`[codebase-audit] ${path.basename(rootDir)} | stack=${report.stack.framework} tailwind=${report.stack.tailwind} shadcn=${hasShadcn} primitives=${uiPrimitives.length} stories=${storyFiles.length} tokens=${roleTokens.size}`);
console.log(`[codebase-audit] score=${score} totalViolations=${totalViolations} arbitrary=${counts.arbitraryTailwindValues} rawColors=${counts.rawColorLiterals} rawPalette=${counts.rawPaletteClasses} inlineOffGrid=${counts.inlineStyleOverrides} transitionAll=${counts.transitionAll} cursorNone=${counts.cursorNone} hiddenScroll=${counts.hiddenScrollbars}`);
if (totalViolations > 0) {
  for (const [k, list] of Object.entries(violations)) {
    for (const item of list.slice(0, 4)) console.log(`  - [${k}] ${item.loc} -> ${item.match}`);
  }
}

if (strict && totalViolations > 0) process.exit(1);
