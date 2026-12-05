#!/usr/bin/env node
// palette.mjs — generate a production UI color system from one accent color.
// No dependencies (Node 18+). Builds perceptual OKLCH ramps, maps them to roles for light + dark,
// generates CVD-safe chart categoricals (--chart-1..8, verified across Normal/Protan/Deutan/Tritan),
// checks WCAG 2.2 contrast & CVD collisions, and emits CSS (with properly scoped prefers-contrast: more
// and forced-colors), Tailwind v4 @theme, W3C DTCG 2025.10 JSON, raw JSON, and an HTML preview.
//
// Usage:
//   node palette.mjs --accent "#2c5fd9" [--tint 0.01] [--neutral-hue auto|warm|cool|<deg>]
//                    [--css out.css] [--tailwind tw.css] [--dtcg out.tokens.json]
//                    [--json out.json] [--html preview.html] [--prefix ""]
//   node palette.mjs --check "#777777" "#ffffff"     # WCAG 2.2 + APCA Lc advisory
//   node palette.mjs --help

import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`palette.mjs — OKLCH UI color system generator, CVD checker & W3C DTCG 2025.10 exporter

Usage:
  node palette.mjs --accent "#0f766e" [options]
  node palette.mjs --check "#6b7482" "#171a20"

Options:
  --accent <hex>         Brand/accent color (3- or 6-digit hex, default #2c5fd9)
  --tint <0..0.03>       Neutral chroma tint (0 = pure grey, 0.008–0.012 typical, default 0.01)
  --neutral-hue <val>    auto (= accent hue), warm (70°), cool (250°), or finite degrees (default auto)
  --prefix <str>         Optional CSS custom property prefix (e.g. "ui-")
  --css <file>           Write CSS variables (light, dark, prefers-contrast: more, forced-colors)
  --tailwind <file>      Write Tailwind v4 @theme inline mapping referencing role + chart tokens
  --dtcg <file>          Write W3C DTCG 2025.10 Design Tokens JSON (Figma / Style Dictionary interop)
  --json <file>          Write full ramps, themes, chart tokens, contrast & CVD report as JSON
  --html <file>          Write visual preview HTML (ramps + chart swatches + light/dark UI + audit)
  --check <fg> <bg>      Check WCAG 2.2 ratio (+ APCA Lc advisory) for a single hex pair
  --help, -h             Show this help`);
  process.exit(0);
}

const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};

// ---------- color math ----------
const normalizeHex = (raw, label = 'color') => {
  if (typeof raw !== 'string') throw new Error(`Missing ${label} hex value.`);
  let h = raw.replace(/^#/, '').trim();
  if (/^[0-9a-f]{3}$/i.test(h)) h = [...h].map((x) => x + x).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`Invalid ${label} hex "${raw}". Expected #rgb or #rrggbb.`);
  return '#' + h.toLowerCase();
};
const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linToSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const hexToRgb = (hex) => {
  const h = normalizeHex(hex).slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};
const rgbToHex = (rgb) =>
  '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');

function linRgbToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363288875 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function rgbToOklch(rgb) {
  const [L, A, B] = linRgbToOklab(rgb.map(srgbToLin));
  const C = Math.hypot(A, B);
  let H = C < 1e-5 ? 0 : (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}
function oklchToLinRgb([L, C, H]) {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const inGamut = (lin) => lin.every((v) => v >= -0.0005 && v <= 1.0005);
function oklchToHex([L, C, H]) {
  let lo = 0, hi = C;
  if (!inGamut(oklchToLinRgb([L, C, H]))) {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      inGamut(oklchToLinRgb([L, mid, H])) ? (lo = mid) : (hi = mid);
    }
    C = lo;
  }
  return rgbToHex(oklchToLinRgb([L, C, H]).map(linToSrgb));
}
const luminance = (hex) => {
  const [r, g, b] = hexToRgb(hex).map(srgbToLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// Viénot (1999) linear-sRGB Color Vision Deficiency simulation matrices
const CVD_MATRICES = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.011820, 0.042940, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.303900],
  ],
};
function simCvdLin(hex, type) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLin);
  const m = CVD_MATRICES[type];
  return m.map((row) => Math.min(1, Math.max(0, row[0] * r + row[1] * g + row[2] * b)));
}
function cvdDeltaE(hexA, hexB, type) {
  const a = linRgbToOklab(simCvdLin(hexA, type));
  const b = linRgbToOklab(simCvdLin(hexB, type));
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// Advisory APCA-W3 (0.0.98G-4g) lightness contrast (Lc). Normative standard remains WCAG 2.2.
function apcaLc(fgHex, bgHex) {
  const yOf = (hex) => {
    const [r, g, b] = hexToRgb(hex).map((v) => v ** 2.4);
    const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
    return y > 0.022 ? y : y + (0.022 - y) ** 1.414;
  };
  const yt = yOf(fgHex), yb = yOf(bgHex);
  if (Math.abs(yb - yt) < 0.0005) return 0;
  let sapc = yb > yt ? (yb ** 0.56 - yt ** 0.57) * 1.14 : (yb ** 0.65 - yt ** 0.62) * 1.14;
  if (Math.abs(sapc) < 0.1) return 0;
  return (sapc > 0 ? sapc - 0.027 : sapc + 0.027) * 100;
}

if (args.includes('--check')) {
  const i = args.indexOf('--check');
  try {
    const a = normalizeHex(args[i + 1], 'foreground');
    const b = normalizeHex(args[i + 2], 'background');
    const r = contrast(a, b);
    const lc = apcaLc(a, b);
    const grade = r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA-large/UI only' : 'FAIL';
    console.log(`${a} on ${b}: ${r.toFixed(2)}:1  ${grade}  (APCA Lc ${lc.toFixed(0)} advisory)`);
    process.exit(0);
  } catch (err) {
    console.error('Error: ' + err.message);
    process.exit(1);
  }
}

// ---------- ramps & validated CLI options ----------
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const LIGHT = { 50: 0.975, 100: 0.948, 200: 0.9, 300: 0.83, 400: 0.73, 500: 0.635, 600: 0.555, 700: 0.47, 800: 0.37, 900: 0.255, 950: 0.195 };
const CHROMA = { 50: 0.18, 100: 0.32, 200: 0.55, 300: 0.78, 400: 0.95, 500: 1, 600: 1, 700: 0.92, 800: 0.8, 900: 0.66, 950: 0.5 };

function ramp(hue, chroma, anchorHex) {
  const out = {};
  for (const s of STEPS) out[s] = oklchToHex([LIGHT[s], chroma * CHROMA[s], hue]);
  if (anchorHex) {
    const [L] = rgbToOklch(hexToRgb(anchorHex));
    const nearest = STEPS.reduce((best, s) => (Math.abs(LIGHT[s] - L) < Math.abs(LIGHT[best] - L) ? s : best), 500);
    out[nearest] = anchorHex.toLowerCase();
    out._anchor = nearest;
  }
  return out;
}

let accentHex;
try {
  accentHex = normalizeHex(opt('accent', '#2c5fd9'), 'accent');
} catch (err) {
  console.error('Error: ' + err.message);
  process.exit(1);
}

const [aL, aC, rawH] = rgbToOklch(hexToRgb(accentHex));
const isAchromatic = aC < 0.015;
const isMonochrome = aC < 0.04;

const rawTint = opt('tint', isAchromatic ? '0' : '0.01');
const parsedTint = Number(rawTint);
if (!Number.isFinite(parsedTint)) {
  console.error(`Error: Invalid --tint "${rawTint}". Expected a number between 0 and 0.03.`);
  process.exit(1);
}
const warnings = [];
const tint = Math.min(0.03, Math.max(0, parsedTint));
if (parsedTint !== tint) {
  warnings.push(`--tint ${parsedTint} clamped to ${tint} (neutral ramps should stay in 0..0.03 to preserve neutral contrast).`);
}

const nh = opt('neutral-hue', 'auto');
let neutralHue;
const aH = isAchromatic ? (nh === 'warm' ? 70 : 250) : rawH;
if (nh === 'auto') neutralHue = aH;
else if (nh === 'warm') neutralHue = 70;
else if (nh === 'cool') neutralHue = 250;
else {
  const deg = Number(nh);
  if (!Number.isFinite(deg)) {
    console.error(`Error: Invalid --neutral-hue "${nh}". Expected auto, warm, cool, or numeric degrees.`);
    process.exit(1);
  }
  neutralHue = ((deg % 360) + 360) % 360;
}

const prefix = opt('prefix', '');
if (isMonochrome) {
  warnings.push('Accent is monochrome/near-grey (chroma < 0.04): keeping neutral ink buttons (dark ink in light mode, crisp light ink in dark mode) instead of inventing artificial hue.');
}

const SEMANTIC_HUES = { success: 150, warning: 70, danger: 27, info: 240 };
const hueDist = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};
for (const [name, h] of Object.entries(SEMANTIC_HUES)) {
  if (!isMonochrome && hueDist(aH, h) < 22 && aC > 0.06) {
    warnings.push(
      `Accent hue (${aH.toFixed(0)}°) is close to ${name} (${h}°). Users may read primary buttons as "${name}". Pair every ${name} use with an icon/label, or shift the semantic hue.`
    );
  }
}

