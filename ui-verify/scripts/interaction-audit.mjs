#!/usr/bin/env node
// interaction-audit.mjs — Exhaustive Headless Chrome State-Delta Interaction Crawler (Track B #6–#9).
// Clicks every enabled button/link/tab/toggle, verifies observable state deltas (zero dead clicks),
// checks <dialog>/menu Escape close, tests Baymard form validation timing & input preservation on error,
// checks broken #hash links, and verifies browser Back-button (popstate) safety.
//
// Usage:
//   node interaction-audit.mjs <file.html | http://...> [--max-controls 80] [--json <report.json>] [--strict]

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`interaction-audit.mjs — Exhaustive click-everything & form/history auditor

Usage:
  node interaction-audit.mjs <path-or-url> [--max-controls 80] [--json <report.json>] [--strict]`);
  process.exit(0);
}

const opt = (name, def = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};
const strict = args.includes('--strict');
const maxControls = Math.max(1, parseInt(opt('max-controls', '80'), 10) || 80);
const jsonPath = opt('json', null);
const targetArg = args.find((a, i) => !a.startsWith('--') && !['--max-controls', '--json', '--chrome'].includes(args[i - 1]));
if (!targetArg) {
  console.error('Error: Provide a target HTML file or URL.');
  process.exit(1);
}
const targetUrl = /^https?:\/\/|^file:\/\//i.test(targetArg) ? targetArg : pathToFileURL(path.resolve(targetArg)).href;

function findChrome() {
  const explicit = opt('chrome', null);
  if (explicit) return explicit;
  for (const c of [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)) {
    if (fs.existsSync(c)) return c;
  }
  return 'google-chrome';
}

function connectWs(wsUrl) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const socket = net.createConnection({ host: u.hostname, port: Number(u.port) || 80 });
    const key = randomBytes(16).toString('base64');
    let upgraded = false;
    let buf = Buffer.alloc(0);
    const listeners = new Set();

    const sendFrame = (opcode, dataBuf) => {
      const len = dataBuf.length;
      const mask = randomBytes(4);
      let hdr;
      if (len < 126) hdr = Buffer.from([0x80 | opcode, 0x80 | len]);
      else if (len < 65536) { hdr = Buffer.alloc(4); hdr[0] = 0x80 | opcode; hdr[1] = 0x80 | 126; hdr.writeUInt16BE(len, 2); }
      else { hdr = Buffer.alloc(10); hdr[0] = 0x80 | opcode; hdr[1] = 0x80 | 127; hdr.writeBigUInt64BE(BigInt(len), 2); }
      const masked = Buffer.from(dataBuf);
      for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i % 4];
      socket.write(Buffer.concat([hdr, mask, masked]));
    };

    socket.on('error', reject);
    socket.on('connect', () => {
      socket.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\nHost: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
      );
    });
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx < 0) return;
        upgraded = true;
        buf = buf.subarray(idx + 4);
        resolve({
          send: (s) => sendFrame(0x1, Buffer.from(s, 'utf8')),
          onMsg: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
          close: () => socket.destroy(),
        });
      }
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (opcode === 0x8) { socket.end(); return; }
        if (opcode === 0x9) { sendFrame(0xA, payload); continue; }
        const text = payload.toString('utf8');
        for (const fn of listeners) fn(text);
      }
    });
  });
}

