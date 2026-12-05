#!/usr/bin/env node
// site-audit.mjs — Pre-launch & production readiness auditor (SEO, Open Graph, JSON-LD, Favicons,
// Security Headers/CSP/SRI/Secrets, Pre-Consent Privacy + Active GPC Simulation, Legal Links,
// Internal Link/Asset Crawler, JS-Disabled Resilience, Print Stylesheet, and Payload Budgets).
// Zero npm dependencies (Node 18+ built-in http/net/crypto + Headless Chrome CDP).
//
// Usage:
//   node site-audit.mjs <http(s)://url | ./dir | ./index.html>
//     [--profile auto|portfolio|marketing|saas|ecommerce] [--crawl-limit 20] [--json <out.json>] [--strict]

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`site-audit.mjs — Pre-launch & production readiness auditor (Sections 1, 4, 5, 9–15, 21)

Usage:
  node site-audit.mjs <http(s)://url | ./dir | ./file.html> [options]

Options:
  --profile <kind>       auto (default) | portfolio | marketing | saas | ecommerce
  --crawl-limit <n>      Max internal links/assets to verify HTTP 200 (default 25)
  --strict-legal         Require Accessibility statement (EAA) & Imprint cues under legal gate
  --json <file>          Write full JSON report to <file>
  --strict               Exit code 1 if any required launch gate fails`);
  process.exit(0);
}

const opt = (name, def = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};
const strict = args.includes('--strict');
const strictLegal = args.includes('--strict-legal');
const requestedProfile = opt('profile', 'auto');
const crawlLimit = Math.max(1, parseInt(opt('crawl-limit', '25'), 10) || 25);
const jsonPath = opt('json', null);
const targetArg = args.find((a, i) => !a.startsWith('--') && !['--profile', '--crawl-limit', '--json', '--chrome'].includes(args[i - 1]));

if (!targetArg) {
  console.error('Error: Provide a target URL, directory, or HTML file.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

function startStaticServer(rootDir, entryFile = 'index.html') {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(u.pathname);
      if (relPath === '/') relPath = '/' + entryFile;
      const safePath = path.resolve(rootDir, '.' + relPath);
      if (!safePath.startsWith(rootDir)) { res.writeHead(403); res.end('Forbidden'); return; }
      let target = safePath;
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        const custom404 = path.join(rootDir, '404.html');
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
        res.end(fs.existsSync(custom404) ? fs.readFileSync(custom404) : '<!doctype html><title>404</title><h1>Not found</h1>');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      });
      res.end(fs.readFileSync(target));
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}`, entryUrl: `http://127.0.0.1:${port}/${encodeURIComponent(entryFile).replace(/%2F/g, '/')}` });
    });
  });
}

