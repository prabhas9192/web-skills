#!/usr/bin/env node
// audit-run.mjs — Zero-dependency Headless Chrome CDP runner for ui-audit.js.
// Works on plain Node 18+ (uses built-in node:net + node:crypto RFC 6455 client — no npm packages or flags).
// Uses Emulation.setDeviceMetricsOverride so 320px & 375px viewports are exact (never clamped by Linux Chrome).
//
// Usage:
//   node audit-run.mjs <file.html | http://...> [--widths 1440,375,320] [--themes light,dark]
//                      [--screenshots <dir>] [--json <report.json>] [--smoke] [--strict] [--chrome <path>]

import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`audit-run.mjs — Turnkey multi-viewport + dark-mode browser runner for ui-audit.js

Usage:
  node audit-run.mjs <path-or-url> [options]

Options:
  --widths <list>        Comma-separated widths (default 1440,375,320)
  --themes <list>        Comma-separated themes: light,dark (default light,dark)
  --screenshots <dir>    Save <width>-<theme>.png screenshots to <dir>
  --json <file>          Write full multi-run JSON report to <file>
  --smoke                Run keyboard Tab/Esc check + report uncaught console/network errors
  --strict               Exit with code 1 if any run has contrast/overflow/a11y/perf/emoji/console errors
  --chrome <path>        Explicit path to Chrome/Chromium binary
  --help, -h             Show this help`);
  process.exit(0);
}

const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};
const hasFlag = (name) => args.includes('--' + name);

const targetArg = args.find((a) => !a.startsWith('--') && !args.some((prev, idx) => prev.startsWith('--') && ['--widths', '--themes', '--screenshots', '--json', '--chrome'].includes(prev) && args[idx + 1] === a));
if (!targetArg) {
  console.error('Error: Provide a target HTML file path or http(s) URL.');
  process.exit(1);
}
const targetUrl = /^https?:\/\/|^file:\/\//i.test(targetArg) ? targetArg : pathToFileURL(path.resolve(targetArg)).href;

const widths = opt('widths', '1440,375,320').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => n > 0);
const themes = opt('themes', 'light,dark').split(',').map((s) => s.trim()).filter((t) => t === 'light' || t === 'dark');
const screenshotDir = opt('screenshots', null);
const jsonPath = opt('json', null);
const runSmoke = hasFlag('smoke');
const strict = hasFlag('strict');