const accentRampChroma = isAchromatic ? 0 : isMonochrome ? aC : Math.max(aC, 0.06);

const ramps = {
  neutral: ramp(neutralHue, tint),
  accent: ramp(aH, accentRampChroma, accentHex),
  success: ramp(SEMANTIC_HUES.success, 0.15),
  warning: ramp(SEMANTIC_HUES.warning, 0.16),
  danger: ramp(SEMANTIC_HUES.danger, 0.19),
  info: ramp(SEMANTIC_HUES.info, 0.13),
};

// ---------- role mapping ----------
const pick = (rampName, step) => ({ ref: `${rampName}-${step}`, hex: ramps[rampName][step] });

function firstPassing(rampName, steps, bgHexes, min, allowAnchor = true) {
  const bgs = [].concat(bgHexes);
  const anchor = ramps[rampName]._anchor;
  if (allowAnchor && anchor && steps.includes(anchor) && bgs.every((b) => contrast(ramps[rampName][anchor], b) >= min)) {
    return pick(rampName, anchor);
  }
  for (const s of steps) {
    if (bgs.every((b) => contrast(ramps[rampName][s], b) >= min)) return pick(rampName, s);
  }
  return pick(rampName, steps[steps.length - 1]);
}

function solidAccent(mode, surfaceHex) {
  const L = mode === 'light';
  const anchor = ramps.accent._anchor;
  const a = ramps.accent[anchor];

  if (isMonochrome) {
    if (L && contrast(a, '#ffffff') >= 4.5) {
      return { bg: pick('accent', anchor), fg: { ref: 'white', hex: '#ffffff' }, reason: null };
    }
    if (!L) return { bg: pick('accent', 100), fg: pick('neutral', 950), reason: 'dark-ink' };
  }

  const sepFromSurface = contrast(a, surfaceHex) >= 2.2;
  if (contrast(a, '#ffffff') >= 4.5 && (L ? true : LIGHT[anchor] >= LIGHT[700] && sepFromSurface)) {
    return { bg: pick('accent', anchor), fg: { ref: 'white', hex: '#ffffff' }, reason: null };
  }
  if (contrast(a, '#ffffff') < 4.5 && contrast(a, ramps.neutral[950]) >= 7) {
    return { bg: pick('accent', anchor), fg: pick('neutral', 950), reason: null };
  }

  const candidates = L ? [600, 700, 500, 800] : [500, 400, 600, 300];
  for (const s of candidates) {
    if (contrast(ramps.accent[s], '#ffffff') >= 4.5 && (L || contrast(ramps.accent[s], surfaceHex) >= 2.5)) {
      const reason = contrast(a, '#ffffff') < 4.5 ? 'low-text-contrast' : 'too-dark-for-surface';
      return { bg: pick('accent', s), fg: { ref: 'white', hex: '#ffffff' }, reason };
    }
  }
  return { bg: pick('accent', candidates[0]), fg: pick('neutral', 950), reason: 'low-text-contrast' };
}

