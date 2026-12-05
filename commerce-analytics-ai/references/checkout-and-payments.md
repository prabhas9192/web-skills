# Checkout, Hosted Payments & Invoices (Checklist §17)

## 1. Hosted Payment Fields & PCI Scope (§17)
- Never render custom HTML `<input>` fields for card PAN, CVV/CVC, or card expiry on your own origin unless certified PCI DSS SAQ D.
- Use **Stripe Elements / Stripe Checkout**, **Razorpay Checkout**, **Adyen Drop-in**, or **Braintree Hosted Fields** so raw cardholder data goes directly over TLS into the PSP iframe/session (SAQ A).
- **Never trust client-supplied prices or totals**: compute cart line items, discounts, taxes, and shipping strictly on the server from product SKUs before creating the PaymentIntent / Order.
- Pass deterministic **idempotency keys** (`orderId + attempt`) to PSP charge/refund endpoints to prevent double-charging on retries.
- Verify webhook signatures using raw request body bytes (`stripe.webhooks.constructEvent`, Razorpay HMAC-SHA256 with `crypto.timingSafeEqual`) before marking orders `paid` or fulfilling goods.

## 2. Pricing, Tax, Shipping & Currency (§17)
- Show itemized subtotal, estimated shipping, and taxes/VAT/GST *before* the payment button — never spring surprise fees on the final confirmation click.
- Format money via `Intl.NumberFormat(locale, { style: 'currency', currency })` and store money in integer minor units (cents/paise) to eliminate IEEE-754 floating-point drift.

## 3. Guest Checkout, Confirmation & Order Status (§17)
- Always offer **Guest Checkout** alongside "Sign in" or post-purchase "Create account to track order" — forced registration is a leading cart-abandonment driver.
- Disable the pay button cleanly during processing (showing `"Processing ₹2,499..."`), show explicit actionable error recovery if a card declines, and land on an order confirmation page with:
  - order ID / timestamp
  - itemized summary & delivery estimate
  - link to live order status lookup
  - matching confirmation email triggered asynchronously (`transactional-email`)

## 4. Refunds, Cancellations & Printable Invoices (§17)
- Surface clear refund/cancellation terms prior to payment (`site-readiness`) and allow self-serve cancellation/refund requests within policy windows.
- Style order confirmation and invoice pages with `@media print` (hiding site nav, sidebars, and cookie banners; widening receipt container; avoiding page breaks mid-row) so `Cmd/Ctrl+P` produces a clean GST/VAT invoice with seller legal name, tax ID, invoice number, and itemized tax breakdown.
