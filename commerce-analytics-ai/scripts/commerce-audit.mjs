#!/usr/bin/env node
// commerce-audit.mjs — Audits PCI hosted-payment boundaries, upfront tax/shipping/currency disclosure,
// guest checkout availability, printable invoice/receipt print styles, and webhook signatures/idempotency.
// Zero external dependencies (Node 18+).
//
// Usage:
//   node commerce-audit.mjs <./project-dir | ./checkout.html> [--json out.json] [--strict]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log(`commerce-audit.mjs — E-commerce & payment safety auditor

Usage:
  node commerce-audit.mjs <./project-dir | ./checkout.html> [--json out.json] [--strict]`);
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
const ignoreDirs = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage']);
if (fs.statSync(resolved).isFile()) files.push(resolved);
else {
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      if (ignoreDirs.has(ent.name)) continue;
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (/\.(?:html?|css|js|mjs|ts|tsx|jsx)$/i.test(ent.name)) files.push(p);
    }
  };
  walk(resolved);
}

const fails = [];
const warns = [];

let anyPrintStyle = false;
let anyCheckoutPage = false;
let anyReceiptPage = false;
let anyLoginWallCheckout = false;
let anyGuestOption = false;

for (const fp of files) {
  const rel = path.relative(resolved, fp) || path.basename(fp);
  const src = fs.readFileSync(fp, 'utf8');

  if (/@media\s+print\b|media=["']print["']/i.test(src)) anyPrintStyle = true;

  // 1. Raw card fields (PCI risk)
  const rawCardInputs = src.match(/<input\b[^>]*\b(?:autocomplete=["']?(?:cc-number|cc-csc|cc-exp)["']?|name=["']?(?:card_?number|cvv|cvc|card_?exp)["']?)[^>]*>/gi) || [];
  if (rawCardInputs.length > 0 && !/stripe|razorpay|adyen|braintree/i.test(rawCardInputs.join(' '))) {
    fails.push(`[${rel}] Raw <input> for card number/CVV detected (${rawCardInputs.length}) — use hosted payment fields (Stripe Elements / Razorpay Checkout)`);
  }

  // 2. Float arithmetic on total without minor units or Intl currency formatting on checkout views
  if (/checkout|cart|payment|billing|order/i.test(rel) || /<form\b[^>]*checkout|place\s+order|pay\s+now/i.test(src)) {
    anyCheckoutPage = true;
    const isHtml = /\.html?$/i.test(fp);
    if (isHtml) {
      const hasTaxOrShipping = /\b(?:tax|vat|gst|shipping|delivery)\b/i.test(src);
      const hasTotal = /\btotal\b/i.test(src);
      if (hasTotal && !hasTaxOrShipping) {
        fails.push(`[${rel}] Checkout shows Total without upfront tax/GST/VAT and shipping breakdown`);
      }
      if (/\b(?:sign in|log in)\b/i.test(src) && !/\bguest\b/i.test(src)) {
        anyLoginWallCheckout = true;
      }
      if (/\bguest\s+checkout|continue\s+as\s+guest\b/i.test(src)) {
        anyGuestOption = true;
      }
    }
    if (/\.toFixed\(2\)/.test(src) && !/Intl\.NumberFormat/.test(src)) {
      warns.push(`[${rel}] Uses .toFixed(2) instead of locale-aware Intl.NumberFormat for currency display`);
    }
  }

  if (/receipt|invoice|order-confirmation/i.test(rel)) {
    anyReceiptPage = true;
    if (/\.html?$/i.test(fp) && !/@media\s+print\b|media=["']print["']/.test(src)) {
      warns.push(`[${rel}] Order confirmation/invoice page lacks local @media print styles`);
    }
  }

  // 3. Payment / Webhook endpoint verification
  if (/stripe|razorpay/i.test(src) && /webhook/i.test(rel + src.slice(0, 600))) {
    if (!/constructEvent|verifyWebhookSignature|timingSafeEqual|hmac/i.test(src)) {
      fails.push(`[${rel}] Payment webhook handler shows no signature verification (constructEvent / HMAC timingSafeEqual)`);
    }
  }
  if (/(?:paymentIntents\.create|charges\.create|refunds\.create|orders\.create)/i.test(src) && !/idempotencyKey|Idempotency-Key/i.test(src)) {
    fails.push(`[${rel}] Payment/refund API call missing explicit idempotencyKey`);
  }
}

if (anyLoginWallCheckout && !anyGuestOption) {
  warns.push('Checkout prompts sign-in without an explicit Guest Checkout option');
}
if ((anyCheckoutPage || anyReceiptPage) && !anyPrintStyle) {
  fails.push('Commerce/receipt flow has no @media print styles for printable receipts/invoices');
}

const score = Math.max(0, 100 - fails.length * 15 - warns.length * 4);
console.log(`[commerce-audit] ${path.basename(resolved)} | score=${score} files=${files.length} fails=${fails.length} warns=${warns.length}`);
for (const f of fails) console.log(`  ✗ ${f}`);
for (const w of warns) console.log(`  ! ${w}`);
if (jsonPath) fs.writeFileSync(path.resolve(jsonPath), JSON.stringify({ target, score, fails, warns, filesScanned: files.length }, null, 2));
if (strict && fails.length > 0) process.exit(1);