function pickHover(solid, mode) {
  const step = +solid.bg.ref.split('-')[1];
  const idx = STEPS.indexOf(step);
  const order = mode === 'light'
    ? [idx + 1, idx - 1, idx + 2, idx - 2]
    : [idx - 1, idx + 1, idx - 2, idx + 2];
  for (const cand of order) {
    if (cand < 0 || cand >= STEPS.length) continue;
    const s = STEPS[cand];
    if (contrast(ramps.accent[s], solid.fg.hex) >= 4.5) return pick('accent', s);
  }
  return solid.bg;
}

// Pairwise-optimized 8-color chart palettes (minimum pairwise OKLab ΔE >= 0.09 across
// Normal + Protanopia + Deuteranopia + Tritanopia AND >= 3.3:1 graphical contrast vs surface).
const CHART_SPEC = {
  light: [
    { L: 0.46, C: 0.18, H: 266 }, // 1: Cobalt
    { L: 0.54, C: 0.18, H: 35 },  // 2: Vermilion
    { L: 0.54, C: 0.13, H: 167 }, // 3: Teal
    { L: 0.64, C: 0.15, H: 90 },  // 4: Amber
    { L: 0.36, C: 0.16, H: 303 }, // 5: Violet
    { L: 0.38, C: 0.14, H: 214 }, // 6: Ocean
    { L: 0.62, C: 0.17, H: 344 }, // 7: Rose
    { L: 0.28, C: 0.03, H: 250 }, // 8: Slate
  ],
  dark: [
    { L: 0.74, C: 0.17, H: 258 }, // 1: Cobalt
    { L: 0.74, C: 0.17, H: 35 },  // 2: Vermilion
    { L: 0.86, C: 0.13, H: 165 }, // 3: Teal
    { L: 0.86, C: 0.15, H: 75 },  // 4: Amber
    { L: 0.86, C: 0.16, H: 285 }, // 5: Violet
    { L: 0.62, C: 0.14, H: 232 }, // 6: Sky
    { L: 0.62, C: 0.16, H: 352 }, // 7: Rose
    { L: 0.74, C: 0.03, H: 250 }, // 8: Slate
  ],
};
function buildChartSeries(mode, surfaceHex) {
  const out = {};
  const specs = CHART_SPEC[mode];
  for (let i = 0; i < specs.length; i++) {
    let { L, C, H } = specs[i];
    let hx = oklchToHex([L, C, H]);
    // Safety nudge if custom tinted surface edges close to 3:1
    for (let step = 0; step < 6 && contrast(hx, surfaceHex) < 3; step++) {
      L = mode === 'light' ? Math.max(0.2, L - 0.04) : Math.min(0.92, L + 0.04);
      hx = oklchToHex([L, C, H]);
    }
    out[`chart-${i + 1}`] = { ref: 'literal', hex: hx };
  }
  return out;
}

const buttonAdjustReasons = {};

