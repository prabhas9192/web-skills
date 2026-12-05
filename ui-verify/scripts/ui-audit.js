// ui-audit.js — self-contained in-page UI audit. No dependencies.
// Run by evaluating the whole file in the page (scripts/audit-run.mjs, browser JS tool, or Playwright page.evaluate).
// Audits open Shadow DOM trees, WCAG 2.2 AA + W3C ACT-style rules (contrast incl. gradients / OKLCH / % alpha /
// inherited opacity, landmarks, labels, aria-hidden focus, nested interactive, tabindex, off-screen focus,
// table headers, focus-obscured, iOS input zoom, unguarded motion, forced-colors focus), CWV static hazards,
// and visual craft. The final expression returns a JSON-serializable report.
(() => {
  const MAX = 15; // max examples per finding list
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = document.documentElement.clientHeight || window.innerHeight || 900;
  const mobile = vw <= 480;

  // ---------- helpers ----------
  const isVisible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const sel = (el) => {
    if (!el || el === document.body) return 'body';
    const parts = [];
    let cur = el;
    for (let i = 0; cur && cur.nodeType === 1 && i < 4; i++) {
      let s = cur.tagName.toLowerCase();
      if (cur.id) { parts.unshift(s + '#' + cur.id); break; }
      const cls = (typeof cur.className === 'string' ? cur.className : '')
        .trim().split(/\s+/).filter(c => c && c.length < 30).slice(0, 2);
      if (cls.length) s += '.' + cls.join('.');
      parts.unshift(s);
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  };
  const snippet = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || '')
    .trim().replace(/\s+/g, ' ').slice(0, 50);
  // Visually-hidden (.sr-only) pattern: 1px box. Exempt from target-size / clipping rules.
  const isSrOnly = (el) => {
    const r = el.getBoundingClientRect();
    return r.width <= 1 || r.height <= 1;
  };

  // Recursively collect elements across open Shadow DOM trees
  const collectAll = (root, acc = []) => {
    if (!root || !root.querySelectorAll) return acc;
    for (const el of root.querySelectorAll('*')) {
      acc.push(el);
      if (el.shadowRoot) collectAll(el.shadowRoot, acc);
    }
    return acc;
  };
  const byId = (el, id) => {
    const root = el.getRootNode ? el.getRootNode() : null;
    return (root && root.getElementById && root.getElementById(id)) || (document.getElementById ? document.getElementById(id) : null);
  };

  // ---------- color parsing (CSS Color 4) ----------
  const colorCache = new Map();
  let colorCtx = null;
  const parseNum = (tok, scale = 1) => {
    if (!tok) return NaN;
    return tok.endsWith('%') ? (parseFloat(tok) / 100) * scale : parseFloat(tok);
  };
  const parseColor = (str) => {
    if (!str || str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    if (colorCache.has(str)) return colorCache.get(str);
    let out = null;
    const rgbM = str.match(/^rgba?\(([^)]+)\)$/i);
    if (rgbM) {
      const p = rgbM[1].trim().split(/[\s,\/]+/).filter(Boolean);
      const r = parseNum(p[0], 255), g = parseNum(p[1], 255), b = parseNum(p[2], 255);
      const a = p.length > 3 ? parseNum(p[3], 1) : 1;
      if (![r, g, b, a].some(Number.isNaN)) out = { r, g, b, a };
    } else {
      const srgbM = str.match(/^color\(srgb\s+([^)]+)\)$/i);
      const oklchM = !srgbM && str.match(/^oklch\(([^)]+)\)$/i);
      if (srgbM) {
        const p = srgbM[1].trim().split(/[\s\/]+/).filter(Boolean);
        const r = parseNum(p[0], 1) * 255, g = parseNum(p[1], 1) * 255, b = parseNum(p[2], 1) * 255;
        const a = p.length > 3 ? parseNum(p[3], 1) : 1;
        if (![r, g, b, a].some(Number.isNaN)) out = { r, g, b, a };
      } else if (oklchM) {
        const p = oklchM[1].trim().split(/[\s\/]+/).filter(Boolean);
        const L = parseNum(p[0], 1), C = parseNum(p[1], 0.4);
        const hTok = p[2] || '0';
        const H = hTok.endsWith('rad') ? (parseFloat(hTok) * 180) / Math.PI : hTok.endsWith('turn') ? parseFloat(hTok) * 360 : parseFloat(hTok);
        const a = p.length > 3 ? parseNum(p[3], 1) : 1;
        if (![L, C, H, a].some(Number.isNaN)) {
          const ka = C * Math.cos((H * Math.PI) / 180), kb = C * Math.sin((H * Math.PI) / 180);
          const l = (L + 0.3963377774 * ka + 0.2158037573 * kb) ** 3;
          const m = (L - 0.1055613458 * ka - 0.0638541728 * kb) ** 3;
          const s = (L - 0.0894841775 * ka - 1.291485548 * kb) ** 3;
          const toS = (v) => { v = Math.min(1, Math.max(0, v)); return (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255; };
          out = {
            r: toS(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            g: toS(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            b: toS(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
            a,
          };
        }
      } else {
        const hexM = str.match(/^#([0-9a-f]{3,8})$/i);
        if (hexM) {
          let h = hexM[1];
          if (h.length === 3 || h.length === 4) h = [...h].map(x => x + x).join('');
          const n = (i) => parseInt(h.slice(i, i + 2), 16);
          out = { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
        }
      }
    }
    if (!out) {
      try {
        if (!colorCtx) {
          const c = document.createElement('canvas');
          c.width = c.height = 1;
          colorCtx = c.getContext('2d', { willReadFrequently: true });
        }
        if (colorCtx) {
          colorCtx.clearRect(0, 0, 1, 1);
          colorCtx.fillStyle = '#000000';
          colorCtx.fillStyle = str;
          colorCtx.fillRect(0, 0, 1, 1);
          const d = colorCtx.getImageData(0, 0, 1, 1).data;
          out = { r: d[0], g: d[1], b: d[2], a: +(d[3] / 255).toFixed(4) };
        }
      } catch { out = null; }
    }
    colorCache.set(str, out);
    return out;
  };
  const colorTokRe = /(rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|lab\([^)]*\)|lch\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8}\b)/gi;

  // WCAG 2.x relative luminance (0.04045 sRGB linearization threshold).
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const blend = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a), a: 1,
  });

  const parentOf = (el) => el.parentElement || (el.getRootNode && el.getRootNode().host) || null;

  // Effective backgrounds behind an element. Gradients branch into one candidate per color stop
  // (worst stop wins); url() images return null (unknown). Also returns inherited opacity.
  const effectivePaint = (el) => {
    let opacity = 1;
    for (let cur = el; cur; cur = parentOf(cur)) {
      const op = parseFloat(getComputedStyle(cur).opacity);
      if (!Number.isNaN(op)) opacity *= op;
    }
    const layers = []; // top-most first
    let unknownBg = false;
    for (let cur = el; cur; cur = parentOf(cur)) {
      const cs = getComputedStyle(cur);
      const op = parseFloat(cs.opacity);
      const o = Number.isNaN(op) ? 1 : op;
      const c = parseColor(cs.backgroundColor);
      const bi = cs.backgroundImage;
      let gradStops = null;
      if (bi && bi !== 'none') {
        if (/url\(/i.test(bi) || !/gradient/i.test(bi)) { unknownBg = true; break; }
        const stops = (bi.match(colorTokRe) || []).map(parseColor).filter(Boolean);
        if (!stops.length) { unknownBg = true; break; }
        gradStops = stops.map(s => ({ r: s.r, g: s.g, b: s.b, a: s.a * o }));
        layers.push({ stops: gradStops }); // background-image paints above background-color
      }
      if (c && c.a > 0) layers.push({ color: { r: c.r, g: c.g, b: c.b, a: c.a * o } });
      const opaqueColor = c && c.a >= 1 && o >= 1;
      const opaqueGrad = gradStops && gradStops.every(s => s.a >= 1);
      if (opaqueColor || opaqueGrad) break;
    }
    if (unknownBg) return { bgs: null, opacity };
    let bases = [{ r: 255, g: 255, b: 255, a: 1 }];
    const root = parseColor(getComputedStyle(document.documentElement).backgroundColor);
    if (root && root.a > 0) bases = [blend(root, bases[0])];
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i];
      if (L.color) bases = bases.map(b => blend(L.color, b));
      else bases = bases.flatMap(b => L.stops.map(s => blend(s, b))).slice(0, 24);
    }
    return { bgs: bases, opacity, gradient: layers.some(l => l.stops) };
  };

  const hex = (c) => '#' + [c.r, c.g, c.b].map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  const bump = (map, k) => map.set(k, (map.get(k) || 0) + 1);
  const top = (map, n = 20) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([value, count]) => ({ value, count }));

  const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'META', 'LINK', 'BR']);
  const all = collectAll(document.body).filter(el => !skipTags.has(el.tagName));
  const visible = all.filter(isVisible);
  const textEls = visible.filter(el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0));

  // ---------- typography & color inventory ----------
  const fontSizes = new Map(), fontWeights = new Map(), fontFamilies = new Map(), textColors = new Map();
  const contrastFailures = [], smallText = [], longLines = [], clippedText = [];
  let contrastUnknown = 0;

  for (const el of textEls) {
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    bump(fontSizes, size + 'px');
    bump(fontWeights, cs.fontWeight);
    bump(fontFamilies, cs.fontFamily.split(',')[0].replace(/["']/g, '').trim());
    const fg = parseColor(cs.color);
    if (fg) bump(textColors, hex(fg));

    const { bgs, opacity, gradient } = effectivePaint(el);
    if (fg && bgs && bgs.length) {
      const bold = parseInt(cs.fontWeight, 10) >= 700;
      const large = size >= 24 || (bold && size >= 18.66);
      const need = large ? 3 : 4.5;
      let worst = null;
      for (const bg of bgs) {
        const effFg = { r: fg.r, g: fg.g, b: fg.b, a: fg.a * opacity };
        const fgB = effFg.a < 1 ? blend(effFg, bg) : effFg;
        const r = ratio(fgB, bg);
        if (!worst || r < worst.r) worst = { r, fgB, bg };
      }
      const disabled = el.closest('[disabled],[aria-disabled="true"]');
      if (worst.r < need && !disabled && !isSrOnly(el)) {
        contrastFailures.push({
          el: sel(el), text: snippet(el), ratio: +worst.r.toFixed(2), need,
          fg: hex(worst.fgB), bg: hex(worst.bg), size: size + 'px',
          ...(gradient ? { overGradient: true } : {}),
          ...(opacity < 0.99 ? { effectiveOpacity: +opacity.toFixed(2) } : {}),
        });
      }
    } else contrastUnknown++;

    if (size < 12 && snippet(el).length > 2 && !isSrOnly(el)) smallText.push({ el: sel(el), text: snippet(el), size: size + 'px' });

    const hasBlockChild = [...el.children].some(c => {
      const d = getComputedStyle(c).display;
      return d === 'block' || d === 'flex' || d === 'grid' || d === 'table';
    });
    if (['P', 'LI', 'DD', 'BLOCKQUOTE', 'DIV'].includes(el.tagName) && !hasBlockChild && (el.innerText || '').trim().length > 120) {
      const w = el.getBoundingClientRect().width;
      const cpl = Math.round(w / (size * 0.5));
      if (cpl > 90) longLines.push({ el: sel(el), approxCharsPerLine: cpl, width: Math.round(w) + 'px' });
    }

    const clips = (cs.overflowX === 'hidden' || cs.overflow === 'hidden' || cs.overflowX === 'clip');
    if (clips && !isSrOnly(el) && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis')
      clippedText.push({ el: sel(el), text: snippet(el), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth });
  }

  // ---------- spacing, radius, backgrounds, transition:all, nested cards, motion ----------
  const spacing = new Map(), offScale = new Map(), radii = new Map(), bgColors = new Map(), shadows = new Map();
  const spacingProps = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'rowGap', 'columnGap'];
  const offScaleExamples = [];
  const transitionAll = [];
  const nestedCards = [];
  const infiniteAnimations = [];
  const cardTags = new Set(['DIV', 'SECTION', 'ARTICLE', 'ASIDE', 'LI']);
  const isCardLike = (el, cs) => {
    if (!cardTags.has(el.tagName)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 60) return false;
    const pad = Math.min(parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingLeft) || 0);
    if (pad < 8) return false;
    const hasShadow = cs.boxShadow && cs.boxShadow !== 'none';
    const hasBorder = parseFloat(cs.borderTopWidth) >= 1 && parseColor(cs.borderTopColor)?.a > 0.01;
    const hasRadius = parseFloat(cs.borderTopLeftRadius) >= 4;
    return hasRadius && (hasShadow || hasBorder);
  };
  const cardSet = new Set();

  for (const el of visible) {
    const cs = getComputedStyle(el);
    for (const p of spacingProps) {
      const v = parseFloat(cs[p]);
      if (!v || isNaN(v) || v < 0) continue;
      const r = Math.round(v * 100) / 100;
      bump(spacing, r + 'px');
      const autoLike = (p === 'marginLeft' || p === 'marginRight') && (r > 24 || r % 1 !== 0);
      if (r > 2 && !autoLike && Math.abs(r - Math.round(r / 4) * 4) > 0.5) {
        bump(offScale, r + 'px');
        if (offScaleExamples.length < MAX) offScaleExamples.push({ el: sel(el), prop: p, value: r + 'px' });
      }
    }
    const rad = cs.borderTopLeftRadius;
    if (rad && rad !== '0px') bump(radii, rad);
    const bg = parseColor(cs.backgroundColor);
    if (bg && bg.a > 0) bump(bgColors, hex(bg) + (bg.a < 1 ? ` @${+bg.a.toFixed(2)}` : ''));
    if (cs.boxShadow && cs.boxShadow !== 'none') bump(shadows, cs.boxShadow.slice(0, 80));

    if (cs.transitionDuration && cs.transitionDuration !== '0s' && (cs.transitionProperty || '').split(',').some(t => t.trim() === 'all')) {
      if (transitionAll.length < MAX) transitionAll.push({ el: sel(el), duration: cs.transitionDuration });
    }
    if (cs.animationName && cs.animationName !== 'none' && /infinite/.test(cs.animationIterationCount || '') && cs.animationDuration && cs.animationDuration !== '0s') {
      infiniteAnimations.push(el);
    }
    if (isCardLike(el, cs)) cardSet.add(el);
  }
  for (const el of cardSet) {
    let depth = 0;
    for (let a = parentOf(el); a && a !== document.body; a = parentOf(a)) {
      if (cardSet.has(a)) depth++;
    }
    if (depth >= 2 && nestedCards.length < MAX) nestedCards.push({ el: sel(el), cardNestingDepth: depth + 1 });
  }

  // ---------- interactive targets, WCAG 2.2 / W3C ACT checks ----------
  const isInteractive = (el) => {
    const t = el.tagName;
    if (t === 'A' && el.hasAttribute('href')) return true;
    if (t === 'BUTTON' || t === 'SELECT' || t === 'TEXTAREA' || t === 'SUMMARY') return true;
    if (t === 'INPUT' && el.type !== 'hidden') return true;
    const role = el.getAttribute('role');
    return ['button', 'link', 'tab', 'menuitem', 'checkbox', 'switch', 'radio', 'option', 'slider', 'textbox', 'combobox'].includes(role);
  };
  const isFocusable = (el) => {
    if (el.hasAttribute('disabled')) return false;
    const ti = el.getAttribute('tabindex');
    if (ti !== null && parseInt(ti, 10) < 0) return false;
    if (el.closest && el.closest('[inert]')) return false;
    return isInteractive(el) || (ti !== null && parseInt(ti, 10) >= 0) || el.isContentEditable === true;
  };
  const isSkipLink = (el) => el.tagName === 'A' && /^#/.test(el.getAttribute('href') || '') && /skip/i.test(el.innerText || el.textContent || el.getAttribute('aria-label') || '');

  const interactive = visible.filter(isInteractive);
  const minTarget = mobile ? 44 : 24;
  const smallTargets = [];
  const a11y = {
    missingLang: [], missingLandmarks: [], duplicateIds: [], danglingAriaRefs: [],
    unnamedControls: [], imagesWithoutAlt: [], brokenImages: [],
    unlabelledInputs: [], headingJumps: [], clickableDivs: [],
    ariaHiddenFocusable: [], nestedInteractive: [], positiveTabindex: [], offscreenFocusable: [],
    tablesWithoutHeaders: [], mobileInputZoom: [], unguardedInfiniteMotion: [],
    outlineNoneNoFallback: [], outlineNoneForcedColors: [],
    dialogsWithoutName: [], titleOnlyIconButtons: [], chartsWithoutLabel: [],
    focusObscuredRisk: [], fixedRootFontPx: [],
    navMenuRoleMisuse: [], flatLongMenuNoGroups: [],
    ambientCanvasTrap: [], ambientMediaNoReducedMotion: [], cursorNoneTrap: [],
    hiddenFunctionalScrollbar: [], scrollChainingTrap: [],
    unstyledDarkScrollbar: [], chunkyDefaultScrollbar: [],
    untypedButtonsInForms: [], numberInputMisuse: [], missingAutocompletePurpose: [],
    activeNavMissingAriaCurrent: [], interactiveTooltipTrap: [], tableSortMissingAria: [],
    missingSearchLandmark: [], svgMissingViewBox: [],
    asymmetricConsentBanner: [], preTickedConsentBoxes: [],
    cookieWallOrObstruction: [], unconsentedThirdPartyEmbed: [],
    overlappingElements: [], misplacedSkipLink: [],
  };
  const perf = { lcpLazyLoaded: [], imagesWithoutDimensions: [], oversizedImages: [], renderBlockingScripts: [], highDprAmbientCanvas: [], fontDisplayMissing: [] };
  const push = (arr, v) => { if (arr.length < MAX) arr.push(v); };

  // Document-level Level A checks
  const rootEl = document.documentElement;
  if (!(rootEl.getAttribute('lang') || '').trim()) a11y.missingLang.push('<html> missing lang attribute (WCAG 3.1.1)');
  if (getComputedStyle(document.body).cursor === 'none') a11y.cursorNoneTrap.push('body sets cursor: none (keep native pointer usable)');
  for (const el of interactive) {
    if (getComputedStyle(el).cursor === 'none') push(a11y.cursorNoneTrap, `${sel(el)} hides cursor (cursor: none)`);
  }
  if (!all.some(el => el.tagName === 'MAIN' || el.getAttribute('role') === 'main')) {
    a11y.missingLandmarks.push('no <main> landmark on page (WCAG 1.3.1)');
  }
  const hasNav = all.some(el => el.tagName === 'NAV' || el.getAttribute('role') === 'navigation');
  if (hasNav && !all.some(isSkipLink)) a11y.missingLandmarks.push('<nav> present without a "Skip to main content" link (WCAG 2.4.1)');

  // Misplaced skip-links & floating element overlap detection (e.g., .skip-link used on <label> inside position:relative wrapper)
  for (const sk of all.filter(el => el.classList?.contains('skip-link') || /\bskip[-_]?(?:link|to[-_]?main)\b/i.test(el.className || ''))) {
    const r = sk.getBoundingClientRect();
    const isAnchor = sk.tagName === 'A' && /^#/.test(sk.getAttribute('href') || '');
    if (!isAnchor) {
      push(a11y.misplacedSkipLink, `${sel(sk)} uses .skip-link on <${sk.tagName.toLowerCase()}> (use clipped .sr-only on form labels)`);
    } else if (document.activeElement !== sk && isVisible(sk) && !isSrOnly(sk) && r.bottom > 4 && r.top >= -4) {
      push(a11y.misplacedSkipLink, `${sel(sk)} visible on canvas while unfocused (top=${Math.round(r.top)}px)`);
    }
  }
  const overlapTargets = visible.filter(el =>
    /^(H[1-6]|P|A|BUTTON|LABEL|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) &&
    !el.closest('header, dialog[open]') && !isSrOnly(el) &&
    (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
  );
  for (const fl of visible) {
    const cs = getComputedStyle(fl);
    if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
    if (isSrOnly(fl) || cs.pointerEvents === 'none') continue;
    if (fl.closest('header, dialog[open], [role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"]')) continue;
    const rf = fl.getBoundingClientRect();
    if (rf.width <= 8 || rf.height <= 8 || rf.bottom <= 0) continue;
    const bgA = parseColor(cs.backgroundColor)?.a ?? 0;
    const hasOwnText = [...fl.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (bgA < 0.08 && !hasOwnText) continue;
    const fZ = Number.isNaN(parseInt(cs.zIndex, 10)) ? 0 : parseInt(cs.zIndex, 10);
    for (const tg of overlapTargets) {
      if (fl === tg || fl.contains(tg) || tg.contains(fl)) continue;
      const rt = tg.getBoundingClientRect();
      const ix = Math.max(0, Math.min(rf.right, rt.right) - Math.max(rf.left, rt.left));
      const iy = Math.max(0, Math.min(rf.bottom, rt.bottom) - Math.max(rf.top, rt.top));
      if (ix > 6 && iy > 6) {
        const tZ = Number.isNaN(parseInt(getComputedStyle(tg).zIndex, 10)) ? 0 : parseInt(getComputedStyle(tg).zIndex, 10);
        if (fZ >= tZ) {
          push(a11y.overlappingElements, `${sel(fl)} overlaps ${sel(tg)} "${snippet(tg)}" (${Math.round(ix)}×${Math.round(iy)}px)`);
        }
      }
    }
  }

  // Duplicate IDs + dangling ARIA ID references (ACT: aria-labelledby/describedby/controls must resolve)
  const idCounts = new Map();
  for (const el of all) if (el.id) bump(idCounts, el.id);
  for (const [id, count] of idCounts) if (count > 1) push(a11y.duplicateIds, `#${id} (${count}×)`);
  for (const el of all) {
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
      const v = (el.getAttribute(attr) || '').trim();
      if (!v) continue;
      const missing = v.split(/\s+/).filter(id => !byId(el, id));
      if (missing.length) push(a11y.danglingAriaRefs, `${sel(el)} ${attr}="${v}" → missing #${missing.join(', #')}`);
    }
  }

  // WCAG 2.4.11 Focus Not Obscured: on-screen sticky/fixed top OR bottom bars without scroll-padding
  const rootCs = getComputedStyle(rootEl);
  const padTop = parseFloat(rootCs.scrollPaddingTop) || 0;
  const padBottom = parseFloat(rootCs.scrollPaddingBottom) || 0;
  for (const el of visible) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'sticky' && cs.position !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    const onScreen = r.right > 0 && r.left < vw && r.bottom > 0 && r.top < vh;
    if (!onScreen || r.height < 32 || r.width < vw * 0.5 || r.height > vh * 0.5) continue;
    if (r.top <= 10 && padTop < r.height) {
      push(a11y.focusObscuredRisk, `${sel(el)} top bar (${Math.round(r.height)}px) vs html scroll-padding-top: ${rootCs.scrollPaddingTop || 'auto'}`);
    } else if (cs.position === 'fixed' && r.bottom >= vh - 10 && padBottom < r.height) {
      push(a11y.focusObscuredRisk, `${sel(el)} bottom bar (${Math.round(r.height)}px) vs html scroll-padding-bottom: ${rootCs.scrollPaddingBottom || 'auto'}`);
    }
  }

  const textOf = (n) => (n ? (n.innerText || n.textContent || '') : '').trim();
  const accName = (el) => {
    const al = (el.getAttribute('aria-label') || '').trim();
    if (al) return al;
    const lb = (el.getAttribute('aria-labelledby') || '').trim();
    if (lb) {
      const t = lb.split(/\s+/).map(id => textOf(byId(el, id))).join(' ').trim();
      if (t) return t;
    }
    const own = (el.innerText || el.value || '').trim();
    if (own) return own;
    const img = el.querySelector && el.querySelector('img[alt]:not([alt=""]), svg title, svg[aria-label]');
    if (img) return (img.getAttribute('alt') || img.getAttribute('aria-label') || img.textContent || '').trim();
    return (el.getAttribute('title') || '').trim();
  };
  const inputLabel = (el) => {
    const al = (el.getAttribute('aria-label') || '').trim();
    if (al) return al;
    const lb = (el.getAttribute('aria-labelledby') || '').trim();
    if (lb) {
      const t = lb.split(/\s+/).map(id => textOf(byId(el, id))).join(' ').trim();
      if (t) return t;
    }
    const labels = el.labels ? [...el.labels].map(textOf).join(' ').trim() : '';
    if (labels) return labels;
    const wrap = el.closest && el.closest('label');
    if (wrap && textOf(wrap)) return textOf(wrap);
    return (el.getAttribute('title') || '').trim();
  };

  for (const el of interactive) {
    const r = el.getBoundingClientRect();
    const inlineLink = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li');
    if (!inlineLink && !isSrOnly(el) && (r.width < minTarget || r.height < minTarget) && !(el.type === 'checkbox' || el.type === 'radio'))
      smallTargets.push({ el: sel(el), text: snippet(el), size: `${Math.round(r.width)}×${Math.round(r.height)}` });
    if (['A', 'BUTTON'].includes(el.tagName) || el.getAttribute('role')) {
      const name = accName(el);
      if (!name) a11y.unnamedControls.push(sel(el));
      else if (el.getAttribute('title') && !(el.getAttribute('aria-label') || '').trim() && !el.getAttribute('aria-labelledby') && !(el.innerText || '').trim()) {
        push(a11y.titleOnlyIconButtons, `${sel(el)} (title="${el.getAttribute('title')}")`);
      }
    }
    if (el.tagName === 'BUTTON' && !el.hasAttribute('type') && el.closest && el.closest('form')) {
      push(a11y.untypedButtonsInForms, `${sel(el)} inside <form> missing explicit type="button|submit"`);
    }
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && !['submit', 'button', 'reset', 'image'].includes(el.type)) {
      const lblText = inputLabel(el);
      if (!lblText) push(a11y.unlabelledInputs, sel(el) + (el.placeholder ? ` (placeholder only: "${el.placeholder}")` : ''));
      // iOS Safari zooms the viewport when focusing inputs under 16px
      if (mobile && parseFloat(getComputedStyle(el).fontSize) < 16 && !['checkbox', 'radio', 'range', 'color'].includes(el.type)) {
        push(a11y.mobileInputZoom, `${sel(el)} (${getComputedStyle(el).fontSize} < 16px)`);
      }
      if (el.tagName === 'INPUT' && el.type === 'number') {
        const idHint = [el.name, el.id, el.getAttribute('autocomplete'), lblText].join(' ');
        if (/\b(phone|tel|mobile|zip|postal|postcode|card[-_ ]?num|credit[-_ ]?card|cc-|cvv|cvc|otp|passcode|pin|ssn|tax[-_ ]?id|routing|iban)\b/i.test(idHint)) {
          push(a11y.numberInputMisuse, `${sel(el)} uses type="number" for identifier (use type="text" inputmode="numeric")`);
        }
      }
      if (el.tagName === 'INPUT' && !el.disabled && !el.readOnly && el.closest && el.closest('form')) {
        const ac = (el.getAttribute('autocomplete') || '').trim();
        const nm = (el.name || el.id || '').trim();
        const needsAc = ['email', 'tel', 'password'].includes(el.type) ||
          /^(?:user[-_]?)?(?:email|phone|tel|password|current[-_]?password|new[-_]?password|postal[-_]?code|zip[-_]?code|cc[-_]?number|cc[-_]?csc)$/i.test(nm);
        if (needsAc && !ac) {
          push(a11y.missingAutocompletePurpose, `${sel(el)} personal input missing autocomplete token (WCAG 1.3.5)`);
        }
      }
    }
    // Nested interactive controls (ACT 307n5z): interactive element containing another focusable control
    if (el.querySelector) {
      const inner = el.querySelector('a[href], button, input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"])');
      if (inner && inner !== el && el.tagName !== 'LABEL') push(a11y.nestedInteractive, `${sel(el)} contains ${sel(inner)}`);
    }
  }

  // Focusable elements hidden from AT (ACT 6cfa84), positive tabindex, off-screen focusable
  for (const el of visible) {
    const ti = el.getAttribute('tabindex');
    if (ti !== null && parseInt(ti, 10) > 0) push(a11y.positiveTabindex, `${sel(el)} tabindex="${ti}"`);
    if (!isFocusable(el)) continue;
    if (el.closest && el.closest('[aria-hidden="true"]')) push(a11y.ariaHiddenFocusable, sel(el));
    const r = el.getBoundingClientRect();
    // Content inside a horizontal scroll container (wide table, chip row) is reachable by
    // scrolling — only flag elements that are truly parked off-canvas (closed drawers etc.).
    const inScroller = (() => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX;
        if ((ox === 'auto' || ox === 'scroll') && a.scrollWidth > a.clientWidth) return true;
      }
      return false;
    })();
    if ((r.right <= 0 || r.left >= vw) && !isSkipLink(el) && !inScroller) {
      push(a11y.offscreenFocusable, `${sel(el)} at x=${Math.round(r.left)} (hide closed panels with visibility:hidden / inert)`);
    }
  }

  // Data tables without header cells (WCAG 1.3.1) & sortable headers missing aria-sort
  for (const t of visible.filter(el => el.tagName === 'TABLE')) {
    const role = t.getAttribute('role');
    if (role === 'presentation' || role === 'none') continue;
    const rows = t.querySelectorAll('tr').length;
    const hasHeaders = t.querySelector('th, [role="columnheader"], [role="rowheader"], td[scope]');
    if (rows >= 2 && !hasHeaders) push(a11y.tablesWithoutHeaders, `${sel(t)} (${rows} rows, no <th>)`);
    for (const th of t.querySelectorAll('th')) {
      const txt = (th.innerText || '').trim();
      if ((/[▲▼↕]|data-sort/i.test(txt + ' ' + th.outerHTML.slice(0, 80)) || th.querySelector('button')) && !th.hasAttribute('aria-sort')) {
        push(a11y.tableSortMissingAria, `${sel(th)} acts as sortable header without aria-sort`);
      }
    }
  }

  // Nav active state & tooltip/toast semantics
  for (const navLink of visible.filter(el => el.closest('nav') && (el.classList?.contains('active') || el.getAttribute('data-active') === 'true'))) {
    if (!navLink.hasAttribute('aria-current')) {
      push(a11y.activeNavMissingAriaCurrent, `${sel(navLink)} marks active nav state via class/data without aria-current="page"`);
    }
  }
  for (const tt of visible.filter(el => el.getAttribute('role') === 'tooltip')) {
    if (tt.querySelector('a[href], button, input, select')) {
      push(a11y.interactiveTooltipTrap, `${sel(tt)} role="tooltip" contains interactive controls (use disclosure/popover button instead)`);
    }
  }
  for (const toast of all.filter(el => el.classList?.contains('toast') || el.hasAttribute('data-toast'))) {
    if (!toast.hasAttribute('aria-live') && !['status', 'alert'].includes(toast.getAttribute('role'))) {
      push(a11y.interactiveTooltipTrap, `${sel(toast)} toast container missing aria-live="polite" / role="status"`);
    }
  }

  // Menu semantics & grouping checks (WAI-ARIA APG & Cowan chunking)
  for (const nav of visible.filter(el => el.tagName === 'NAV' || el.getAttribute('role') === 'navigation')) {
    const misused = nav.querySelector('[role="menu"] a[href], [role="menubar"] a[href], a[href][role="menuitem"]');
    if (misused) push(a11y.navMenuRoleMisuse, `${sel(nav)} wraps <a href> in role="menu" (use <button aria-expanded> disclosure instead)`);
  }
  for (const m of visible.filter(el => ['menu', 'listbox'].includes(el.getAttribute('role')))) {
    const own = (selStr) => [...m.querySelectorAll(selStr)].filter(el => el.closest('[role="menu"], [role="listbox"]') === m);
    const items = own('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]');
    const seps = own('[role="separator"], [role="group"], hr');
    if (items.length > 14 && seps.length === 0) {
      push(a11y.flatLongMenuNoGroups, `${sel(m)} (${items.length} flat items with 0 separators/groups)`);
    }
  }

  // Ambient live-wallpaper checks (WebGL/Video backdrop hygiene, DPR cap, WCAG 2.2.2 reduced-motion)
  const reducedNow = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const bgEl of visible.filter(el => el.tagName === 'CANVAS' || el.tagName === 'VIDEO')) {
    const cs = getComputedStyle(bgEl);
    const r = bgEl.getBoundingClientRect();
    const fullBg = r.width >= vw * 0.65 && r.height >= vh * 0.65;
    const isBackdrop = (cs.position === 'fixed' || cs.position === 'absolute' || Number(cs.zIndex) < 0) && fullBg;
    const decorative = bgEl.getAttribute('aria-hidden') === 'true' || cs.pointerEvents === 'none' || Number(cs.zIndex) < 0;
    if (isBackdrop) {
      if (bgEl.getAttribute('aria-hidden') !== 'true' || cs.pointerEvents !== 'none') {
        push(a11y.ambientCanvasTrap, `${sel(bgEl)} backdrop should set aria-hidden="true" and pointer-events: none`);
      }
    }
    if (bgEl.tagName === 'CANVAS' && fullBg && (isBackdrop || decorative) && bgEl.width && r.width > 0) {
      const ratio = bgEl.width / r.width;
      if (ratio > 1.5) push(perf.highDprAmbientCanvas, `${sel(bgEl)} backing ${bgEl.width}px vs CSS ${Math.round(r.width)}px (${ratio.toFixed(1)}× DPR — cap ≤1.0× for ambient shaders)`);
    }
    if (bgEl.tagName === 'VIDEO' && bgEl.loop && (bgEl.autoplay || isBackdrop || decorative)) {
      if (reducedNow && !bgEl.paused) {
        push(a11y.ambientMediaNoReducedMotion, `${sel(bgEl)} autoplay loop still playing under prefers-reduced-motion: reduce`);
      }
    }
  }

  // Images: alt text, broken images, LCP lazy-load trap, missing dimensions (CLS)
  for (const img of all.filter(el => el.tagName === 'IMG')) {
    const src = (img.getAttribute('src') || '').slice(0, 60);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) push(a11y.brokenImages, `${sel(img)} (src="${src}")`);
    if (!isVisible(img)) continue;
    if (!img.hasAttribute('alt')) a11y.imagesWithoutAlt.push(sel(img));
    const r = img.getBoundingClientRect();
    if (r.top < vh && r.width >= 200 && img.getAttribute('loading') === 'lazy') {
      push(perf.lcpLazyLoaded, `${sel(img)} (${Math.round(r.width)}×${Math.round(r.height)} above fold with loading="lazy")`);
    }
    const cs = getComputedStyle(img);
    if (!img.hasAttribute('width') && !img.hasAttribute('height') && (!cs.aspectRatio || cs.aspectRatio === 'auto')) push(perf.imagesWithoutDimensions, sel(img));
    if (img.naturalWidth > 900 && r.width >= 32 && img.naturalWidth > r.width * 3) {
      push(perf.oversizedImages, `${sel(img)} natural ${img.naturalWidth}px rendered at ${Math.round(r.width)}px (${(img.naturalWidth / r.width).toFixed(1)}× oversize)`);
    }
  }
  for (const sInput of visible.filter(el => el.tagName === 'INPUT' && el.type === 'search')) {
    if (!sInput.closest('search, [role="search"]')) {
      push(a11y.missingSearchLandmark, `${sel(sInput)} search input outside <search> or [role="search"] landmark`);
    }
  }
  for (const svg of visible.filter(el => (el.tagName === 'svg' || el.tagName === 'SVG') && el.getAttribute('aria-hidden') !== 'true')) {
    const r = svg.getBoundingClientRect();
    if (r.width >= 24 && !svg.hasAttribute('viewBox') && !svg.hasAttribute('width')) {
      push(a11y.svgMissingViewBox, `${sel(svg)} fluid vector lacks viewBox attribute`);
    }
  }

  if (document.head && document.head.querySelectorAll) {
    for (const sc of document.head.querySelectorAll('script[src]')) {
      if (!sc.hasAttribute('defer') && !sc.hasAttribute('async') && sc.getAttribute('type') !== 'module') {
        push(perf.renderBlockingScripts, (sc.getAttribute('src') || '').slice(0, 80));
      }
    }
  }

  // Headings
  let lastLevel = 0;
  for (const h of visible.filter(el => /^H[1-6]$/.test(el.tagName))) {
    const lvl = +h.tagName[1];
    if (lastLevel && lvl > lastLevel + 1) a11y.headingJumps.push(`h${lastLevel} → h${lvl}: "${snippet(h)}"`);
    lastLevel = lvl;
  }
  if (!all.some(el => el.tagName === 'H1')) a11y.headingJumps.unshift('no <h1> on page');

  // Framework-aware clickable non-interactive elements
  const nativeInteractiveAncestor = 'a[href], button, label, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=checkbox], [role=switch]';
  for (const el of visible) {
    if (['DIV', 'SPAN', 'LI', 'TD', 'P', 'IMG'].includes(el.tagName) && !el.getAttribute('role') && !el.hasAttribute('tabindex')) {
      const hasInlineClick = Boolean(el.onclick || el.hasAttribute('onclick'));
      const pointerDiv = getComputedStyle(el).cursor === 'pointer' && !el.closest(nativeInteractiveAncestor);
      if ((hasInlineClick || pointerDiv) && (!el.parentElement || getComputedStyle(el.parentElement).cursor !== 'pointer')) {
        push(a11y.clickableDivs, sel(el) + (pointerDiv && !hasInlineClick ? ' (cursor:pointer)' : ''));
      }
    }
  }

  // Dialogs & large SVG/canvas visuals missing accessible names
  for (const d of visible.filter(el => (el.tagName === 'DIALOG' && el.hasAttribute('open')) || el.getAttribute('role') === 'dialog' || el.getAttribute('role') === 'alertdialog')) {
    if (!(d.getAttribute('aria-label') || '').trim() && !d.getAttribute('aria-labelledby')) push(a11y.dialogsWithoutName, sel(d));
  }
  for (const vis of visible.filter(el => el.tagName === 'SVG' || el.tagName === 'svg' || el.tagName === 'CANVAS')) {
    if (vis.getAttribute('aria-hidden') === 'true' || ['presentation', 'none'].includes(vis.getAttribute('role'))) continue;
    const r = vis.getBoundingClientRect();
    if (r.width >= 100 && r.height >= 60) {
      const hasName = Boolean((vis.getAttribute('aria-label') || '').trim() || vis.getAttribute('aria-labelledby') || (vis.querySelector && vis.querySelector('title')));
      if (!hasName) push(a11y.chartsWithoutLabel, `${sel(vis)} (${Math.round(r.width)}×${Math.round(r.height)})`);
    }
  }

  // Stylesheet scan (recursing into active @media / @supports / @layer): focus outline stripping, root px font,
  // scrollbar styling rules, and whether any prefers-reduced-motion query exists.
  let hasReducedMotionQuery = false;
  const styleRules = [];
  const fontFaceRules = [];
  const walkRules = (rules) => {
    for (const rule of rules || []) {
      if (rule.type === 1) { styleRules.push(rule); if (rule.cssRules && rule.cssRules.length) walkRules(rule.cssRules); continue; }
      if (rule.type === 5) { fontFaceRules.push(rule); continue; }
      const cond = rule.conditionText || (rule.media && rule.media.mediaText) || '';
      if (/prefers-reduced-motion/.test(cond)) hasReducedMotionQuery = true;
      if (rule.type === 12 && cond && typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
        try { if (!CSS.supports(cond)) continue; } catch {}
      }
      if (/forced-colors/i.test(cond) && typeof matchMedia === 'function') {
        try { if (!matchMedia(cond).matches) continue; } catch {}
      }
      if (rule.cssRules) walkRules(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets || []) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    walkRules(rules);
  }
  for (const ff of fontFaceRules) {
    const fd = (ff.style?.fontDisplay || '').trim().toLowerCase();
    const fam = (ff.style?.fontFamily || 'custom font').replace(/['"]/g, '');
    if (!['swap', 'optional', 'fallback'].includes(fd)) {
      push(perf.fontDisplayMissing, `@font-face "${fam}" omits font-display: swap/optional (risk of FOIT)`);
    }
  }
  const hiddenWebkitScopes = [];
  const styledWebkitThumbScopes = [];
  let hasCustomWebkitScrollbarWidth = false;
  for (const rule of styleRules) {
    const selector = rule.selectorText || '';
    const st = rule.style;
    if (/:focus/.test(selector)) {
      const stripsOutline = st.outline === 'none' || st.outline === '0px' || st.outlineStyle === 'none' || st.outlineWidth === '0px';
      const hasShadowOrBorder = Boolean(st.boxShadow && st.boxShadow !== 'none') || Boolean(st.borderColor) || Boolean(st.backgroundColor);
      if (stripsOutline && !hasShadowOrBorder) push(a11y.outlineNoneNoFallback, selector);
      else if (stripsOutline && hasShadowOrBorder) push(a11y.outlineNoneForcedColors, `${selector} (use outline: 2px solid transparent for forced-colors)`);
    }
    if (/^(html|:root)$/i.test(selector.trim()) && st.fontSize && /px$/i.test(st.fontSize)) {
      push(a11y.fixedRootFontPx, `${selector} { font-size: ${st.fontSize} } (blocks browser font-size scaling)`);
    }
    if (/::-webkit-scrollbar\b/.test(selector)) {
      for (const rawPart of selector.split(',')) {
        const part = rawPart.trim();
        const barMatch = part.match(/^(.*?)::-webkit-scrollbar$/);
        if (barMatch) {
          const scope = barMatch[1].trim() || '*';
          const hiddenBar = st.display === 'none' || st.width === '0px' || st.height === '0px';
          if (hiddenBar) hiddenWebkitScopes.push(scope);
          const rawW = (st.width || '').trim();
          const wVal = rawW.endsWith('rem') ? parseFloat(rawW) * (parseFloat(rootCs.fontSize) || 16) : parseFloat(rawW);
          if (wVal > 0 && wVal <= 11 && (scope === '*' || /^(html|:root|body)$/i.test(scope))) {
            hasCustomWebkitScrollbarWidth = true;
          }
        }
        const thumbMatch = part.match(/^(.*?)::-webkit-scrollbar-thumb(?::\w+)?$/);
        if (thumbMatch) {
          const scope = thumbMatch[1].trim() || '*';
          let bg = (st.backgroundColor || st.background || '').trim();
          if (bg.includes('var(')) {
            bg = bg.replace(/var\(\s*(--[^,)\s]+)(?:\s*,\s*([^)]+))?\s*\)/g, (_, name, fb) => (rootCs.getPropertyValue(name) || fb || '').trim());
          }
          if (bg && !bg.includes('var(')) {
            const tokMatch = bg.match(colorTokRe);
            const parsed = tokMatch ? parseColor(tokMatch[0]) : parseColor(bg);
            styledWebkitThumbScopes.push({ scope, bg, alpha: parsed ? parsed.a : null, isHover: /:hover|:active/.test(part) });
          } else if (bg) {
            styledWebkitThumbScopes.push({ scope, bg, alpha: null, isHover: /:hover|:active/.test(part) });
          }
        }
      }
    }
  }
  if (infiniteAnimations.length && (!hasReducedMotionQuery || reducedNow)) {
    for (const el of infiniteAnimations) {
      push(a11y.unguardedInfiniteMotion, `${sel(el)} (${getComputedStyle(el).animationName} infinite${reducedNow ? ', still running under prefers-reduced-motion: reduce' : ', no prefers-reduced-motion query in stylesheets'})`);
    }
  }

  const liveRegions = all.filter(el => el.hasAttribute('aria-live') || ['status', 'alert', 'log'].includes(el.getAttribute('role'))).length;
  const keyShortcutEls = all.filter(el => el.hasAttribute('aria-keyshortcuts')).slice(0, MAX)
    .map(el => ({ el: sel(el), keys: el.getAttribute('aria-keyshortcuts') }));

  // ---------- overflow ----------
  const docW = document.documentElement.scrollWidth;
  const horizontalOverflow = docW > vw + 1;
  const overflowCulprits = horizontalOverflow
    ? visible.filter(el => {
        if (el.getBoundingClientRect().right <= vw + 1) return false;
        const pos = getComputedStyle(el).position;
        if (pos === 'fixed') return true;
        const cb = pos === 'absolute' ? el.offsetParent : null;
        let reachedCb = pos !== 'absolute';
        for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
          if (a === cb) reachedCb = true;
          if (reachedCb && getComputedStyle(a).overflowX !== 'visible' && a.getBoundingClientRect().right <= vw + 1) return false;
        }
        if (pos === 'absolute') return true;
        const p = el.parentElement;
        return !p || p === document.body || p.getBoundingClientRect().right <= vw + 1;
      }).slice(0, MAX).map(el => ({ el: sel(el), right: Math.round(el.getBoundingClientRect().right), width: Math.round(el.getBoundingClientRect().width) }))
    : [];

  // ---------- placeholder & hype content (excluding UGC / code blocks) ----------
  const uiCopyText = textEls
    .filter(el => !el.closest('[data-ugc], [contenteditable], textarea, blockquote, code, pre'))
    .map(el => [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' '))
    .join('\n');
  const placeholderPatterns = [
    /lorem ipsum/i, /dolor sit amet/i, /\bjohn doe\b/i, /\bjane doe\b/i, /\bacme\b/i,
    /\bfoo\b|\bbar baz\b/i, /\bTODO\b/, /\bplaceholder\b/i, /example\.com/i, /\b123 main st/i,
    /\$?1,?000,?000\b/, /welcome back[!,]? ?(john|user)/i,
    /\bsupercharge\b/i, /\bunlock (?:your |the )?(?:potential|power|future|growth|magic|productivity|insights|value)\b/i,
    /\bnext-gen\b/i, /\bwoo+hoo+\b/i, /you(?:'|’| a)?re all set!/i,
  ];
  const placeholderContent = placeholderPatterns.filter(p => p.test(uiCopyText)).map(p => (uiCopyText.match(p) || [''])[0]);

  // ---------- emoji used as UI (text nodes AND ::before/::after) ----------
  // Emoji_Presentation (🚀 ✨ 👋) or any pictograph forced to emoji style with VS16 (⚙️ ✔️).
  // Text-default symbols (↕ → © ™ ✓) are NOT flagged — they render as typographic glyphs.
  const emojiSrc = '\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F';
  const emojiInUI = [];
  for (const el of textEls) {
    if (el.closest('[data-ugc], [contenteditable], textarea, blockquote')) continue;
    const own = [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('');
    const m = own.match(new RegExp(emojiSrc, 'gu'));
    if (m) emojiInUI.push({ el: sel(el), emoji: [...new Set(m)].join(' '), text: snippet(el) });
  }
  for (const el of visible) {
    if (el.closest('[data-ugc], [contenteditable], textarea, blockquote')) continue;
    for (const pseudo of ['::before', '::after']) {
      let content = '';
      try { content = getComputedStyle(el, pseudo)?.content || ''; } catch { continue; }
      if (content && content !== 'none' && content !== 'normal') {
        const m = content.match(new RegExp(emojiSrc, 'gu'));
        if (m && emojiInUI.length < MAX) emojiInUI.push({ el: sel(el) + pseudo, emoji: [...new Set(m)].join(' '), text: content.slice(0, 30) });
      }
    }
  }

  // ---------- theme detection ----------
  const colorScheme = rootEl.dataset.theme === 'dark' || rootEl.classList.contains('dark')
    ? 'dark'
    : rootEl.dataset.theme === 'light' || rootEl.classList.contains('light')
      ? 'light'
      : (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';

  // ---------- side scrollbars & containment ----------
  const forcedColorsActive = typeof matchMedia === 'function' && matchMedia('(forced-colors: active)').matches;
  const matchesScope = (el, scope) => {
    if (!scope || scope === '*') return true;
    if (scope === ':root' && el === rootEl) return true;
    try { return el.matches(scope); } catch { return false; }
  };
  const hasCarouselNav = (el) => Boolean(
    el.getAttribute('role') === 'tablist' ||
    (el.closest && el.closest('[role="tablist"]')) ||
    (el.parentElement && el.parentElement.querySelector('button[aria-label*="prev" i], button[aria-label*="next" i], button[aria-label*="scroll" i], [data-scroll-prev], [data-scroll-next]'))
  );
  const scrollerCandidates = [rootEl, document.body, ...visible].filter((el, idx, arr) => el && arr.indexOf(el) === idx);
  for (const el of scrollerCandidates) {
    const cs = el === rootEl ? rootCs : getComputedStyle(el);
    const isRoot = el === rootEl;
    const vertScrolls = isRoot
      ? rootEl.scrollHeight > vh + 4
      : (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 4;
    const horizScrolls = !isRoot && el !== document.body &&
      (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4 && !hasCarouselNav(el);
    if (!vertScrolls && !horizScrolls) continue;

    if (cs.scrollbarWidth === 'none' || hiddenWebkitScopes.some(s => matchesScope(el, s))) {
      push(a11y.hiddenFunctionalScrollbar, `${isRoot ? 'html' : sel(el)} hides functional scrollbar`);
    }
    if (!isRoot && el !== document.body && vertScrolls && el.tagName !== 'TEXTAREA' &&
        el.getBoundingClientRect().height < vh * 0.96 && cs.overscrollBehaviorY === 'auto') {
      push(a11y.scrollChainingTrap, `${sel(el)} scrolls vertically without overscroll-behavior: contain`);
    }
    if (vertScrolls && !forcedColorsActive) {
      const thumbMatches = styledWebkitThumbScopes.filter(t => !t.isHover && matchesScope(el, t.scope));
      const hasThumbPaint = thumbMatches.some(t => t.alpha === null || t.alpha >= 0.14);
      const lowAlphaThumb = thumbMatches.find(t => t.alpha !== null && t.alpha < 0.14);
      if (lowAlphaThumb) {
        push(a11y.unstyledDarkScrollbar, `${isRoot ? 'html' : sel(el)} ::-webkit-scrollbar-thumb alpha ${lowAlphaThumb.alpha.toFixed(2)} < 0.14`);
      } else if (cs.scrollbarColor && cs.scrollbarColor !== 'auto') {
        const scTok = cs.scrollbarColor.match(colorTokRe);
        const scParsed = scTok ? parseColor(scTok[0]) : null;
        if (scParsed && scParsed.a < 0.14) {
          push(a11y.unstyledDarkScrollbar, `${isRoot ? 'html' : sel(el)} scrollbar-color thumb alpha ${scParsed.a.toFixed(2)} < 0.14`);
        }
      } else if (colorScheme === 'dark' && !cs.colorScheme.includes('dark') && !hasThumbPaint) {
        push(a11y.unstyledDarkScrollbar, `${isRoot ? 'html' : sel(el)} dark-mode scroller lacks color-scheme: dark or themed thumb`);
      }
    }
  }
  const rootGutterPx = window.innerWidth - vw;
  const unzoomed = !window.visualViewport || Math.abs(window.visualViewport.scale - 1) < 0.02;
  if (!forcedColorsActive && unzoomed && vw > 480 && rootEl.scrollHeight > vh + 4 &&
      rootGutterPx >= 12 && rootCs.scrollbarWidth === 'auto' && !hasCustomWebkitScrollbarWidth) {
    push(a11y.chunkyDefaultScrollbar, `html uses ${rootGutterPx}px unstyled OS scrollbar (use slim @supports 8px pill / thin scrollbar)`);
  }

  // ---------- cookies, consent symmetry & third-party embed facades (Area #21) ----------
  for (const ifr of visible.filter(el => el.tagName === 'IFRAME')) {
    const src = (ifr.getAttribute('src') || '').trim();
    if (/(?:youtube\.com|youtube-nocookie\.com|player\.vimeo\.com|google\.com\/maps|maps\.google\.com|open\.spotify\.com|platform\.twitter\.com|instagram\.com\/p\/)/i.test(src)) {
      push(a11y.unconsentedThirdPartyEmbed, `${sel(ifr)} loads third-party iframe (${src.slice(0, 52)}) on load without a two-click facade`);
    }
  }
  const rawBanners = visible.filter(el => {
    if (!['DIV', 'ASIDE', 'SECTION', 'DIALOG', 'FORM'].includes(el.tagName)) return false;
    const tagBlob = [el.id, typeof el.className === 'string' ? el.className : '', el.getAttribute('aria-label') || ''].join(' ');
    return /(?:^|[-_\s])(cookie|consent|gdpr|cmp|privacy[-_ ]?(?:banner|bar|notice))(?:$|[-_\s])/i.test(tagBlob);
  });
  const consentBanners = rawBanners.filter(b => !rawBanners.some(other => other !== b && other.contains(b)));
  for (const b of consentBanners) {
    const br = b.getBoundingClientRect();
    const mainInert = Boolean(document.querySelector('main[inert]'));
    if (mainInert || br.height > vh * (mobile ? 0.35 : 0.50)) {
      push(a11y.cookieWallOrObstruction, `${sel(b)} obstructs ${Math.round((br.height / vh) * 100)}% of viewport${mainInert ? ' and sets <main inert> (cookie wall)' : ''}`);
    }
    const bText = (b.innerText || '').trim();
    if (/by (?:continuing|scrolling|browsing|using this site)[^.]{0,60}(?:agree|consent|accept)/i.test(bText)) {
      push(a11y.cookieWallOrObstruction, `${sel(b)} claims implied scroll/browsing consent (invalid under GDPR/DPDP)`);
    }
    const controls = [...b.querySelectorAll('button, a[href], [role="button"], input[type="button"], input[type="submit"]')].filter(isVisible);
    const acceptBtn = controls.find(c => /\b(accept|agree|allow|got it|i understand|enable all)\b/i.test(accName(c)) && !/\b(reject|decline|refuse|deny|necessary|essential)\b/i.test(accName(c)));
    const rejectBtn = controls.find(c => /\b(reject|decline|refuse|deny|necessary only|essential only|opt[- ]?out|continue without)\b/i.test(accName(c)) || /\b(no thanks)\b/i.test(accName(c)));
    if (acceptBtn && !rejectBtn) {
      push(a11y.asymmetricConsentBanner, `${sel(b)} shows "${snippet(acceptBtn)}" on Layer 1 with no Reject/Necessary-only button (EDPB/CNIL)`);
    } else if (acceptBtn && rejectBtn) {
      if (/\b(i hate|i don'?t care|miss out|stay unprotected|worse experience)\b/i.test(accName(rejectBtn))) {
        push(a11y.cookieWallOrObstruction, `${sel(rejectBtn)} uses confirm-shaming opt-out copy: "${snippet(rejectBtn)}"`);
      }
      const ar = acceptBtn.getBoundingClientRect(), rr = rejectBtn.getBoundingClientRect();
      const acs = getComputedStyle(acceptBtn), rcs = getComputedStyle(rejectBtn);
      const areaRatio = (rr.width * rr.height) / Math.max(1, ar.width * ar.height);
      const afs = parseFloat(acs.fontSize) || 14, rfs = parseFloat(rcs.fontSize) || 14;
      const aBgAlpha = parseColor(acs.backgroundColor)?.a ?? 0;
      const rBgAlpha = parseColor(rcs.backgroundColor)?.a ?? 0;
      const rBorderOk = (parseFloat(rcs.borderTopWidth) || 0) >= 1 && (parseColor(rcs.borderTopColor)?.a ?? 0) >= 0.12;
      if (areaRatio < 0.75 || rr.height < ar.height - 4 || rfs < afs - 1) {
        push(a11y.asymmetricConsentBanner, `${sel(rejectBtn)} (${Math.round(rr.width)}×${Math.round(rr.height)}, ${Math.round(rfs)}px) visually smaller than Accept (${Math.round(ar.width)}×${Math.round(ar.height)}, ${Math.round(afs)}px)`);
      } else if (aBgAlpha >= 0.5 && rBgAlpha < 0.08 && !rBorderOk) {
        push(a11y.asymmetricConsentBanner, `${sel(rejectBtn)} styled as borderless link beside solid Accept button`);
      }
    }
    for (const box of b.querySelectorAll('input[type="checkbox"], [role="checkbox"], [role="switch"]')) {
      const checked = box.checked === true || box.getAttribute('aria-checked') === 'true';
      const locked = box.disabled || box.getAttribute('aria-disabled') === 'true';
      if (checked && !locked) {
        push(a11y.preTickedConsentBoxes, `${sel(box)} optional consent toggle is pre-ticked (Planet49 C-673/17)`);
      }
    }
    const outsideControls = interactive.filter(c => !b.contains(c));
    const hasWithdrawLink = outsideControls.some(c => /\b(cookie settings|cookie preferences|manage cookies|privacy choices|consent preferences)\b/i.test(accName(c)));
    if (!hasWithdrawLink) {
      push(a11y.asymmetricConsentBanner, `${sel(b)} has no persistent "Cookie settings / Privacy choices" withdrawal control in page footer (GDPR Art. 7(3) / DPDP §6(4))`);
    }
  }

  // ---------- score (rough, for comparing passes) ----------
  const n = (m) => m.size;
  const lowContentWarning = textEls.length < 3;
  let penalty = 0;
  penalty += Math.max(0, n(fontSizes) - 6) * 3;
  penalty += Math.max(0, n(fontWeights) - 3) * 3;
  penalty += Math.max(0, n(fontFamilies) - 2) * 4;
  penalty += Math.max(0, n(textColors) - 8) * 1.5;
  penalty += Math.min(20, [...offScale.values()].reduce((a, b) => a + b, 0) * 0.5);
  penalty += Math.max(0, n(radii) - 5) * 2;
  penalty += Math.min(25, contrastFailures.length * 2.5);
  penalty += Math.min(15, smallTargets.length * 1.5);
  penalty += horizontalOverflow ? 15 : 0;
  penalty += Math.min(10, clippedText.length * 2);
  penalty += Math.min(10, smallText.length * 1.5);
  const totalA11y = Object.values(a11y).reduce((a, b) => a + b.length, 0);
  penalty += Math.min(30, totalA11y * 2.5);
  penalty += Math.min(12, placeholderContent.length * 2);
  penalty += Math.min(15, emojiInUI.length * 2);
  penalty += Math.min(8, transitionAll.length * 1 + nestedCards.length * 2);
  penalty += Math.min(8, (perf.lcpLazyLoaded.length + perf.renderBlockingScripts.length + perf.highDprAmbientCanvas.length + perf.fontDisplayMissing.length + perf.oversizedImages.length) * 2 + perf.imagesWithoutDimensions.length);
  const score = lowContentWarning ? null : Math.round(100 * Math.exp(-penalty / 80));

  const bodyPx = parseFloat(getComputedStyle(document.body || document.documentElement).fontSize) || 16;
  const maxH1Px = visible.filter(el => el.tagName === 'H1').reduce((m, el) => Math.max(m, parseFloat(getComputedStyle(el).fontSize) || 0), 0);
  const titleBodyRatio = maxH1Px > 0 && bodyPx > 0 ? +(maxH1Px / bodyPx).toFixed(2) : null;

  return {
    url: location.href,
    viewport: `${vw}×${vh}`,
    colorScheme,
    score,
    ...(lowContentWarning ? { lowContentWarning: 'Fewer than 3 visible text elements; score withheld to prevent empty-page gaming.' } : {}),
    summary: {
      fontSizes: n(fontSizes), fontWeights: n(fontWeights), fontFamilies: n(fontFamilies),
      titleBodyRatio,
      textColors: n(textColors), bgColors: n(bgColors), radii: n(radii), shadows: n(shadows),
      offScaleSpacingValues: n(offScale), contrastFailures: contrastFailures.length,
      contrastUnknownOverImages: contrastUnknown, smallTargets: smallTargets.length,
      horizontalOverflow, clippedText: clippedText.length, smallText: smallText.length,
      longLines: longLines.length, a11yIssues: totalA11y,
      brokenImages: a11y.brokenImages.length,
      placeholderContent: placeholderContent.length, emojiInUI: emojiInUI.length,
      transitionAll: transitionAll.length, nestedCards: nestedCards.length,
      perfIssues: perf.lcpLazyLoaded.length + perf.imagesWithoutDimensions.length + perf.oversizedImages.length + perf.renderBlockingScripts.length + perf.highDprAmbientCanvas.length + perf.fontDisplayMissing.length,
      liveRegions,
    },
    fontSizes: top(fontSizes), fontWeights: top(fontWeights), fontFamilies: top(fontFamilies),
    textColors: top(textColors), bgColors: top(bgColors), radii: top(radii), shadows: top(shadows, 8),
    spacingValues: top(spacing, 25),
    offScaleSpacing: { values: top(offScale), examples: offScaleExamples },
    contrastFailures: contrastFailures.sort((a, b) => a.ratio - b.ratio).slice(0, MAX),
    smallTargets: smallTargets.slice(0, MAX), minTargetUsed: minTarget,
    horizontalOverflow, overflowCulprits,
    clippedText: clippedText.slice(0, MAX), smallText: smallText.slice(0, MAX), longLines: longLines.slice(0, MAX),
    a11y: Object.fromEntries(Object.entries(a11y).map(([k, v]) => [k, v.slice(0, MAX)])),
    perf,
    interaction: { hasLiveRegion: liveRegions > 0, liveRegions, keyShortcutsCount: keyShortcutEls.length, keyShortcuts: keyShortcutEls },
    placeholderContent, emojiInUI: emojiInUI.slice(0, MAX),
    transitionAll, nestedCards,
  };
})();