async function run() {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ix-audit-'));
  const proc = spawn(findChrome(), [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--remote-debugging-port=0', `--user-data-dir=${userData}`, '--window-size=1440,900', 'about:blank',
  ]);

  let ws;
  try {
    const browserWsUrl = await new Promise((res, rej) => {
      proc.stderr.on('data', (d) => {
        const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) res(m[1]);
      });
      setTimeout(() => rej(new Error('Chrome startup timeout')), 10000);
    });
    const port = new URL(browserWsUrl).port;
    const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    ws = await connectWs(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);

    let seq = 1;
    const events = new Set();
    const pending = new Map();
    ws.onMsg((raw) => {
      const msg = JSON.parse(raw);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if (msg.method) {
        for (const fn of events) fn(msg);
      }
    });
    const send = (method, params = {}) => new Promise((res, rej) => {
      const id = seq++;
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const pressKey = async (key, code, vk) => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    const runtimeErrors = [];
    let networkDispatches = 0;
    events.add((msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const ex = msg.params.exceptionDetails;
        runtimeErrors.push(ex.exception?.description || ex.text || 'Uncaught exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        runtimeErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
      } else if (msg.method === 'Network.requestWillBeSent') {
        networkDispatches++;
      }
    });

    const loaded = new Promise((res) => {
      const h = (m) => { if (m.method === 'Page.loadEventFired') { events.delete(h); res(); } };
      events.add(h);
    });
    await send('Page.navigate', { url: targetUrl });
    await loaded;
    await new Promise((r) => setTimeout(r, 350));

    // Install State-Delta Instrumentation Harness
    await send('Runtime.evaluate', {
      expression: `(() => {
        const ix = { mutations: 0, sideEffects: 0, historyPushes: 0, historyReplaces: 0, interceptedNavs: [] };
        window.__ix = ix;
        const mo = new MutationObserver((list) => { ix.mutations += list.length; });
        mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });

        window.open = (url) => { ix.sideEffects++; ix.interceptedNavs.push(String(url || '')); return null; };
        window.print = () => { ix.sideEffects++; };
        if (navigator.clipboard) {
          navigator.clipboard.writeText = async () => { ix.sideEffects++; };
        } else {
          navigator.clipboard = { writeText: async () => { ix.sideEffects++; } };
        }
        const origInputClick = HTMLInputElement.prototype.click;
        HTMLInputElement.prototype.click = function(...a) {
          if (this.type === 'file') { ix.sideEffects++; return; }
          return origInputClick.apply(this, a);
        };
        const origPush = history.pushState.bind(history);
        history.pushState = function(...a) { ix.sideEffects++; ix.historyPushes++; return origPush(...a); };
        const origReplace = history.replaceState.bind(history);
        history.replaceState = function(...a) { ix.sideEffects++; ix.historyReplaces++; return origReplace(...a); };

        // Intercept external/download/mailto/tel/blank anchor navigations so we stay on page while verifying valid hrefs
        document.addEventListener('click', (e) => {
          const a = e.target.closest && e.target.closest('a[href]');
          if (!a) return;
          const raw = (a.getAttribute('href') || '').trim();
          if (!raw || raw === '#' || /^javascript:/i.test(raw)) return;
          if (a.hasAttribute('download') || a.target === '_blank' || /^(?:mailto:|tel:|blob:|data:)/i.test(raw)) {
            e.preventDefault();
            ix.sideEffects++;
            ix.interceptedNavs.push(raw);
            return;
          }
          if (!raw.startsWith('#')) {
            e.preventDefault();
            ix.sideEffects++;
            ix.interceptedNavs.push(raw);
          }
        }, true);
      })()`,
    });

    // Phase 1: Check broken #hash links + enumerate enabled controls (inactive siblings ordered before active ones)
    const prep = (await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const sel = (el) => {
          let s = el.tagName.toLowerCase();
          if (el.id) return s + '#' + el.id;
          const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\\s+/).filter(Boolean).slice(0, 2);
          if (cls.length) s += '.' + cls.join('.');
          const txt = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 28);
          return txt ? s + ' "' + txt + '"' : s;
        };
        const vis = (el) => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
          if (el.closest('[inert], dialog:not([open]), [hidden]')) return false;
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1;
        };

        const brokenHashLinks = [];
        for (const a of document.querySelectorAll('a[href^="#"]')) {
          if (!vis(a)) continue;
          const h = a.getAttribute('href');
          if (h && h.length > 1) {
            const id = decodeURIComponent(h.slice(1));
            if (id !== 'top' && !document.getElementById(id) && !document.querySelector('[name="' + CSS.escape(id) + '"]')) {
              brokenHashLinks.push(sel(a) + ' -> missing ' + h);
            }
          }
        }

        const rawCands = [...document.querySelectorAll(
          'button:not(:disabled):not([aria-disabled="true"]), a[href], summary, [role="button"]:not([aria-disabled="true"]), [role="tab"]:not([aria-disabled="true"]), [role="switch"]:not([aria-disabled="true"])'
        )].filter((el) => {
          if (!vis(el)) return false;
          if (el.tagName === 'BUTTON' && el.type === 'submit' && el.closest('form')) return false;
          return true;
        });

        // Sort already-selected segmented/tab buttons after their unselected siblings so clicking inactive first makes active testable too
        const isAlreadySelected = (el) => el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'page';
        const ordered = [
          ...rawCands.filter((el) => !isAlreadySelected(el)),
          ...rawCands.filter((el) => isAlreadySelected(el)),
        ].slice(0, ${maxControls});

        window.__ixControls = ordered;
        window.__ixSel = sel;
        window.__ixVis = vis;
        return { count: ordered.length, brokenHashLinks };
      })()`,
    })).result.value;

    const deadClicks = [];
    const brokenDialogEsc = [];
    const stuckNavLinks = [];
    let controlsClicked = 0;

    // Phase 2: Click every control & assert State Delta > 0
    for (let i = 0; i < prep.count; i++) {
      const netBefore = networkDispatches;
      const stepRes = (await send('Runtime.evaluate', {
        returnByValue: true,
        awaitPromise: true,
        expression: `(async () => {
          const el = window.__ixControls[${i}];
          if (!el || !document.contains(el) || !window.__ixVis(el) || el.disabled || el.getAttribute('aria-disabled') === 'true') {
            return { skipped: true };
          }
          const label = window.__ixSel(el);
          const isNavActive = (n) => Boolean(
            n.getAttribute('aria-current') || n.classList.contains('active') ||
            n.classList.contains('is-active') || n.getAttribute('data-active') === 'true'
          );
          const nav = el.closest && el.closest('nav');
          const navHref = el.tagName === 'A' ? (el.getAttribute('href') || '').trim() : '';
          const navLinks = nav ? [...nav.querySelectorAll('a[href^="#"]')].filter((a) => window.__ixVis(a)) : [];
          const preActiveNav = (nav && navHref.startsWith('#') && navHref.length > 1 && navLinks.length > 1 && !isNavActive(el))
            ? navLinks.find((a) => a !== el && isNavActive(a))
            : null;
          // Check valid same-page hash link whose target is already at current scroll offset
          let validSamePageHash = false;
          if (el.tagName === 'A') {
            const h = (el.getAttribute('href') || '').trim();
            if (h.startsWith('#') && h.length > 1) {
              const id = decodeURIComponent(h.slice(1));
              if (id === 'top' || document.getElementById(id)) validSamePageHash = true;
            }
          }
          // Check radio-style single-option or already-active sole button
          const snap = () => ({
            mut: window.__ix.mutations,
            fx: window.__ix.sideEffects,
            y: Math.round(window.scrollY),
            url: location.href,
            dlgs: document.querySelectorAll('dialog[open]').length,
            active: document.activeElement ? document.activeElement.tagName + '#' + (document.activeElement.id || '') : '',
            aria: [el.getAttribute('aria-expanded'), el.getAttribute('aria-pressed'), el.getAttribute('aria-selected'), el.getAttribute('aria-checked'), el.textContent].join('|'),
          });

          const pre = snap();
          el.click();
          await new Promise((r) => setTimeout(r, 75));
          const post = snap();

          const stuckNav = Boolean(preActiveNav && (!isNavActive(el) || isNavActive(preActiveNav)));

          const delta =
            post.mut > pre.mut ||
            post.fx > pre.fx ||
            post.y !== pre.y ||
            post.url !== pre.url ||
            post.dlgs !== pre.dlgs ||
            post.aria !== pre.aria ||
            (post.active !== pre.active && document.activeElement !== el && document.activeElement !== document.body) ||
            validSamePageHash;

          const openDlg = document.querySelector('dialog[open]');
          const openMenu = Boolean(document.querySelector('[role="menu"]:not([hidden]), [role="listbox"]:not([hidden]), nav [aria-expanded="true"]'));
          return {
            skipped: false,
            label,
            delta,
            stuckNav: stuckNav ? (label + ' left active state stuck on ' + window.__ixSel(preActiveNav)) : null,
            openedDlgId: openDlg ? (openDlg.id || 'dialog') : null,
            openMenu,
          };
        })()`,
      })).result.value;

      if (stepRes.skipped) continue;
      controlsClicked++;
      const hadNet = networkDispatches > netBefore;
      if (!stepRes.delta && !hadNet) {
        deadClicks.push(stepRes.label);
      }
      if (stepRes.stuckNav) {
        stuckNavLinks.push(stepRes.stuckNav);
      }

      if (stepRes.openedDlgId || stepRes.openMenu) {
        await pressKey('Escape', 'Escape', 27);
        await new Promise((r) => setTimeout(r, 75));
        if (stepRes.openedDlgId) {
          const stillOpen = (await send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => { const d = document.querySelector('dialog[open]'); if (!d) return false; d.close(); return true; })()`,
          })).result.value;
          if (stillOpen) brokenDialogEsc.push(`#${stepRes.openedDlgId} (opened by ${stepRes.label})`);
        }
      }
    }

    // Phase 3: Forms — Baymard premature 1st-keystroke error check + input preservation on failed submit
    const formAudit = (await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const prematureKeystrokeErrors = [];
        const destroyedFormInputs = [];
        const unvalidatedForms = [];
        let formsTested = 0;

        for (const f of document.querySelectorAll('form')) {
          const r = f.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || f.closest('dialog:not([open]), [hidden]')) continue;
          const reqFields = [...f.querySelectorAll('input[required], textarea[required], select[required], [aria-required="true"]')];
          if (!reqFields.length) continue;
          formsTested++;

          const allInputs = [...f.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select')];
          const saved = allInputs.map((el) => [el, el.value]);

          // 3a. Check premature error on 1st keystroke before blur/submit (on every text/email/tel required field)
          for (const fld of reqFields.filter((el) => el.tagName === 'INPUT' && ['email', 'text', 'tel'].includes(el.type))) {
            fld.value = '';
            fld.setAttribute('aria-invalid', 'false');
            f.querySelectorAll('.field-err, .error').forEach((e) => { e.hidden = true; });
            fld.focus();
            fld.value = 'a';
            fld.dispatchEvent(new Event('input', { bubbles: true }));
            const errRefId = (fld.getAttribute('aria-describedby') || '').trim();
            const ownErrEl = errRefId ? errRefId.split(/\s+/).map((id) => document.getElementById(id)).find((e) => e && !e.hidden && (e.innerText || '').trim()) : null;
            const fieldBoxErr = fld.closest('.field, .form-group, label')?.querySelector('.field-err:not([hidden]), .error:not([hidden])');
            const premature = fld.getAttribute('aria-invalid') === 'true' || Boolean(ownErrEl || fieldBoxErr);
            if (premature) prematureKeystrokeErrors.push(window.__ixSel(fld) + ' showed error on 1st keystroke before blur');
            fld.value = '';
            fld.setAttribute('aria-invalid', 'false');
            f.querySelectorAll('.field-err, .error').forEach((e) => { e.hidden = true; });
          }

          // 3b. Fill valid text field + leave another required/email field invalid -> submit -> verify valid field NOT wiped
          allInputs.forEach((el) => { el.value = ''; });
          const textField = allInputs.find((el) => (el.tagName === 'INPUT' && el.type === 'text') || el.tagName === 'TEXTAREA');
          const invalidTarget = reqFields.find((el) => el !== textField) || reqFields[0];
          if (textField && textField !== invalidTarget) textField.value = 'Priya Ramanathan';
          if (invalidTarget.type === 'email') invalidTarget.value = 'incomplete-email';
          else invalidTarget.value = '';

          const guard = (e) => { if (!e.defaultPrevented) e.preventDefault(); };
          window.addEventListener('submit', guard, { once: true });
          let blockedInvalid = false;
          if (!f.noValidate && typeof f.checkValidity === 'function' && !f.checkValidity()) {
            blockedInvalid = true;
          } else {
            const ev = new Event('submit', { bubbles: true, cancelable: true });
            const notCancelled = f.dispatchEvent(ev);
            blockedInvalid = Boolean(
              !notCancelled ||
              f.querySelector('[aria-invalid="true"], .input-invalid, .field-err:not([hidden]), .error:not([hidden]), [role="alert"]:not([hidden])')
            );
          }
          window.removeEventListener('submit', guard);

          if (!blockedInvalid) unvalidatedForms.push('form#' + (f.id || 'unnamed'));
          const visibleErrs = [...f.querySelectorAll('.field-err:not([hidden]), .error:not([hidden]), [role="alert"]:not([hidden])')];
          for (const errEl of visibleErrs) {
            const msg = (errEl.innerText || errEl.textContent || '').trim();
            if (msg.length < 8 || /^(error|invalid|required)[.!]?$/i.test(msg)) {
              unvalidatedForms.push('form#' + (f.id || 'unnamed') + ' renders vague validation message "' + msg + '"');
            }
          }
          if (textField && textField !== invalidTarget && textField.value !== 'Priya Ramanathan') {
            destroyedFormInputs.push('form#' + (f.id || 'unnamed') + ' wiped user input on validation failure');
          }

          saved.forEach(([el, val]) => { el.value = val; el.removeAttribute('aria-invalid'); el.classList.remove('input-invalid'); });
          f.querySelectorAll('.field-err, .error').forEach((e) => { e.hidden = true; });
        }
        return { formsTested, prematureKeystrokeErrors, destroyedFormInputs, unvalidatedForms };
      })()`,
    })).result.value;

    // Phase 4: Back-Button / History Traversal Check
    const historyCheck = (await send('Runtime.evaluate', {
      returnByValue: true,
      awaitPromise: true,
      expression: `(async () => {
        const before = location.href;
        const base = before.split('#')[0];
        history.pushState({ __ixTest: 1 }, '', base + '#__ix_step');
        const pushed = location.href;
        history.back();
        await new Promise((r) => setTimeout(r, 90));
        return { backRestoredUrl: location.href === before && pushed !== before, appPushesObserved: window.__ix.historyPushes };
      })()`,
    })).result.value;

    const totalIssues =
      deadClicks.length +
      stuckNavLinks.length +
      prep.brokenHashLinks.length +
      brokenDialogEsc.length +
      formAudit.prematureKeystrokeErrors.length +
      formAudit.destroyedFormInputs.length +
      formAudit.unvalidatedForms.length +
      (historyCheck.backRestoredUrl ? 0 : 1) +
      runtimeErrors.length;

    const penalty =
      deadClicks.length * 8 +
      stuckNavLinks.length * 8 +
      prep.brokenHashLinks.length * 6 +
      brokenDialogEsc.length * 8 +
      formAudit.prematureKeystrokeErrors.length * 5 +
      formAudit.destroyedFormInputs.length * 12 +
      formAudit.unvalidatedForms.length * 10 +
      runtimeErrors.length * 10;
    const score = Math.round(100 * Math.exp(-penalty / 60));

    const report = {
      target: targetUrl,
      score,
      controlsClicked,
      formsTested: formAudit.formsTested,
      backButtonOk: historyCheck.backRestoredUrl,
      summary: {
        totalIssues,
        deadClicks: deadClicks.length,
        stuckNavLinks: stuckNavLinks.length,
        brokenHashLinks: prep.brokenHashLinks.length,
        brokenDialogEsc: brokenDialogEsc.length,
        prematureKeystrokeErrors: formAudit.prematureKeystrokeErrors.length,
        destroyedFormInputs: formAudit.destroyedFormInputs.length,
        unvalidatedForms: formAudit.unvalidatedForms.length,
        runtimeErrors: runtimeErrors.length,
      },
      findings: {
        deadClicks,
        stuckNavLinks,
        brokenHashLinks: prep.brokenHashLinks,
        brokenDialogEsc,
        prematureKeystrokeErrors: formAudit.prematureKeystrokeErrors,
        destroyedFormInputs: formAudit.destroyedFormInputs,
        unvalidatedForms: formAudit.unvalidatedForms,
        runtimeErrors,
      },
    };

    if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify(report, null, 2));

    console.log(
      `[interaction-audit] ${path.basename(targetArg)} | score=${score} clicked=${controlsClicked} forms=${formAudit.formsTested} ` +
      `deadClicks=${deadClicks.length} stuckNav=${stuckNavLinks.length} brokenHash=${prep.brokenHashLinks.length} dlgEsc=${brokenDialogEsc.length} ` +
      `prematureVal=${formAudit.prematureKeystrokeErrors.length} wipedInput=${formAudit.destroyedFormInputs.length} ` +
      `backOk=${historyCheck.backRestoredUrl} jsErr=${runtimeErrors.length}`
    );
    for (const [k, arr] of Object.entries(report.findings)) {
      for (const item of arr.slice(0, 6)) console.log(`  ! [${k}] ${item}`);
    }

    ws.close();
    proc.kill('SIGKILL');
    await new Promise((r) => proc.once('exit', r));
    await new Promise((r) => setTimeout(r, 80));
    spawnSync('rm', ['-rf', userData]);

    if (strict && totalIssues > 0) process.exit(1);
    process.exit(0);
  } catch (err) {
    if (ws) ws.close();
    proc.kill('SIGKILL');
    await new Promise((r) => proc.once('exit', r));
    await new Promise((r) => setTimeout(r, 80));
    spawnSync('rm', ['-rf', userData]);
    throw err;
  }
}

run().catch((e) => {
  console.error('interaction-audit error:', e.message);
  process.exit(1);
});