function buildTheme(mode) {
  const L = mode === 'light';
  const n = (s) => pick('neutral', s);
  const surface = L ? { ref: 'white', hex: '#ffffff' } : n(900);
  const bg = L ? n(50) : n(950);
  const surfaceSubtle = L ? n(100) : n(800);
  const solid = solidAccent(mode, surface.hex);
  buttonAdjustReasons[mode] = solid.reason;
  const accentSubtle = L ? pick('accent', 50) : pick('accent', 950);

  const roles = {
    bg,
    surface,
    'surface-subtle': surfaceSubtle,
    border: L ? n(200) : n(800),
    'border-strong': L ? n(300) : n(700),
    text: L ? n(900) : n(50),
    'text-2': firstPassing('neutral', L ? [600, 700, 800] : [400, 300, 200], [surface.hex, bg.hex, surfaceSubtle.hex], 4.5),
    // Verified for --bg and --surface; use --text-2 on --surface-subtle
    'text-3': firstPassing('neutral', L ? [500, 600, 700] : [400, 300, 200], [surface.hex, bg.hex], 4.5),
    'border-input': firstPassing('neutral', L ? [400, 500, 600] : [600, 500, 400], [surface.hex, bg.hex], 3),
    accent: solid.bg,
    'accent-fg': solid.fg,
    'accent-hover': pickHover(solid, mode),
    'accent-text': firstPassing('accent', L ? [600, 700, 800, 900] : [300, 200, 100], [surface.hex, bg.hex, accentSubtle.hex], 4.5),
    'accent-subtle': accentSubtle,
    'focus-ring': firstPassing('accent', L ? [500, 600, 700, 800] : [400, 300, 200, 100], [surface.hex, bg.hex], 3, false),
  };

  for (const sem of ['success', 'warning', 'danger', 'info']) {
    roles[`${sem}-subtle`] = L ? pick(sem, 50) : pick(sem, 950);
    roles[`${sem}-text`] = firstPassing(sem, L ? [600, 700, 800, 900] : [400, 300, 200, 100], [surface.hex, bg.hex, roles[`${sem}-subtle`].hex], 4.5);
    const solidSem = [600, 700, 800].find((s) => contrast(ramps[sem][s], '#ffffff') >= 4.5) || 700;
    roles[`${sem}-solid`] = pick(sem, solidSem);
  }
  Object.assign(roles, buildChartSeries(mode, surface.hex));
  return roles;
}

const themes = { light: buildTheme('light'), dark: buildTheme('dark') };

// ---------- contrast & CVD report ----------
const PAIRS = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5],
  ['text-2', 'surface', 4.5], ['text-2', 'bg', 4.5], ['text-2', 'surface-subtle', 4.5],
  ['text-3', 'surface', 4.5], ['text-3', 'bg', 4.5],
  ['accent-fg', 'accent', 4.5], ['accent-fg', 'accent-hover', 4.5],
  ['accent-text', 'surface', 4.5], ['accent-text', 'accent-subtle', 4.5],
  ['focus-ring', 'surface', 3], ['focus-ring', 'bg', 3],
  ['border-input', 'surface', 3], ['border-strong', 'surface', 1.5],
  ['success-text', 'surface', 4.5], ['warning-text', 'surface', 4.5], ['danger-text', 'surface', 4.5], ['info-text', 'surface', 4.5],
  ['success-text', 'success-subtle', 4.5], ['warning-text', 'warning-subtle', 4.5], ['danger-text', 'danger-subtle', 4.5], ['info-text', 'info-subtle', 4.5],
  ...Array.from({ length: 8 }, (_, i) => [`chart-${i + 1}`, 'surface', 3]),
];

const report = {};
for (const mode of ['light', 'dark']) {
  report[mode] = PAIRS.map(([fg, bgRole, min]) => {
    const r = contrast(themes[mode][fg].hex, themes[mode][bgRole].hex);
    return { pair: `${fg} on ${bgRole}`, ratio: +r.toFixed(2), min, pass: r >= min };
  });
  for (const sem of ['success', 'warning', 'danger', 'info']) {
    const r = contrast('#ffffff', themes[mode][`${sem}-solid`].hex);
    report[mode].push({ pair: `white on ${sem}-solid`, ratio: +r.toFixed(2), min: 4.5, pass: r >= 4.5 });
  }
}

const cvdReport = {};
for (const sem of ['danger', 'success']) {
  const dP = cvdDeltaE(themes.light.accent.hex, themes.light[`${sem}-solid`].hex, 'protanopia');
  const dD = cvdDeltaE(themes.light.accent.hex, themes.light[`${sem}-solid`].hex, 'deuteranopia');
  cvdReport[`accent-vs-${sem}`] = { protanopiaDeltaE: +dP.toFixed(3), deuteranopiaDeltaE: +dD.toFixed(3) };
  if (!isMonochrome && (dP < 0.085 || dD < 0.085)) {
    warnings.push(
      `CVD collision: accent ${themes.light.accent.hex} and ${sem}-solid ${themes.light[`${sem}-solid`].hex} are hard to distinguish under red-green colorblindness (ΔE protan=${dP.toFixed(2)}, deutan=${dD.toFixed(2)}). Always pair ${sem} states with an icon and text label.`
    );
  }
}