if (screenshotDir) mkdirSync(screenshotDir, { recursive: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const auditSrc = readFileSync(path.join(__dirname, 'ui-audit.js'), 'utf8');
const uxPath = path.join(__dirname, 'ux-audit.js');
const uxSrc = existsSync(uxPath) ? readFileSync(uxPath, 'utf8') : null;

function findChrome() {
  const explicit = opt('chrome', null);
  if (explicit) return explicit;
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return c;
  return 'google-chrome';
}

// Minimal RFC 6455 WebSocket client over node:net (supports unmasked server frames up to 64-bit payload length)
function connectWs(wsUrl) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const socket = net.createConnection({ host: u.hostname, port: Number(u.port) || 80 });
    const key = randomBytes(16).toString('base64');
    let upgraded = false;
    let buf = Buffer.alloc(0);
    const listeners = new Set();

    socket.on('error', reject);
    socket.on('connect', () => {
      socket.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
        `Host: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
      );
    });

    const parseFrames = () => {
      while (buf.length >= 2) {
        const fin = (buf[0] & 0x80) !== 0;
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (buf.length < offset + maskLen + len) return;
        let payload = buf.subarray(offset + maskLen, offset + maskLen + len);
        if (masked) {
          const m = buf.subarray(offset, offset + 4);
          payload = Buffer.from(payload);
          for (let i = 0; i < payload.length; i++) payload[i] ^= m[i % 4];
        }
        buf = buf.subarray(offset + maskLen + len);
        if (opcode === 0x8) { socket.end(); return; }
        if (opcode === 0x9) { sendFrame(0xA, payload); continue; } // Pong
        if (fin && (opcode === 0x1 || opcode === 0x0)) {
          const text = payload.toString('utf8');
          for (const fn of listeners) fn(text);
        }
      }
    };

    const sendFrame = (opcode, dataBuf) => {
      const len = dataBuf.length;
      const mask = randomBytes(4);
      let hdr;
      if (len < 126) {
        hdr = Buffer.alloc(2);
        hdr[0] = 0x80 | opcode;
        hdr[1] = 0x80 | len;
      } else if (len < 65536) {
        hdr = Buffer.alloc(4);
        hdr[0] = 0x80 | opcode;
        hdr[1] = 0x80 | 126;
        hdr.writeUInt16BE(len, 2);
      } else {
        hdr = Buffer.alloc(10);
        hdr[0] = 0x80 | opcode;
        hdr[1] = 0x80 | 127;
        hdr.writeBigUInt64BE(BigInt(len), 2);
      }
      const masked = Buffer.from(dataBuf);
      for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i % 4];
      socket.write(Buffer.concat([hdr, mask, masked]));
    };

    let fragChunks = [];
    const onRawFrame = (data) => {
      buf = Buffer.concat([buf, data]);
      if (!upgraded) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        const head = buf.subarray(0, idx).toString('utf8');
        const expected = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
        if (!head.includes(expected)) { reject(new Error('WebSocket handshake failed')); return; }
        upgraded = true;
        buf = buf.subarray(idx + 4);
        resolve({
          sendText: (str) => sendFrame(0x1, Buffer.from(str, 'utf8')),
          onMessage: (fn) => listeners.add(fn),
          offMessage: (fn) => listeners.delete(fn),
          close: () => { try { sendFrame(0x8, Buffer.alloc(0)); } catch {} socket.destroy(); },
        });
      }
      // Handle multi-frame text continuations cleanly
      while (buf.length >= 2) {
        const fin = (buf[0] & 0x80) !== 0;
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let offset = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); offset = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); offset = 10; }
        const maskLen = masked ? 4 : 0;
        if (buf.length < offset + maskLen + len) return;
        const payload = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + len));
        buf = buf.subarray(offset + maskLen + len);
        if (opcode === 0x8) { socket.end(); return; }
        if (opcode === 0x9) { sendFrame(0xA, payload); continue; }
        if (opcode === 0x1) fragChunks = [payload];
        else if (opcode === 0x0) fragChunks.push(payload);
        if (fin && (opcode === 0x1 || opcode === 0x0)) {
          const text = Buffer.concat(fragChunks).toString('utf8');
          fragChunks = [];
          for (const fn of listeners) fn(text);
        }
      }
    };
    socket.on('data', onRawFrame);
  });
}

async function run() {
  const chromeBin = findChrome();
  const proc = spawn(chromeBin, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=0', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  const wsRoot = await new Promise((resolve, reject) => {
    let errBuf = '';
    proc.stderr.on('data', (d) => {
      errBuf += d.toString();
      const m = errBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) resolve(m[1]);
    });
    proc.on('error', reject);
    setTimeout(() => reject(new Error('Timed out starting headless Chrome: ' + errBuf.slice(0, 200))), 10000);
  });

  const httpBase = wsRoot.replace(/^ws:/, 'http:').split('/devtools/')[0];
  const targets = await (await fetch(httpBase + '/json/list')).json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const ws = await connectWs(pageTarget.webSocketDebuggerUrl);

  let nextId = 1;
  const pending = new Map();
  const events = new Set();
  ws.onMessage((raw) => {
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
    const id = nextId++;
    pending.set(id, { res, rej });
    ws.sendText(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  const runtimeErrors = [];
  const networkFailures = [];
  const requestedUrls = [];
  events.add((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      const ex = msg.params.exceptionDetails;
      runtimeErrors.push(ex.exception?.description || ex.text || 'Runtime exception');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      runtimeErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    } else if (msg.method === 'Network.requestWillBeSent') {
      const u = msg.params.request?.url;
      if (u) requestedUrls.push(u);
    } else if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) {
      networkFailures.push(`${msg.params.type || 'Resource'}: ${msg.params.errorText || 'failed'}`);
    }
  });
  const isThirdPartyUrl = (reqUrl, pageUrl) => {
    if (!/^https?:\/\//i.test(reqUrl)) return false;
    try {
      const ru = new URL(reqUrl);
      const pu = new URL(pageUrl);
      if (pu.protocol === 'file:') return true;
      const norm = (h) => (h === '127.0.0.1' || h === '[::1]') ? 'localhost' : h.replace(/^www\./, '').toLowerCase();
      return norm(ru.hostname) !== norm(pu.hostname);
    } catch { return false; }
  };
  const trackingCookieRe = /^(?:_ga|_gid|_gat|_gcl_|_fbp|_fbc|_uet|_clck|_clsk|_ttp|IDE|test_cookie|mp_|ajs_|hubspotutk|intercom-|_hj|amplitude_)/i;
  const secretStorageKeyRe = /(?:^|[_.-])(jwt|access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|client[_-]?secret|private[_-]?key|bearer)(?:$|[_.-])/i;

  const primarySmokeWidth = widths.find((w) => w >= 1024) ?? widths[0];
  const pressKey = async (key, code, vk) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
  };

  const runs = [];
  for (const theme of themes) {
    for (const width of widths) {
      const errStart = runtimeErrors.length;
      const netStart = networkFailures.length;
      const reqStart = requestedUrls.length;
      await send('Network.clearBrowserCookies');
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: width <= 480 ? 2 : 1, mobile: width <= 480 });
      await send('Emulation.setEmulatedMedia', { media: 'screen', features: [{ name: 'prefers-color-scheme', value: theme }] });

      const loaded = new Promise((res) => {
        const h = (m) => { if (m.method === 'Page.loadEventFired') { events.delete(h); res(); } };
        events.add(h);
      });
      await send('Page.navigate', { url: targetUrl });
      await loaded;
      // Align manual data-theme attributes if the page uses them alongside prefers-color-scheme
      await send('Runtime.evaluate', {
        expression: `(() => {
          const r = document.documentElement;
          if (r.dataset.theme && r.dataset.theme !== ${JSON.stringify(theme)}) {
            const btn = document.querySelector('[data-theme-toggle], #theme-toggle, button[aria-label*="theme" i]');
            if (btn) btn.click(); else r.dataset.theme = ${JSON.stringify(theme)};
          }
        })()`,
      });
      await new Promise((r) => setTimeout(r, 320));

      const evalRes = await send('Runtime.evaluate', { expression: auditSrc, returnByValue: true });
      if (evalRes.exceptionDetails) throw new Error(evalRes.exceptionDetails.text);
      const report = evalRes.result.value;
      // Advisory UX behaviour checks (ux-audit.js) — reported, not counted in score or --strict.
      if (uxSrc) {
        const uxRes = await send('Runtime.evaluate', { expression: uxSrc, returnByValue: true });
        if (!uxRes.exceptionDetails && uxRes.result?.value) { report.ux = uxRes.result.value.ux; report.summary.uxIssues = uxRes.result.value.uxIssues; }
      }

      // Area #21: Pre-consent third-party network calls, tracking cookies, insecure session cookies, and Web Storage secrets
      const preClickUrls = requestedUrls.slice(reqStart);
      const preConsentThirdPartyRequests = [...new Set(preClickUrls.filter((u) => isThirdPartyUrl(u, targetUrl)))].slice(0, 15);
      const cookiesRes = await send('Network.getCookies');
      const allCookies = cookiesRes?.cookies || [];
      const preConsentTrackingCookies = [];
      const insecureCookies = [];
      for (const c of allCookies) {
        if (trackingCookieRe.test(c.name) || c.sameSite === 'None') {
          preConsentTrackingCookies.push(`${c.name} (domain=${c.domain}, sameSite=${c.sameSite || 'default'})`);
        }
        if (/(?:session|sid|auth|token|jwt)/i.test(c.name)) {
          if (!c.httpOnly || (targetUrl.startsWith('https:') && !c.secure) || !c.sameSite) {
            insecureCookies.push(`${c.name} missing ${[!c.httpOnly && 'HttpOnly', targetUrl.startsWith('https:') && !c.secure && 'Secure', !c.sameSite && 'SameSite'].filter(Boolean).join('/')}`);
          }
        }
      }
      const storageProbe = (await send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const bad = [];
          const re = ${secretStorageKeyRe.toString()};
          const check = (store, label) => {
            try {
              for (let i = 0; i < store.length; i++) {
                const k = store.key(i);
                if (k && re.test(k)) bad.push(label + '.' + k);
              }
            } catch {}
          };
          check(window.localStorage, 'localStorage');
          check(window.sessionStorage, 'sessionStorage');
          // Also check document.cookie on file:// where Network.getCookies may omit non-http cookies
          try {
            const dc = (document.cookie || '').split(';').map(s => s.trim().split('=')[0]).filter(Boolean);
            return { secrets: bad, docCookies: dc };
          } catch { return { secrets: bad, docCookies: [] }; }
        })()`,
      })).result.value || { secrets: [], docCookies: [] };
      for (const cname of storageProbe.docCookies) {
        if (trackingCookieRe.test(cname) && !preConsentTrackingCookies.some((x) => x.startsWith(cname + ' '))) {
          preConsentTrackingCookies.push(`${cname} (document.cookie)`);
        }
      }
      const secretsInWebStorage = storageProbe.secrets || [];
      const privacyIssuesCount =
        preConsentThirdPartyRequests.length +
        preConsentTrackingCookies.length +
        insecureCookies.length +
        secretsInWebStorage.length;
      const privacy = {
        privacyIssuesCount,
        preConsentThirdPartyRequests,
        preConsentTrackingCookies,
        insecureCookies,
        secretsInWebStorage,
      };
      report.privacy = privacy;
      report.summary.privacyIssues = privacyIssuesCount;
      if (privacyIssuesCount > 0 && typeof report.score === 'number') {
        report.score = Math.max(0, Math.round(report.score * Math.exp(-(privacyIssuesCount * 5) / 80)));
      }

      // WCAG 1.4.4 Zoom-to-200% text scaling reflow check (after screenshot + core audit, non-destructive)
      let zoom200Overflow = false;
      if (width >= 1024) {
        const zRes = (await send('Runtime.evaluate', {
          returnByValue: true,
          expression: `(() => {
            const root = document.documentElement;
            const prev = root.style.fontSize;
            try {
              root.style.fontSize = '200%';
              void root.offsetWidth;
              return { overflow: root.scrollWidth > window.innerWidth + 1, scrollW: root.scrollWidth, vw: window.innerWidth };
            } finally {
              root.style.fontSize = prev;
            }
          })()`,
        })).result.value;
        zoom200Overflow = Boolean(zRes && zRes.overflow);
      }
      report.summary.zoom200Overflow = zoom200Overflow;

      if (screenshotDir) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(path.join(screenshotDir, `${width}-${theme}.png`), Buffer.from(shot.data, 'base64'));
        const scrollH = (await send('Runtime.evaluate', { returnByValue: true, expression: 'Math.min(Math.max(document.documentElement.scrollHeight, window.innerHeight), 8000)' })).result.value || 900;
        const fullShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: scrollH, scale: 1 } });
        writeFileSync(path.join(screenshotDir, `${width}-${theme}-full.png`), Buffer.from(fullShot.data, 'base64'));
      }

      let smoke = null;
      if (runSmoke) {
        const failures = [];
        // 1. Keyboard Tab entry check (every viewport)
        await pressKey('Tab', 'Tab', 9);
        const tabRes = await send('Runtime.evaluate', {
          expression: `(() => {
            const hasControls = Boolean(document.querySelector('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'));
            const a = document.activeElement;
            const tag = a && a !== document.body && a !== document.documentElement ? a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') : null;
            return { hasControls, firstTabTarget: tag };
          })()`,
          returnByValue: true,
        });
        const { hasControls, firstTabTarget } = tabRes.result.value || {};
        if (hasControls && !firstTabTarget) failures.push('Tab did not focus any interactive element');

        let dialogsTested = 0, menusTested = 0, formsTested = 0, statesTested = 0;

        // 2. Deep interactive smoke suite on primary width (dialogs, menus, empty forms, state toggles)
        if (width === primarySmokeWidth) {
          // 2a. Menus & Disclosures (open -> aria-expanded="true" -> Esc -> closed + focus restored)
          const menuCountRes = await send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
              const vis = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
              window.__smokeMenuTriggers = [...document.querySelectorAll('button[aria-haspopup="menu"], nav button[aria-expanded="false"]')].filter(vis).slice(0, 2);
              return window.__smokeMenuTriggers.length;
            })()`,
          });
          const menuCount = menuCountRes.result.value || 0;
          for (let mi = 0; mi < menuCount; mi++) {
            const opened = (await send('Runtime.evaluate', {
              returnByValue: true,
              expression: `(() => { const b = window.__smokeMenuTriggers[${mi}]; if (!b) return null; b.focus(); b.click(); return b.getAttribute('aria-expanded'); })()`,
            })).result.value;
            await new Promise((r) => setTimeout(r, 70));
            if (opened === 'true') {
              menusTested++;
              await pressKey('Escape', 'Escape', 27);
              await new Promise((r) => setTimeout(r, 70));
              const afterEsc = (await send('Runtime.evaluate', {
                returnByValue: true,
                expression: `(() => {
                  const b = window.__smokeMenuTriggers[${mi}];
                  return { expanded: b.getAttribute('aria-expanded'), focused: document.activeElement === b || b.contains(document.activeElement), label: b.id || b.textContent.trim().slice(0, 24) };
                })()`,
              })).result.value;
              if (afterEsc.expanded === 'true') failures.push(`Menu "${afterEsc.label}" did not close on Escape`);
              else if (!afterEsc.focused) failures.push(`Menu "${afterEsc.label}" did not return focus to trigger on Escape`);
            }
          }

          // 2b. Dialogs & Drawers (open -> focus inside -> Tab stays inside -> Esc closes & returns focus)
          const dlgCandCount = (await send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
              if (!document.querySelector('dialog')) { window.__smokeDlgTriggers = []; return 0; }
              const vis = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
              const cands = [
                ...document.querySelectorAll('[data-open-case], [data-dialog-open], [data-open-dialog], #cmd-btn, #open-cmd-btn, #help-btn, #shortcut-btn, #primary-cta-btn, button[aria-controls]')
              ].filter((el, i, a) => vis(el) && a.indexOf(el) === i).slice(0, 6);
              window.__smokeDlgTriggers = cands;
              return cands.length;
            })()`,
          })).result.value || 0;

          const seenDialogs = new Set();
          for (let di = 0; di < dlgCandCount && dialogsTested < 3; di++) {
            const openInfo = (await send('Runtime.evaluate', {
              returnByValue: true,
              expression: `(() => {
                const b = window.__smokeDlgTriggers[${di}];
                if (!b || document.querySelector('dialog[open]')) return { opened: false };
                b.focus(); b.click();
                const dlg = document.querySelector('dialog[open]');
                if (!dlg) return { opened: false };
                return {
                  opened: true,
                  dlgId: dlg.id || 'dialog-' + ${di},
                  focusInside: dlg.contains(document.activeElement) || document.activeElement === dlg
                };
              })()`,
            })).result.value;
            if (!openInfo?.opened) continue;
            if (seenDialogs.has(openInfo.dlgId)) {
              await send('Runtime.evaluate', { expression: `document.querySelector('dialog[open]')?.close()` });
              continue;
            }
            seenDialogs.add(openInfo.dlgId);
            dialogsTested++;
            await new Promise((r) => setTimeout(r, 80));
            if (!openInfo.focusInside) failures.push(`Dialog #${openInfo.dlgId} opened without moving focus inside`);

            await pressKey('Tab', 'Tab', 9);
            const trapped = (await send('Runtime.evaluate', {
              returnByValue: true,
              expression: `(() => { const d = document.querySelector('dialog[open]'); return !d || d.contains(document.activeElement) || document.activeElement === d; })()`,
            })).result.value;
            if (!trapped) failures.push(`Dialog #${openInfo.dlgId} leaked Tab focus outside modal`);

            await pressKey('Escape', 'Escape', 27);
            await new Promise((r) => setTimeout(r, 90));
            const closeInfo = (await send('Runtime.evaluate', {
              returnByValue: true,
              expression: `(() => {
                const b = window.__smokeDlgTriggers[${di}];
                const d = document.getElementById(${JSON.stringify(openInfo.dlgId)}) || document.querySelector('dialog[open]');
                const stillOpen = Boolean(d && d.open);
                if (stillOpen) d.close();
                const restored = document.activeElement === b || (b && b.contains(document.activeElement));
                return { stillOpen, restored };
              })()`,
            })).result.value;
            if (closeInfo.stillOpen) failures.push(`Dialog #${openInfo.dlgId} did not close on Escape`);
            else if (!closeInfo.restored) failures.push(`Dialog #${openInfo.dlgId} did not restore focus to trigger after Escape`);
          }

          // 2c. Empty form submission resilience & validation feedback
          const formRes = (await send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
              const vis = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
              const forms = [...document.querySelectorAll('form')].filter(f => vis(f) && f.querySelector('input[required], textarea[required], select[required], [aria-required="true"]')).slice(0, 2);
              const fails = [];
              let tested = 0;
              for (const f of forms) {
                tested++;
                const fields = [...f.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select')];
                const saved = fields.map(el => [el, el.value]);
                fields.forEach(el => { if (el.required || el.getAttribute('aria-required') === 'true') el.value = ''; });
                const guard = (e) => { if (!e.defaultPrevented) e.preventDefault(); };
                window.addEventListener('submit', guard, { once: true });
                let handled = false;
                if (!f.noValidate && typeof f.checkValidity === 'function' && !f.checkValidity()) {
                  handled = true;
                } else {
                  const ev = new Event('submit', { bubbles: true, cancelable: true });
                  const notCancelled = f.dispatchEvent(ev);
                  const hasUiError = Boolean(
                    f.querySelector('[aria-invalid="true"], .field-err:not([hidden]), .error:not([hidden]), [role="alert"]:not([hidden])') ||
                    !notCancelled
                  );
                  handled = hasUiError;
                }
                window.removeEventListener('submit', guard);
                saved.forEach(([el, val]) => { el.value = val; });
                if (!handled) fails.push('Form #' + (f.id || 'unnamed') + ' accepted empty required fields without validation');
              }
              return { tested, fails };
            })()`,
          })).result.value;
          formsTested = formRes?.tested || 0;
          if (formRes?.fails?.length) failures.push(...formRes.fails);

          // 2d. State toggles ([data-state] / [data-view-state] / window.__setAppState)
          const stateRes = (await send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
              const btns = [...document.querySelectorAll('[data-state], [data-view-state], [data-sim-state]')].slice(0, 5);
              if (btns.length) {
                const initial = btns.find(b => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true') || btns[0];
                for (const b of btns) { b.click(); await new Promise(r => setTimeout(r, 35)); }
                if (initial) { initial.click(); await new Promise(r => setTimeout(r, 35)); }
                return btns.length;
              }
              if (typeof window.__setViewState === 'function') {
                for (const st of ['loading', 'empty', 'error', 'live']) {
                  window.__setViewState(st);
                  await new Promise(r => setTimeout(r, 35));
                }
                return 4;
              }
              return 0;
            })()`,
          })).result.value;
          statesTested = stateRes || 0;
        }

        smoke = { firstTabTarget, dialogsTested, menusTested, formsTested, statesTested, failures };
      }

      const runRuntimeErrors = runtimeErrors.slice(errStart);
      const runNetFailures = networkFailures.slice(netStart);
      runs.push({ theme, width, report, smoke, runtimeErrors: runRuntimeErrors, networkFailures: runNetFailures });

      const s = report.summary;
      const smokeTag = smoke
        ? (smoke.failures.length
            ? ` smoke=FAIL(${smoke.failures.length})`
            : (width === primarySmokeWidth ? ` smoke=ok(d:${smoke.dialogsTested},m:${smoke.menusTested},f:${smoke.formsTested},s:${smoke.statesTested})` : ' smoke=ok'))
        : '';
      console.log(
        `[${theme.padEnd(5)} @ ${String(width).padStart(4)}px | actual ${report.viewport}] ` +
        `score=${report.score ?? 'N/A'} contrast=${s.contrastFailures} overflow=${s.horizontalOverflow} ` +
        `targets=${s.smallTargets} a11y=${s.a11yIssues} perf=${s.perfIssues} priv=${s.privacyIssues} emoji=${s.emojiInUI} jsErr=${runRuntimeErrors.length}${smokeTag}`
      );
      if (s.privacyIssues > 0) {
        for (const u of report.privacy.preConsentThirdPartyRequests.slice(0, 4)) console.log(`  ! pre-consent 3rd-party call: ${u}`);
        for (const c of report.privacy.preConsentTrackingCookies.slice(0, 4)) console.log(`  ! pre-consent tracking cookie: ${c}`);
        for (const sc of report.privacy.secretsInWebStorage.slice(0, 4)) console.log(`  ! secret/token in Web Storage: ${sc}`);
      }
      if (s.uxIssues > 0 && report.ux) {
        for (const [k, list] of Object.entries(report.ux)) for (const m of list.slice(0, 3)) console.log(`  ~ ux.${k}: ${m}`);
      }
      if (s.zoom200Overflow) {
        console.log(`  ! zoom200Overflow: setting root font-size to 200% caused horizontal overflow (WCAG 1.4.4)`);
      }
      if (smoke?.failures?.length) {
        for (const sf of smoke.failures) console.log(`  ! smoke failure: ${sf}`);
      }
    }
  }

  ws.close();
  proc.kill();

  const outPayload = { target: targetUrl, runs };
  if (jsonPath) writeFileSync(jsonPath, JSON.stringify(outPayload, null, 2));

  if (strict) {
    const failed = runs.some(({ report: r, smoke: sm, runtimeErrors: re, networkFailures: nf }) => {
      const s = r.summary;
      return r.score === null || s.contrastFailures > 0 || s.horizontalOverflow || s.zoom200Overflow || s.smallTargets > 0 ||
        s.a11yIssues > 0 || s.perfIssues > 0 || s.privacyIssues > 0 || s.emojiInUI > 0 || s.placeholderContent > 0 ||
        s.transitionAll > 0 || s.nestedCards > 0 || (sm && sm.failures && sm.failures.length > 0) ||
        re.length > 0 || nf.length > 0;
    });
    if (failed) process.exit(1);
  }
}

run().catch((e) => {
  console.error('audit-run error:', e.message);
  process.exit(1);
});
