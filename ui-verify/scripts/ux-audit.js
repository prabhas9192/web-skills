// ux-audit.js — in-page UX behaviour checks that complement ui-audit.js.
// Self-contained (no dependencies); evaluate in the page like ui-audit.js. Returns { uxIssues, ux }.
// Kept in a separate file so ui-audit.js and this file can evolve independently.
// Heuristic and deliberately narrow; anything that needs runtime proof is phrased as "verify".
(() => {
  const MAX = 15;
  const vh = document.documentElement.clientHeight || window.innerHeight;
  const isVisible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  };
  const sel = (el) => {
    const parts = []; let cur = el;
    for (let i = 0; cur && cur.nodeType === 1 && i < 4; i++) {
      let s = cur.tagName.toLowerCase();
      if (cur.id) { parts.unshift(s + '#' + cur.id); break; }
      const cls = (typeof cur.className === 'string' ? cur.className : '').trim().split(/\s+/).filter(c => c && c.length < 30).slice(0, 2);
      if (cls.length) s += '.' + cls.join('.');
      parts.unshift(s); cur = cur.parentElement;
    }
    return parts.join(' > ');
  };
  const accName = (el) => (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ');
  const push = (arr, v) => { if (arr.length < MAX) arr.push(v); };
  const interactive = [...document.querySelectorAll('a[href], button, input[type=submit], input[type=button], [role=button], [role=link]')].filter(isVisible);

  const ux = {
    breadcrumbsMissing: [], longFormNoErrorSummary: [], unsavedChangesUnguarded: [], longTableNoStickyHeader: [],
    singleKeyShortcuts: [], unhandledNetworkErrors: [], cookieListMissing: [], ageSelfDeclarationOnly: [],
    confirmshaming: [], permissionPromptOnLoad: [], vagueActionLabels: [],
  };
  const inlineJs = [...document.querySelectorAll('script:not([src])')].map(s => s.textContent || '').join('\n');
  const hasExternalJs = document.querySelectorAll('script[src]').length > 0;
  const pageText = document.body ? (document.body.innerText || '') : '';
  const isHttp = /^https?:$/.test(location.protocol);

  // Breadcrumbs on deep pages (live sites only; file:// paths are meaningless)
  if (isHttp) {
    const depth = location.pathname.split('/').filter(Boolean).length;
    const hasCrumbs = document.querySelector('nav[aria-label*="readcrumb" i], [itemtype*="BreadcrumbList"], ol.breadcrumb, .breadcrumbs, .breadcrumb');
    if (depth >= 3 && !hasCrumbs) push(ux.breadcrumbsMissing, `page is ${depth} levels deep (${location.pathname}) with no breadcrumb navigation`);
  }

  // Long forms: error summary / live region wiring, and unsaved-changes guard
  const liveOrAlert = document.querySelector('[role="alert"], [aria-live="assertive"], [aria-live="polite"], [role="status"], .error-summary, [data-error-summary]');
  const guarded = /beforeunload|onbeforeunload|useBlocker|usePrompt|routeChangeStart|onBeforeRouteLeave/.test(inlineJs) || typeof window.onbeforeunload === 'function';
  for (const form of document.querySelectorAll('form')) {
    if (!isVisible(form)) continue;
    const fields = [...form.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]), select, textarea')].filter(isVisible);
    if (fields.length >= 6 && !liveOrAlert && !form.querySelector('[aria-describedby]'))
      push(ux.longFormNoErrorSummary, `${sel(form)} has ${fields.length} fields but no error summary, live region, or aria-describedby error wiring`);
    const typed = fields.filter(f => f.tagName === 'TEXTAREA' || /^(text|email|tel|url|number|)$/i.test(f.getAttribute('type') || ''));
    if ((typed.length >= 4 || form.querySelector('textarea')) && !guarded && !hasExternalJs)
      push(ux.unsavedChangesUnguarded, `${sel(form)} collects ${typed.length} typed field(s) with no beforeunload / route-leave guard — verify drafts aren't lost on navigation`);
  }

  // Long tables without a sticky header (sort semantics are checked in ui-audit.js)
  for (const t of document.querySelectorAll('table')) {
    if (!isVisible(t)) continue;
    const rows = t.querySelectorAll('tbody tr').length;
    if (rows <= 15 || t.getBoundingClientRect().height <= vh) continue;
    const heads = [...t.querySelectorAll('thead, thead th, tr:first-child th')];
    if (heads.length && !heads.some(h => getComputedStyle(h).position === 'sticky'))
      push(ux.longTableNoStickyHeader, `${sel(t)} has ${rows} rows taller than the viewport without a sticky header`);
  }

  // Single-character shortcuts need an off/remap switch (WCAG 2.1.4)
  const singleKeyAttr = [...document.querySelectorAll('[aria-keyshortcuts]')].map(e => (e.getAttribute('aria-keyshortcuts') || '').trim()).filter(k => /^[^\s+]$/.test(k));
  const singleKeyJs = /\.key\s*===?\s*['"][a-z0-9\/?.,]['"]/i.test(inlineJs) && !/(ctrlKey|metaKey|altKey)/.test(inlineJs);
  const hasShortcutToggle = /(keyboard )?shortcuts?\b[^.\n]{0,40}\b(off|disable|turn off|settings|remap)|disable shortcuts|character key shortcuts/i.test(pageText) || document.querySelector('[data-shortcuts-toggle], #shortcuts-toggle');
  if ((singleKeyAttr.length || singleKeyJs) && !hasShortcutToggle)
    push(ux.singleKeyShortcuts, `single-character shortcuts (${singleKeyAttr.slice(0, 4).join(', ') || 'in inline script'}) with no visible way to turn them off or remap (WCAG 2.1.4)`);

  // Network calls without error handling (inline scripts only)
  const fetchCalls = (inlineJs.match(/\bfetch\s*\(/g) || []).length;
  if (fetchCalls && !/\.catch\s*\(|try\s*\{|onerror|navigator\.onLine|['"]offline['"]/.test(inlineJs))
    push(ux.unhandledNetworkErrors, `${fetchCalls} fetch() call(s) with no catch / try / offline handling — failures will be silent`);

  // Consent banner without a cookie policy / list link anywhere
  const banner = [...document.querySelectorAll('div, aside, section, dialog, form')].find(el => isVisible(el) && /(?:^|[-_\s])(cookie|consent|gdpr|cmp)(?:$|[-_\s])/i.test([el.id, typeof el.className === 'string' ? el.className : '', el.getAttribute('aria-label') || ''].join(' ')));
  if (banner && !interactive.some(c => /cookie (policy|list|notice|declaration)|cookies we use|privacy (policy|notice)/i.test(accName(c) + ' ' + (c.getAttribute('href') || ''))))
    push(ux.cookieListMissing, 'consent banner present but no link to a cookie policy / cookie list explaining each cookie and its purpose');

  // Age gate that is a self-declaration click only
  if (/\b(are you (over|at least) (13|16|18|21)\b|i am (over |at least )?(13|16|18|21)\+?( years)?( old)?\b|confirm (that )?you are (over|at least) \d\d)/i.test(pageText) && !document.querySelector('input[autocomplete^="bday"], input[name*="birth" i], input[name*="dob" i]'))
    push(ux.ageSelfDeclarationOnly, 'age gate is a self-declaration click — where law requires age or parental verification (children\'s data, alcohol, gambling) use date of birth or a stronger check');

  // Confirm-shaming anywhere (cookie-banner variant is in ui-audit.js)
  for (const c of interactive) {
    const t = accName(c);
    if (/\bno thanks,? i (don'?t|do not) (want|like|care)|i('d| would) rather (pay|miss|stay)|i prefer (paying|missing|not saving)|i hate (saving|deals|money)|i don'?t want to (save|be|get|grow|improve|learn)/i.test(t))
      push(ux.confirmshaming, `${sel(c)} uses confirm-shaming decline copy: "${t.slice(0, 60)}"`);
  }

  // Permission prompts fired on load instead of after a user action
  for (const api of ['Notification.requestPermission', 'pushManager.subscribe', 'geolocation.getCurrentPosition', 'geolocation.watchPosition']) {
    let i = inlineJs.indexOf(api);
    while (i >= 0) {
      const before = inlineJs.slice(Math.max(0, i - 400), i);
      if (!/addEventListener\(\s*['"](click|submit|change)['"]|onclick|onClick|onsubmit|onSubmit/.test(before)) {
        push(ux.permissionPromptOnLoad, `${api}() appears to run on page load — ask only after a user action that makes the value obvious`); break;
      }
      i = inlineJs.indexOf(api, i + api.length);
    }
  }

  // Vague action labels on buttons (outside dialogs and cookie banners)
  for (const c of interactive.filter(el => el.tagName === 'BUTTON' || el.type === 'submit' || el.getAttribute('role') === 'button')) {
    const t = accName(c);
    if (/^(submit|ok|okay|click here|go|send it|yes|no|continue)$/i.test(t) && !c.closest('[role="dialog"], dialog, [class*="cookie" i], [id*="cookie" i], [class*="consent" i]'))
      push(ux.vagueActionLabels, `${sel(c)} labelled "${t}" — name the action ("Create invoice", "Send message")`);
  }

  const uxIssues = Object.values(ux).reduce((a, b) => a + b.length, 0);
  return { uxIssues, ux };
})();