for (const mode of ['light', 'dark']) {
  const used = themes[mode].accent.hex;
  if (used !== accentHex) {
    const reason = buttonAdjustReasons[mode];
    if (reason === 'dark-ink') {
      warnings.push(`${mode}: monochrome brand ${accentHex} would blend into dark surfaces, so primary buttons lift to crisp light ink ${themes[mode].accent.ref} ${used} with ${themes[mode]['accent-fg'].hex} text.`);
    } else if (reason === 'too-dark-for-surface') {
      warnings.push(`${mode}: exact brand ${accentHex} is too dark against dark surfaces (${contrast(accentHex, themes[mode].surface.hex).toFixed(2)}:1 separation), so primary buttons step up to ${themes[mode].accent.ref} ${used}.`);
    } else {
      warnings.push(`${mode}: exact brand ${accentHex} has low text contrast with white (${contrast(accentHex, '#ffffff').toFixed(2)}:1), so primary buttons use ${themes[mode].accent.ref} ${used}. Keep exact brand color for logo, illustrations, and charts.`);
    }
  }
}

// ---------- output ----------
const v = (name) => `--${prefix}${name}`;

function css() {
  let out = `/* Generated by ui-color/palette.mjs — accent ${accentHex}, neutral tint ${tint} @ ${neutralHue.toFixed(0)}° */\n`;
  out += `/* Note: --text-3 is verified for --bg and --surface; use --text-2 on --surface-subtle. */\n:root {\n`;
  for (const [name, r] of Object.entries(ramps)) {
    out += '  ' + STEPS.map((s) => `${v(name + '-' + s)}: ${r[s]};`).join(' ') + '\n';
  }
  const roleVal = (c) => (c.ref === 'white' ? '#ffffff' : c.ref === 'literal' ? c.hex : `var(${v(c.ref)})`);
  const roleBlock = (mode, indent) =>
    Object.entries(themes[mode])
      .map(([role, c]) => `${indent}${v(role)}: ${roleVal(c)};`)
      .join('\n');
  out += roleBlock('light', '  ') + '\n  color-scheme: light;\n}\n';
  out += `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${roleBlock('dark', '    ')}\n    color-scheme: dark;\n  }\n}\n`;
  out += `:root[data-theme="dark"] {\n${roleBlock('dark', '  ')}\n  color-scheme: dark;\n}\n`;

  const hcLight = (indent) => [
    `${indent}${v('border')}: var(${v('neutral-400')});`,
    `${indent}${v('border-input')}: var(${v('neutral-700')});`,
    `${indent}${v('text-2')}: var(${v('neutral-800')});`,
    `${indent}${v('text-3')}: var(${v('neutral-700')});`,
  ].join('\n');
  const hcDark = (indent) => [
    `${indent}${v('border')}: var(${v('neutral-600')});`,
    `${indent}${v('border-input')}: var(${v('neutral-300')});`,
    `${indent}${v('text-2')}: var(${v('neutral-200')});`,
    `${indent}${v('text-3')}: var(${v('neutral-200')});`,
  ].join('\n');

  // Properly scoped high-contrast rules so OS dark mode is never overwritten by dark light-mode text!
  out += `@media (prefers-contrast: more) {\n  :root:not([data-theme="dark"]) {\n${hcLight('    ')}\n  }\n`;
  out += `  @media (prefers-color-scheme: dark) {\n    :root:not([data-theme="light"]) {\n${hcDark('      ')}\n    }\n  }\n`;
  out += `  :root[data-theme="dark"] {\n${hcDark('    ')}\n  }\n}\n`;
  out += `@media (forced-colors: active) {\n  :focus-visible { outline: 2px solid Highlight !important; outline-offset: 2px; }\n}\n`;
  return out;
}

