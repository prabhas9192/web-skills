#!/usr/bin/env node
// e2e-scaffold.mjs — read a page and write a Playwright test scaffold for it.
// No dependencies. Static HTML analysis (works on built HTML or a live URL's server response;
// for client-rendered SPAs, point it at a server-rendered or prerendered page, or extend by hand).
//
//   node e2e-scaffold.mjs <page.html | https://url> [--out tests/e2e/page.spec.ts] [--base-url http://localhost:3000] [--path /]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`e2e-scaffold.mjs — generate a Playwright test scaffold from a page

Usage:
  node e2e-scaffold.mjs <page.html | https://url> [options]

Options:
  --out <file>        Output spec file (default: stdout)
  --base-url <url>    baseURL the tests will run against (default http://localhost:3000)
  --path <route>      Route of this page under baseURL (default: inferred, else /)
  --help, -h          Show this help`);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const target = args[0];
const isUrl = /^https?:\/\//i.test(target);
const html = isUrl ? await (await fetch(target)).text() : fs.readFileSync(path.resolve(target), 'utf8');
const baseUrl = opt('base-url', 'http://localhost:3000');
const route = opt('path', isUrl ? new URL(target).pathname : '/');

// ---------- tiny HTML helpers ----------
const stripTags = (s) => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const has = (tag, name) => new RegExp(`\\s${name}(\\s|=|>|/)`, 'i').test(tag);
const q = (s) => JSON.stringify(s);
const body = html.replace(/<script[\s\S]*?<\/script>/gi, (m) => (/type=["']?(module|text\/javascript)?["']?/.test(m) ? '' : m)).replace(/<!--[\s\S]*?-->/g, '');
const labelsById = {};
for (const m of body.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)) { const f = attr(m[1], 'for'); if (f) labelsById[f] = stripTags(m[2]); }

// ---------- links ----------
const links = [...new Set([...body.matchAll(/<a\b([^>]*)>/gi)].map((m) => attr(m[1], 'href')).filter(Boolean)
  .filter((h) => !/^(#|mailto:|tel:|javascript:|data:)/i.test(h) && !/\$\{|\{\{/.test(h))
  .filter((h) => !/^https?:\/\//i.test(h) || (isUrl && new URL(h).origin === new URL(target).origin))
  .map((h) => (/^https?:\/\//i.test(h) ? new URL(h).pathname + new URL(h).search : h)))].slice(0, 40);

// ---------- forms ----------
const forms = [...body.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].map((m, i) => {
  const inner = m[2];
  const fields = [...inner.matchAll(/<(input|textarea|select)\b([^>]*)>/gi)].map((f) => {
    const t = f[2]; const type = (attr(t, 'type') || (f[1].toLowerCase() === 'input' ? 'text' : f[1].toLowerCase())).toLowerCase();
    const id = attr(t, 'id');
    return { tag: f[1].toLowerCase(), type, id, name: attr(t, 'name'), required: has(t, 'required') || attr(t, 'aria-required') === 'true',
      label: (id && labelsById[id]) || attr(t, 'aria-label') || attr(t, 'placeholder') || attr(t, 'name') || null };
  }).filter((f) => !['hidden', 'submit', 'button', 'reset', 'image', 'file'].includes(f.type));
  // Prefer an explicit type="submit"; otherwise the LAST untyped button (secondary buttons like
  // "Apply coupon" usually come before the primary action and are untyped by mistake).
  const btns = [...inner.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)];
  const explicit = btns.find((b) => /type=["']?submit/i.test(b[1]));
  const untyped = btns.filter((b) => !/type=/i.test(b[1]));
  const inputSubmit = inner.match(/<input\b[^>]*type=["']?submit[^>]*>/i);
  const pick = explicit || untyped[untyped.length - 1];
  const submitText = pick ? (attr(pick[1], 'aria-label') || stripTags(pick[2])) : inputSubmit ? attr(inputSubmit[0], 'value') : null;
  return { index: i, name: attr(m[1], 'aria-label') || attr(m[1], 'id') || attr(m[1], 'name') || `form #${i + 1}`, fields, submitText };
}).filter((f) => f.fields.length);