function httpHeadOrGet(urlStr, maxRedirects = 5) {
  return new Promise((resolve) => {
    const step = (currentUrl, hops, chain) => {
      let u;
      try { u = new URL(currentUrl); } catch { resolve({ ok: false, status: 0, headers: {}, hops, chain, error: 'Invalid URL' }); return; }
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(u, { method: 'GET', timeout: 6000, headers: { 'User-Agent': 'SiteReadinessAuditor/1.0', 'Sec-GPC': '1' } }, (res) => {
        const status = res.statusCode || 0;
        const loc = res.headers.location;
        res.resume();
        if ([301, 302, 303, 307, 308].includes(status) && loc && hops < maxRedirects) {
          const next = new URL(loc, u).href;
          step(next, hops + 1, [...chain, { from: currentUrl, to: next, status }]);
          return;
        }
        resolve({ ok: status >= 200 && status < 400, status, finalUrl: currentUrl, headers: res.headers, hops, chain });
      });
      req.on('error', (e) => resolve({ ok: false, status: 0, headers: {}, hops, chain, error: e.message }));
      req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, headers: {}, hops, chain, error: 'timeout' }); });
      req.end();
    };
    step(urlStr, 0, []);
  });
}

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
  const isRemoteUrl = /^https?:\/\//i.test(targetArg);
  let localServer = null;
  let auditUrl = targetArg;
  let isLocalStatic = false;
  let localRootDir = null;
  let isDirTarget = false;

  if (!isRemoteUrl) {
    const resolved = path.resolve(targetArg);
    if (!fs.existsSync(resolved)) throw new Error(`Target not found: ${resolved}`);
    isLocalStatic = true;
    const isDir = fs.statSync(resolved).isDirectory();
    isDirTarget = isDir;
    const rootDir = isDir ? resolved : path.dirname(resolved);
    localRootDir = rootDir;
    const entryFile = isDir ? 'index.html' : path.basename(resolved);
    const srv = await startStaticServer(rootDir, entryFile);
    localServer = srv.server;
    auditUrl = srv.entryUrl;
  }

  const parsedTarget = new URL(auditUrl);
  const isLiveRemoteProd = isRemoteUrl && !['localhost', '127.0.0.1', '[::1]'].includes(parsedTarget.hostname);

  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'site-audit-'));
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

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    // Broadcast Global Privacy Control (W3C GPC) + Runtime Core Web Vitals observer (LCP, CLS, Long Tasks)
    await send('Network.setExtraHTTPHeaders', { headers: { 'Sec-GPC': '1' } });
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true });
        const cwv = { lcpMs: null, cls: 0, longTaskMs: 0, longTasks: 0 };
        window.__cwv = cwv;
        try {
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) cwv.lcpMs = Math.round(e.startTime);
          }).observe({ type: 'largest-contentful-paint', buffered: true });
        } catch {}
        try {
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) if (!e.hadRecentInput) cwv.cls = +(cwv.cls + (e.value || 0)).toFixed(4);
          }).observe({ type: 'layout-shift', buffered: true });
        } catch {}
        try {
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) { cwv.longTasks++; cwv.longTaskMs = Math.round(cwv.longTaskMs + e.duration); }
          }).observe({ type: 'longtask', buffered: true });
        } catch {}
      })();`,
    });

    const netRequests = [];
    let totalBytes = 0;
    let jsBytes = 0;
    const reqTypes = new Map();
    events.add((msg) => {
      if (msg.method === 'Network.requestWillBeSent') {
        const { requestId, request, type } = msg.params;
        reqTypes.set(requestId, type || 'Other');
        if (request?.url) netRequests.push({ url: request.url, type: type || 'Other' });
      } else if (msg.method === 'Network.loadingFinished') {
        const len = msg.params.encodedDataLength || 0;
        totalBytes += len;
        if (reqTypes.get(msg.params.requestId) === 'Script') jsBytes += len;
      }
    });

    // 1. HTTP Initial Probe (Headers, Redirect Hops, HTTPS)
    const rootHttp = await httpHeadOrGet(auditUrl);

    // 2. Navigate & Inspect Live DOM with GPC Active
    await send('Network.clearBrowserCookies');
    const loaded = new Promise((res) => {
      const h = (m) => { if (m.method === 'Page.loadEventFired') { events.delete(h); res(); } };
      events.add(h);
    });
    await send('Page.navigate', { url: auditUrl });
    await loaded;
    await new Promise((r) => setTimeout(r, 350));

    const domData = (await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const meta = (sel) => document.querySelector(sel)?.getAttribute('content')?.trim() || '';
        const linkHref = (sel) => document.querySelector(sel)?.getAttribute('href')?.trim() || '';
        const title = (document.title || '').trim();
        const description = meta('meta[name="description"]');
        const canonical = linkHref('link[rel="canonical"]');
        const robotsMeta = meta('meta[name="robots"]');
        const viewport = meta('meta[name="viewport"]');
        const lang = (document.documentElement.getAttribute('lang') || '').trim();
        const h1Count = document.querySelectorAll('h1').length;

        const og = {
          title: meta('meta[property="og:title"]'),
          description: meta('meta[property="og:description"]'),
          image: meta('meta[property="og:image"]'),
          imageAlt: meta('meta[property="og:image:alt"]'),
          type: meta('meta[property="og:type"]'),
          url: meta('meta[property="og:url"]'),
          twitterCard: meta('meta[name="twitter:card"]') || meta('meta[property="twitter:card"]'),
        };

        const icons = [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map(l => l.getAttribute('href') || '').filter(Boolean);
        const manifest = linkHref('link[rel="manifest"]');
        const metaCsp = document.querySelector('meta[http-equiv="Content-Security-Policy" i]')?.getAttribute('content')?.trim() || '';

        // JSON-LD structured data validation
        const jsonLdBlocks = [...document.querySelectorAll('script[type="application/ld+json"]')];
        const jsonLdValid = [];
        const jsonLdErrors = [];
        jsonLdBlocks.forEach((sc, idx) => {
          try {
            const parsed = JSON.parse(sc.textContent || '');
            const items = Array.isArray(parsed) ? parsed : [parsed];
            for (const item of items) {
              if (!item['@context'] || !String(item['@context']).includes('schema.org') || !item['@type']) {
                jsonLdErrors.push('JSON-LD #' + (idx + 1) + ' missing @context schema.org or @type');
              } else {
                jsonLdValid.push(Array.isArray(item['@type']) ? item['@type'].join(',') : String(item['@type']));
              }
            }
          } catch (e) {
            jsonLdErrors.push('JSON-LD #' + (idx + 1) + ' invalid JSON: ' + e.message);
          }
        });

        // External scripts/styles missing Subresource Integrity (SRI) + Mixed Content + Unsafe _blank
        const missingSri = [];
        const mixedContent = [];
        const origin = location.origin;
        for (const el of document.querySelectorAll('script[src], link[rel="stylesheet"][href]')) {
          const raw = el.getAttribute('src') || el.getAttribute('href') || '';
          if (/^https?:\\/\\//i.test(raw)) {
            const u = new URL(raw, location.href);
            if (u.origin !== origin && !el.getAttribute('integrity')) {
              missingSri.push(u.href.slice(0, 80));
            }
          }
        }
        if (location.protocol === 'https:') {
          for (const el of document.querySelectorAll('img[src], script[src], iframe[src], link[href]')) {
            const raw = el.getAttribute('src') || el.getAttribute('href') || '';
            if (/^http:\\/\\//i.test(raw)) mixedContent.push(raw.slice(0, 80));
          }
        }

        // Scan inline scripts for leaked high-risk secret patterns
        const secretPatterns = [
          { name: 'Stripe live key', re: /\\b(?:sk|rk)_live_[0-9a-zA-Z]{16,}\\b/ },
          { name: 'AWS Access Key ID', re: /\\bAKIA[0-9A-Z]{16}\\b/ },
          { name: 'Google API key', re: /\\bAIza[0-9A-Za-z_-]{35}\\b/ },
          { name: 'GitHub PAT', re: /\\bghp_[0-9A-Za-z]{30,}\\b/ },
          { name: 'Slack token', re: /\\bxox[baprs]-[0-9A-Za-z-]{16,}\\b/ },
          { name: 'Private key PEM', re: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
        ];
        const leakedBundleSecrets = [];
        for (const sc of document.querySelectorAll('script:not([type="application/ld+json"])')) {
          const code = sc.textContent || '';
          for (const sp of secretPatterns) {
            if (sp.re.test(code)) leakedBundleSecrets.push(sp.name);
          }
        }

        // Print stylesheet detection (@media print)
        let hasPrintStyle = Boolean(document.querySelector('link[rel="stylesheet"][media*="print" i]'));
        if (!hasPrintStyle) {
          const checkRules = (rules) => {
            for (const r of rules || []) {
              const cond = r.conditionText || (r.media && r.media.mediaText) || '';
              if (/\\bprint\\b/i.test(cond)) { hasPrintStyle = true; return; }
              if (r.cssRules) checkRules(r.cssRules);
            }
          };
          for (const sh of document.styleSheets || []) {
            try { checkRules(sh.cssRules); } catch {}
          }
        }

        // Collect internal links & asset URLs to verify HTTP 200
        const assetAndLinkUrls = [];
        const addUrl = (raw, label) => {
          if (!raw || raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('#') || /^javascript:/i.test(raw)) return;
          try {
            const u = new URL(raw, location.href);
            if (u.origin === location.origin) assetAndLinkUrls.push({ url: u.href, label });
          } catch {}
        };
        document.querySelectorAll('a[href]').forEach(a => addUrl(a.getAttribute('href'), 'a:' + (a.textContent || '').trim().slice(0, 24)));
        document.querySelectorAll('img[src]').forEach(img => addUrl(img.getAttribute('src'), 'img:' + (img.getAttribute('alt') || 'img').slice(0, 20)));
        icons.forEach(ic => addUrl(ic, 'icon'));
        if (og.image) addUrl(og.image, 'og:image');
        if (manifest) addUrl(manifest, 'manifest');

        // Legal & contact discoverability signals (match visible text / aria-label, not unlabelled href paths)
        const legalSurfaceText = [...document.querySelectorAll('a[href], button, footer, small, p')]
          .map(el => (el.textContent || '') + ' ' + (el.getAttribute('aria-label') || '')).join(' ');
        const hasPrivacySignal = /\\b(privacy policy|privacy notice|privacy|data protection)\\b/i.test(legalSurfaceText);
        const hasTermsSignal = /\\b(terms of service|terms of use|terms & conditions|terms)\\b/i.test(legalSurfaceText);
        const hasRefundSignal = /\\b(refund|returns?|cancellation policy)\\b/i.test(legalSurfaceText);
        const hasA11yStatement = /\\b(accessibility statement|barrierefreiheit|accessibility)\\b/i.test(legalSurfaceText);
        const hasImprintSignal = /\\b(imprint|impressum|legal notice)\\b/i.test(legalSurfaceText);
        const hasAgeNotice = /\\b(age|minimum age|under 1[368]|children'?s privacy|parental consent)\\b/i.test(legalSurfaceText);
        const hasContactChannel = Boolean(document.querySelector('a[href^="mailto:"], a[href^="tel:"], form')) || /\\bcontact\\b/i.test(legalSurfaceText);

        // Media captions & transcripts (§10)
        const mediaWithoutCaptions = [];
        for (const vid of document.querySelectorAll('video')) {
          const isAmbientSilent = vid.hasAttribute('muted') && vid.hasAttribute('loop') && !vid.hasAttribute('controls') && vid.getAttribute('aria-hidden') === 'true';
          if (isAmbientSilent) continue;
          const hasCapTrack = Boolean(vid.querySelector('track[kind="captions"], track[kind="subtitles"]'));
          if (!hasCapTrack) {
            mediaWithoutCaptions.push('<video> missing <track kind="captions|subtitles">');
          }
        }
        for (const aud of document.querySelectorAll('audio')) {
          const containerText = (aud.parentElement?.innerText || '') + ' ' + (aud.closest('figure, section, article')?.innerText || '');
          if (!/\\btranscript\\b/i.test(containerText)) {
            mediaWithoutCaptions.push('<audio> missing visible transcript or transcript link');
          }
        }

        // Auto-infer profile if auto
        const bodyTxt = (document.body?.innerText || '').toLowerCase();
        const inferredProfile = /add to cart|checkout|shipping|shop now/.test(bodyTxt) ? 'ecommerce'
          : /resume|curriculum vitae|selected builds|portfolio|b\\.tech|internships/.test(bodyTxt) || jsonLdValid.some(t => /Person|ProfilePage/i.test(t)) ? 'portfolio'
          : /account id|workspace|spend|dashboard|sign in|api key|billing cycle/.test(bodyTxt) || jsonLdValid.some(t => /SoftwareApplication/i.test(t)) ? 'saas'
          : 'marketing';

        // Storage secrets check
        const storageSecrets = [];
        const secRe = /(?:^|[_.-])(jwt|access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|client[_-]?secret|private[_-]?key|bearer)(?:$|[_.-])/i;
        for (const [s, lbl] of [[window.localStorage, 'localStorage'], [window.sessionStorage, 'sessionStorage']]) {
          try { for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && secRe.test(k)) storageSecrets.push(lbl + '.' + k); } } catch {}
        }

        return {
          title, description, canonical, robotsMeta, viewport, lang, h1Count,
          og, icons, manifest, metaCsp, jsonLdValid, jsonLdErrors,
          missingSri, mixedContent, leakedBundleSecrets, storageSecrets,
          hasPrintStyle, assetAndLinkUrls, mediaWithoutCaptions,
          legal: { hasPrivacySignal, hasTermsSignal, hasRefundSignal, hasA11yStatement, hasImprintSignal, hasAgeNotice, hasContactChannel },
          inferredProfile,
          gpcActiveInDom: navigator.globalPrivacyControl === true,
        };
      })()`,
    })).result.value;

    const profile = requestedProfile === 'auto' ? domData.inferredProfile : requestedProfile;

    // 3. Check Cookies & Pre-Consent Third-Party Requests (while Sec-GPC: 1 is active!)
    const cookies = ((await send('Network.getCookies'))?.cookies || []);
    const trackingCookieRe = /^(?:_ga|_gid|_gat|_gcl_|_fbp|_fbc|_uet|_clck|_clsk|_ttp|IDE|test_cookie|mp_|ajs_|hubspotutk|intercom-|_hj|amplitude_)/i;
    const preConsentTrackingCookies = cookies
      .filter((c) => trackingCookieRe.test(c.name) || c.sameSite === 'None')
      .map((c) => `${c.name} (${c.domain})`);

    const normHost = (h) => (h === '127.0.0.1' || h === '[::1]') ? 'localhost' : h.replace(/^www\./, '').toLowerCase();
    const preConsentThirdPartyRequests = [...new Set(
      netRequests
        .map((r) => r.url)
        .filter((u) => {
          if (!/^https?:\/\//i.test(u)) return false;
          try { return normHost(new URL(u).hostname) !== normHost(parsedTarget.hostname); } catch { return false; }
        })
    )];

    // 4. Crawl Internal Links & Referenced Assets (Favicons, OG Image, Links, Images)
    const uniqueInternal = [];
    const seenUrls = new Set();
    for (const item of domData.assetAndLinkUrls) {
      if (!seenUrls.has(item.url)) { seenUrls.add(item.url); uniqueInternal.push(item); }
    }
    const brokenLinksAndAssets = [];
    for (const item of uniqueInternal.slice(0, crawlLimit)) {
      const res = await httpHeadOrGet(item.url);
      if (!res.ok) brokenLinksAndAssets.push(`${item.label} -> ${item.url} (HTTP ${res.status || res.error})`);
    }

    // Check root crawl files (robots.txt, sitemap.xml, .well-known/security.txt, custom 404 probe)
    const originBase = parsedTarget.origin;
    const [robotsProbe, sitemapProbe, secTxtProbe, notFoundStatus, notFoundBody] = await Promise.all([
      httpHeadOrGet(`${originBase}/robots.txt`),
      httpHeadOrGet(`${originBase}/sitemap.xml`),
      httpHeadOrGet(`${originBase}/.well-known/security.txt`),
      httpHeadOrGet(`${originBase}/__site_audit_nonexistent_404_probe__`),
      fetch(`${originBase}/__site_audit_nonexistent_404_probe__`).then((r) => r.text()).catch(() => ''),
    ]);
    const custom404HasNav = /<a\b[^>]*href=/i.test(notFoundBody) && !/^<!doctype html><title>404<\/title><h1>Not found<\/h1>$/.test(notFoundBody.trim());
    const custom404Ok = notFoundStatus.status === 404 && custom404HasNav;
    const hasLocalLicense = localRootDir
      ? ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'THIRD-PARTY-LICENSES.md'].some((f) => fs.existsSync(path.join(localRootDir, f)))
      : false;
    const hasLocal500 = localRootDir
      ? ['500.html', 'error.html', 'src/app/error.tsx', 'src/pages/500.tsx'].some((f) => fs.existsSync(path.join(localRootDir, f)))
      : false;

    // 5. JS-Disabled Resilience Test (Emulation.setScriptExecutionDisabled)
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    const noJsLoaded = new Promise((res) => {
      const h = (m) => { if (m.method === 'Page.loadEventFired') { events.delete(h); res(); } };
      events.add(h);
    });
    await send('Page.reload', { ignoreCache: true });
    await noJsLoaded;
    await new Promise((r) => setTimeout(r, 150));
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    const noJsTextLen = (await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(document.body?.innerText || '').trim().length`,
    })).result.value || 0;

    // 6. Evaluate Gate Failures & Advisories by Profile
    const issues = {
      seo: [],
      social: [],
      security: [],
      privacy: [],
      legal: [],
      resilience: [],
    };
    const advisories = [];

    // SEO
    // Pages deliberately kept out of search (internal apps, dashboards behind auth) declare
    // noindex. Discoverability checks (description, canonical, JSON-LD, sitemap, social cards)
    // are noise there — downgrade them to advisories instead of failing the launch gate.
    const xRobots = String((typeof rootHttp !== 'undefined' && rootHttp && rootHttp.headers && (rootHttp.headers['x-robots-tag'] || rootHttp.headers['X-Robots-Tag'])) || '');
    const noindex = /noindex/i.test(domData.robotsMeta || '') || /noindex/i.test(xRobots);
    const seoPushRaw = issues.seo.push.bind(issues.seo);
    const socialPushRaw = issues.social.push.bind(issues.social);
    const discoverability = /description|canonical|ld\+json|structured data|robots\.txt|sitemap|og:|twitter:/i;
    if (noindex) {
      issues.seo.push = (...m) => { for (const x of m) (discoverability.test(x) ? advisories.push(`(noindex — skipped) ${x}`) : seoPushRaw(x)); return issues.seo.length; };
      issues.social.push = (...m) => { for (const x of m) advisories.push(`(noindex — skipped) ${x}`); return issues.social.length; };
    }
    if (!domData.title || domData.title.length < 10 || domData.title.length > 75) {
      issues.seo.push(`<title> missing or out of 10–75 char range (got ${domData.title.length}: "${domData.title.slice(0, 40)}")`);
    }
    if (!domData.description || domData.description.length < 40 || domData.description.length > 175) {
      issues.seo.push(`<meta name="description"> missing or out of 40–175 char range (got ${domData.description.length})`);
    }
    if (!domData.canonical) issues.seo.push('missing <link rel="canonical">');
    if (!domData.lang) issues.seo.push('<html> missing lang attribute');
    if (!domData.viewport) issues.seo.push('missing <meta name="viewport">');
    if (domData.h1Count !== 1) issues.seo.push(`expected 1 <h1>, found ${domData.h1Count}`);
    if (domData.jsonLdErrors.length) issues.seo.push(...domData.jsonLdErrors);
    else if (domData.jsonLdValid.length === 0) issues.seo.push('missing Schema.org <script type="application/ld+json"> structured data');
    if (domData.icons.length === 0) issues.seo.push('missing <link rel="icon"> favicon');
    if (isLiveRemoteProd && ['marketing', 'ecommerce'].includes(profile)) {
      if (!robotsProbe.ok) issues.seo.push('/robots.txt missing or non-200');
      if (!sitemapProbe.ok) issues.seo.push('/sitemap.xml missing or non-200');
    } else {
      if (!robotsProbe.ok) advisories.push('/robots.txt not present at root (add before domain deployment)');
      if (!sitemapProbe.ok) advisories.push('/sitemap.xml not present at root (add before domain deployment)');
    }

    // Social
    if (!domData.og.title) issues.social.push('missing og:title');
    if (!domData.og.description) issues.social.push('missing og:description');
    if (!domData.og.type) issues.social.push('missing og:type');
    if (!domData.og.image) issues.social.push('missing og:image social preview');
    if (!domData.og.twitterCard) issues.social.push('missing twitter:card meta');
    // Restore normal push so later code (and JSON serialization) is unaffected.
    issues.seo.push = seoPushRaw; issues.social.push = socialPushRaw;
    delete issues.seo.push; delete issues.social.push;

    // Security
    const httpHeaders = rootHttp.headers || {};
    const hasCsp = Boolean(httpHeaders['content-security-policy'] || domData.metaCsp);
    if (!hasCsp) issues.security.push('missing Content-Security-Policy (HTTP header or <meta http-equiv="Content-Security-Policy">)');
    if (isLiveRemoteProd) {
      if (parsedTarget.protocol !== 'https:') issues.security.push('live URL is not served over HTTPS');
      if (!httpHeaders['strict-transport-security']) issues.security.push('missing Strict-Transport-Security (HSTS) header');
      if (httpHeaders['x-content-type-options'] !== 'nosniff') issues.security.push('missing X-Content-Type-Options: nosniff');
      if (!httpHeaders['referrer-policy']) issues.security.push('missing Referrer-Policy header');
      if (rootHttp.hops > 2) issues.security.push(`excessive redirect chain (${rootHttp.hops} hops)`);
      if (!secTxtProbe.ok && ['saas', 'ecommerce'].includes(profile)) advisories.push('/.well-known/security.txt missing');
    }
    if (domData.missingSri.length) issues.security.push(...domData.missingSri.map((u) => `external asset without Subresource Integrity (SRI): ${u}`));
    if (domData.mixedContent.length) issues.security.push(...domData.mixedContent.map((u) => `mixed HTTP subresource on HTTPS page: ${u}`));
    if (domData.leakedBundleSecrets.length) issues.security.push(...domData.leakedBundleSecrets.map((s) => `leaked credential pattern in script bundle: ${s}`));

    // Privacy & GPC
    if (preConsentThirdPartyRequests.length) {
      issues.privacy.push(...preConsentThirdPartyRequests.slice(0, 8).map((u) => `pre-consent 3rd-party call under Sec-GPC:1: ${u}`));
    }
    if (preConsentTrackingCookies.length) {
      issues.privacy.push(...preConsentTrackingCookies.map((c) => `tracking cookie set despite Sec-GPC:1 & zero consent: ${c}`));
    }
    if (domData.storageSecrets.length) {
      issues.privacy.push(...domData.storageSecrets.map((k) => `token/secret stored in Web Storage: ${k}`));
    }

    // Legal & Contact (profile-aware)
    if (!domData.legal.hasContactChannel) issues.legal.push('no discoverable contact channel (mailto:, tel:, or contact form)');
    if (['marketing', 'saas', 'ecommerce'].includes(profile)) {
      if (!domData.legal.hasPrivacySignal) issues.legal.push(`missing Privacy Policy link/disclosure (required for ${profile})`);
      if (!domData.legal.hasTermsSignal) issues.legal.push(`missing Terms link/disclosure (required for ${profile})`);
      if (profile === 'ecommerce' && !domData.legal.hasRefundSignal) issues.legal.push('missing Refund / Returns policy link (required for ecommerce)');
      if (!domData.legal.hasA11yStatement) {
        const msg = 'missing EAA Accessibility Statement link (required for EU-serving commerce/SaaS from June 2025)';
        if (strictLegal) issues.legal.push(msg); else advisories.push(msg);
      }
      if (!domData.legal.hasImprintSignal) {
        advisories.push('no Imprint/Impressum link detected (add if operating commercially in DE/AT/CH)');
      }
    } else if (profile === 'portfolio' && !domData.legal.hasPrivacySignal) {
      advisories.push('add a brief privacy note next to the contact form if collecting visitor inquiries');
    }
    if (isDirTarget && !hasLocalLicense) {
      advisories.push('no LICENSE or THIRD-PARTY-LICENSES.md found for font/icon/asset attribution');
    }

    // Resilience, Broken Links, Custom 404, Media Captions, Print & Payload Budget
    if (brokenLinksAndAssets.length) issues.resilience.push(...brokenLinksAndAssets);
    if (domData.mediaWithoutCaptions.length) issues.resilience.push(...domData.mediaWithoutCaptions);
    if ((isLiveRemoteProd || isDirTarget) && !custom404Ok) {
      if (notFoundStatus.status !== 404) {
        issues.resilience.push(`missing-route probe returned HTTP ${notFoundStatus.status} instead of 404 (soft 404 hazard)`);
      } else {
        issues.resilience.push('custom 404 page missing helpful recovery links (add 404.html with nav/home link)');
      }
    }
    if (isDirTarget && !hasLocal500) {
      advisories.push('no 500.html / framework error boundary detected in directory');
    }
    if (noJsTextLen < 40) issues.resilience.push(`blank/unreadable page when JavaScript is disabled (${noJsTextLen} chars rendered — add SSR content or <noscript>)`);
    if (!domData.hasPrintStyle) issues.resilience.push('missing @media print stylesheet rules');
    if (jsBytes > 512 * 1024) issues.resilience.push(`initial JS payload exceeds 512KB (${Math.round(jsBytes / 1024)}KB transferred)`);

    // Runtime CWV telemetry check (CLS / LCP)
    const cwv = (await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `window.__cwv || { lcpMs: null, cls: 0, longTaskMs: 0, longTasks: 0 }`,
    }))?.result?.value || { lcpMs: null, cls: 0, longTaskMs: 0, longTasks: 0 };
    if (cwv.cls > 0.25) issues.resilience.push(`runtime CLS ${cwv.cls} exceeds poor threshold (> 0.25)`);
    else if (cwv.cls > 0.1) advisories.push(`runtime CLS ${cwv.cls} exceeds Good target (<= 0.1)`);
    if (cwv.lcpMs !== null && cwv.lcpMs > 4000) issues.resilience.push(`runtime LCP ${cwv.lcpMs}ms exceeds poor threshold (> 4000ms)`);
    else if (cwv.lcpMs !== null && cwv.lcpMs > 2500) advisories.push(`runtime LCP ${cwv.lcpMs}ms above Good target (<= 2500ms)`);

    const counts = Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, v.length]));
    const totalIssues = Object.values(counts).reduce((a, b) => a + b, 0);
    const score = Math.round(100 * Math.exp(-(totalIssues * 5) / 60));

    const report = {
      target: targetArg,
      auditedUrl: auditUrl,
      profile,
      isLiveRemoteProd,
      score,
      metrics: {
        redirectHops: rootHttp.hops,
        internalUrlsVerified: Math.min(uniqueInternal.length, crawlLimit),
        noJsRenderedChars: noJsTextLen,
        hasPrintStylesheet: domData.hasPrintStyle,
        custom404Ok,
        mediaMissingCaptions: domData.mediaWithoutCaptions.length,
        cwv,
        legal: domData.legal,
        jsonLdTypes: domData.jsonLdValid,
        transferredKB: Math.round(totalBytes / 1024),
        jsKB: Math.round(jsBytes / 1024),
        robotsTxt: robotsProbe.ok,
        sitemapXml: sitemapProbe.ok,
        securityTxt: secTxtProbe.ok,
      },
      summary: { totalIssues, ...counts, advisories: advisories.length },
      issues,
      advisories,
    };

    if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify(report, null, 2));

    console.log(
      `[site-audit] ${path.basename(targetArg)} (profile=${profile}) | score=${score} totalIssues=${totalIssues} ` +
      `seo=${counts.seo} social=${counts.social} sec=${counts.security} priv=${counts.privacy} legal=${counts.legal} res=${counts.resilience} ` +
      `cls=${cwv.cls} lcp=${cwv.lcpMs ?? 'n/a'}ms linksOk=${Math.min(uniqueInternal.length, crawlLimit) - brokenLinksAndAssets.length}/${Math.min(uniqueInternal.length, crawlLimit)} noJsChars=${noJsTextLen}`
    );
    for (const [cat, list] of Object.entries(issues)) {
      for (const msg of list.slice(0, 5)) console.log(`  ! [${cat}] ${msg}`);
    }

    ws.close();
    proc.kill('SIGKILL');
    await new Promise((r) => proc.once('exit', r));
    await new Promise((r) => setTimeout(r, 80));
    spawnSync('rm', ['-rf', userData]);
    if (localServer) localServer.close();

    if (strict && totalIssues > 0) process.exit(1);
    process.exit(0);
  } catch (err) {
    if (ws) ws.close();
    proc.kill('SIGKILL');
    await new Promise((r) => proc.once('exit', r));
    await new Promise((r) => setTimeout(r, 80));
    spawnSync('rm', ['-rf', userData]);
    if (localServer) localServer.close();
    throw err;
  }
}

run().catch((e) => {
  console.error('site-audit error:', e.message);
  process.exit(1);
});