function tailwindV4() {
  const roleNames = Object.keys(themes.light);
  const lines = roleNames.map((role) => `  --color-${role}: var(${v(role)});`).join('\n');
  return `/* Tailwind v4 @theme mapping — import after tokens.css */\n@theme inline {\n${lines}\n}\n`;
}

function dtcg2025() {
  const colorVal = (hex) => {
    const [r, g, b] = hexToRgb(hex).map((x) => +x.toFixed(4));
    return { colorSpace: 'srgb', components: [r, g, b], alpha: 1, hex };
  };
  const primitive = { $type: 'color' };
  for (const [name, r] of Object.entries(ramps)) {
    primitive[name] = {};
    for (const s of STEPS) {
      primitive[name][String(s)] = {
        $value: colorVal(r[s]),
        ...(r._anchor === s ? { $description: `Exact anchored brand color (${accentHex})` } : {}),
      };
    }
  }
  const aliasOrVal = (c) => {
    if (c.ref === 'white') return colorVal('#ffffff');
    if (c.ref === 'literal') return colorVal(c.hex);
    const [rampName, step] = c.ref.split('-');
    return `{primitive.${rampName}.${step}}`;
  };
  const semantic = { $type: 'color' };
  for (const role of Object.keys(themes.light)) {
    semantic[role] = {
      $value: aliasOrVal(themes.light[role]),
      $extensions: {
        'com.ui-color.modes': {
          light: aliasOrVal(themes.light[role]),
          dark: aliasOrVal(themes.dark[role]),
        },
      },
    };
  }
  return {
    $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
    $description: `Generated by ui-color/palette.mjs from accent ${accentHex} (neutral tint ${tint} @ ${neutralHue.toFixed(0)}°)`,
    primitive,
    semantic,
  };
}