// ---------- dialogs ----------
const triggers = [...body.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)]
  .filter((m) => /aria-haspopup=["']?dialog|popovertarget=|commandfor=|data-(bs-)?toggle=["']?modal|aria-controls=["'][^"']*(dialog|modal)/i.test(m[1]))
  .map((m) => ({ name: attr(m[1], 'aria-label') || stripTags(m[2]) })).filter((t) => t.name).slice(0, 10);

// ---------- generate ----------
const sampleFor = (f) => ({ email: 'qa.tester@example.test', tel: '+1 555 010 0199', url: 'https://example.test', number: '42', date: '2026-12-05',
  password: 'Test-pass-123!', search: 'test' }[f.type] ?? (f.tag === 'textarea' ? 'Automated test message with enough length.' : 'Test value'));
const fieldLocator = (f) => f.label ? `page.getByLabel(${q(f.label)}, { exact: false }).first()` : f.name ? `form.locator(${q(`[name="${f.name}"]`)})` : null;

let out = `// Generated by web-qa/e2e-scaffold.mjs from ${isUrl ? target : path.basename(target)} — review before trusting.
// Each test must be seen failing once (break the feature, watch it go red) before you rely on it.
import { test, expect } from '@playwright/test';

const ROUTE = ${q(route)};
test.use({ baseURL: process.env.BASE_URL || ${q(baseUrl)} });

test.describe(${q(`page ${route}`)}, () => {
  test('loads without console errors or failed requests', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
    const res = await page.goto(ROUTE);
    expect(res?.status() ?? 200).toBeLessThan(400);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors, errors.join('\\n')).toEqual([]);
  });
`;

if (links.length) out += `
  test('same-site links resolve', async ({ request }) => {
    const links = ${JSON.stringify(links)};
    for (const href of links) {
      const res = await request.get(href);
      expect(res.status(), href).toBeLessThan(400);
    }
  });
`;

for (const f of forms) {
  const located = f.fields.map((x) => ({ ...x, loc: fieldLocator(x) })).filter((x) => x.loc);
  const keep = located.find((x) => !x.required) || located[0];
  out += `
  test(${q(`${f.name}: empty submit is rejected and typed input is kept`)}, async ({ page }) => {
    await page.goto(ROUTE);
    const form = page.locator('form').nth(${f.index});${keep ? `
    const kept = ${keep.loc.replace(/^page\./, 'form.')};
    await kept.fill(${q(sampleFor(keep))});` : ''}
    ${f.submitText ? `await form.getByRole('button', { name: ${q(f.submitText)} }).click();` : `await form.locator('[type=submit], button:not([type=button])').first().click();`}
    // Expect visible validation: invalid fields or an error message, and no navigation away.
    await expect(page).toHaveURL(new RegExp(ROUTE.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&') + '($|[?#])'));
    const invalid = await form.locator('[aria-invalid="true"], :invalid').count();
    expect(invalid, 'no field marked invalid after empty submit').toBeGreaterThan(0);${keep ? `
    await expect(kept).toHaveValue(${q(sampleFor(keep))});` : ''}
  });

  test.fixme(${q(`${f.name}: happy path submits and confirms`)}, async ({ page }) => {
    await page.goto(ROUTE);
    const form = page.locator('form').nth(${f.index});
${located.map((x) => `    await ${x.loc.replace(/^page\./, 'form.')}${x.tag === 'select' ? `.selectOption({ index: 1 })` : ['checkbox', 'radio'].includes(x.type) ? '.check()' : `.fill(${q(sampleFor(x))})`}; // ${x.label || x.name}${x.required ? ' (required)' : ''}`).join('\n')}
    ${f.submitText ? `await form.getByRole('button', { name: ${q(f.submitText)} }).click();` : `await form.locator('[type=submit], button:not([type=button])').first().click();`}
    // TODO: assert the real success signal (confirmation text, redirect, toast, email in test inbox)
    await expect(page.getByText(/thank|success|sent|created|saved/i)).toBeVisible();
  });
`;
}

for (const t of triggers) out += `
  test(${q(`dialog "${t.name}" opens, closes with Esc, returns focus`)}, async ({ page }) => {
    await page.goto(ROUTE);
    const trigger = page.getByRole('button', { name: ${q(t.name)} }).first();
    await trigger.click();
    const dialog = page.getByRole('dialog').first();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
`;

out += `
  test('keyboard: Tab reaches the main content and focus is visible', async ({ page }) => {
    await page.goto(ROUTE);
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toBeVisible();
    const ring = await focused.evaluate((el) => { const s = getComputedStyle(el); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; });
    expect(ring, 'first focusable element has no visible focus indicator').toBe(true);
  });
});
`;

const summary = `links=${links.length} forms=${forms.length} dialogTriggers=${triggers.length}`;
const outFile = opt('out');
if (outFile) { fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true }); fs.writeFileSync(outFile, out); console.error(`[e2e-scaffold] wrote ${outFile} (${summary})`); }
else { process.stdout.write(out); console.error(`[e2e-scaffold] ${summary}`); }