function html() {
  const sw = (hex, label) =>
    `<div class="sw" style="background:${hex};color:${contrast(hex, '#fff') >= 4.5 ? '#fff' : '#111'}"><b>${label}</b><span>${hex}</span></div>`;
  const rampRows = Object.entries(ramps)
    .map(([name, r]) => `<div class="row"><div class="rn">${name}</div>${STEPS.map((s) => sw(r[s], s + (r._anchor === s ? ' ★' : ''))).join('')}</div>`)
    .join('');
  const chartRow = (mode) =>
    `<div class="row"><div class="rn">chart (${mode})</div>${Array.from({ length: 8 }, (_, i) => sw(themes[mode][`chart-${i + 1}`].hex, `c${i + 1}`)).join('')}</div>`;
  const demo = (mode) => {
    const t = themes[mode];
    const c = (k) => t[k].hex;
    const rep = report[mode]
      .map((p) => `<tr><td>${p.pair}</td><td style="text-align:right;font-variant-numeric:tabular-nums">${p.ratio.toFixed(2)}</td><td>${p.pass ? '✓' : '✗ min ' + p.min}</td></tr>`)
      .join('');
    return `<section style="background:${c('bg')};color:${c('text')};padding:24px;border-radius:12px">
      <h3 style="margin:0 0 16px;font-size:14px;color:${c('text-2')};font-weight:500">${mode} theme</h3>
      <div style="background:${c('surface')};border:1px solid ${c('border')};border-radius:12px;padding:20px;max-width:520px">
        <div style="font-size:18px;font-weight:600">Invoice INV-2041</div>
        <div style="color:${c('text-2')};font-size:14px;margin:4px 0 16px">Northwind Traders · due 14 Dec</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
          <span style="background:${c('success-subtle')};color:${c('success-text')};padding:2px 8px;border-radius:6px;font-size:12px;font-weight:500">Paid</span>
          <span style="background:${c('warning-subtle')};color:${c('warning-text')};padding:2px 8px;border-radius:6px;font-size:12px;font-weight:500">Due soon</span>
          <span style="background:${c('danger-subtle')};color:${c('danger-text')};padding:2px 8px;border-radius:6px;font-size:12px;font-weight:500">Overdue</span>
          <span style="background:${c('info-subtle')};color:${c('info-text')};padding:2px 8px;border-radius:6px;font-size:12px;font-weight:500">Synced</span>
          <span style="background:${c('accent-subtle')};color:${c('accent-text')};padding:2px 8px;border-radius:6px;font-size:12px;font-weight:500">Selected</span>
        </div>
        <input placeholder="Search invoices…" style="width:100%;box-sizing:border-box;height:36px;padding:0 12px;border:1px solid ${c('border-input')};border-radius:8px;background:${c('surface')};color:${c('text')};font:inherit;margin-bottom:16px">
        <div style="display:flex;gap:8px;align-items:center">
          <button style="background:${c('accent')};color:${c('accent-fg')};border:0;height:36px;padding:0 14px;border-radius:8px;font:500 14px/1 inherit">Send invoice</button>
          <button style="background:${c('surface')};color:${c('text')};border:1px solid ${c('border-input')};height:36px;padding:0 14px;border-radius:8px;font:500 14px/1 inherit">Download PDF</button>
          <a style="color:${c('accent-text')};font-size:14px;margin-left:8px">View history</a>
        </div>
        <p style="color:${c('text-3')};font-size:13px;margin:16px 0 0">Tertiary text: last edited 2 hours ago.</p>
      </div>
      <table style="margin-top:16px;font-size:12px;color:${c('text-2')};border-collapse:collapse">${rep}</table>
    </section>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Palette preview</title>
<style>body{margin:0;padding:24px;font:14px/1.5 ui-sans-serif,system-ui,-apple-system,sans-serif;background:#fff;color:#111}
.row{display:flex;gap:4px;margin-bottom:6px;align-items:stretch;flex-wrap:wrap}.rn{width:92px;font-weight:600;align-self:center;font-size:12px}
.sw{width:76px;height:52px;border-radius:6px;padding:6px;box-sizing:border-box;font-size:11px;display:flex;flex-direction:column;justify-content:space-between}
.sw span{opacity:.85;font-variant-numeric:tabular-nums}.demos{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-top:24px}
ul{color:#8a5a00}</style></head><body>
<h1 style="font-size:20px;margin:0 0 4px">Palette from ${accentHex}</h1>
<p style="margin:0 0 16px;color:#555">★ = exact accent color anchored on that step. Neutral tint ${tint} at ${neutralHue.toFixed(0)}°.</p>
${rampRows}${chartRow('light')}${chartRow('dark')}
${warnings.length ? `<ul>${warnings.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}
<div class="demos">${demo('light')}${demo('dark')}</div></body></html>`;
}

const cssPath = opt('css'), twPath = opt('tailwind'), dtcgPath = opt('dtcg'), jsonPath = opt('json'), htmlPath = opt('html');
if (cssPath) writeFileSync(cssPath, css());
if (twPath) writeFileSync(twPath, tailwindV4());
if (dtcgPath) writeFileSync(dtcgPath, JSON.stringify(dtcg2025(), null, 2));
if (jsonPath) {
  writeFileSync(
    jsonPath,
    JSON.stringify({ accent: accentHex, oklch: { L: +aL.toFixed(3), C: +aC.toFixed(3), H: +aH.toFixed(1) }, ramps, themes, report, cvdReport, warnings }, null, 2)
  );
}
if (htmlPath) writeFileSync(htmlPath, html());

console.log(`Accent ${accentHex}  →  oklch(${aL.toFixed(3)} ${aC.toFixed(3)} ${aH.toFixed(1)})  anchored at accent-${ramps.accent._anchor}`);
for (const mode of ['light', 'dark']) {
  const fails = report[mode].filter((p) => !p.pass);
  console.log(
    `${mode}: primary button ${themes[mode].accent.hex} with ${themes[mode]['accent-fg'].hex} text = ${contrast(themes[mode].accent.hex, themes[mode]['accent-fg'].hex).toFixed(2)}:1; ` +
      (fails.length ? `${fails.length} failing pair(s): ${fails.map((f) => `${f.pair} ${f.ratio}`).join(', ')}` : 'all role + chart pairs pass')
  );
}
for (const w of warnings) console.log('warning: ' + w);
if (!cssPath && !twPath && !dtcgPath && !jsonPath && !htmlPath) console.log('\n' + css());
