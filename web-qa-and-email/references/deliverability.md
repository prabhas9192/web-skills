# Deliverability

## Domain authentication
| Record | Where | What good looks like |
|---|---|---|
| SPF | TXT on the sending domain | one record: `v=spf1 include:<provider> -all` (or `~all` while testing); ≤ 10 DNS lookups total |
| DKIM | TXT at `<selector>._domainkey.<domain>` | provided by the email service; 2048-bit keys; rotate yearly |
| DMARC | TXT at `_dmarc.<domain>` | start `v=DMARC1; p=none; rua=mailto:dmarc@<domain>`, move to `p=quarantine` then `p=reject` once reports are clean |
| MX | domain | exists if you receive replies; otherwise set a reply-to that does |
| Return-Path / bounce domain | provider setting | aligned subdomain (e.g. `bounce.example.com`) so SPF aligns |

Alignment: the `From:` domain must match (or be a subdomain parent of) the DKIM `d=` domain or the
SPF return-path domain — that's what DMARC checks.

## Bulk sender rules (Gmail & Yahoo, since Feb 2024; others follow)
- SPF **and** DKIM, DMARC record with at least `p=none`, aligned `From:`.
- One-click unsubscribe (`List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click`)
  on marketing/subscribed mail, honored within 2 days.
- Spam complaint rate under 0.3% (aim < 0.1%) — check Google Postmaster Tools.
- Valid forward and reverse DNS for sending IPs (handled by reputable providers).

## Separate streams
- Send transactional mail (resets, receipts) and marketing mail from **different subdomains or
  provider streams** (`mail.example.com` vs `news.example.com`) so a marketing complaint spike
  never delays a password reset.
- Use a reputable provider (Postmark, Resend, SES, SendGrid, Mailgun, Cloudflare Email Service)
  rather than sending from the web server.

## Content signals that hurt
- Image-only emails, URL shorteners, mismatched link text vs. href domain, attachments on
  first contact, all-caps subjects, missing plain-text part, sending to unverified/purchased lists.

## Monitoring
- Bounces and complaints via provider webhooks → suppress addresses automatically.
- DMARC aggregate reports (use a parser service) to catch spoofing or misconfigured senders.
- Seed-test critical emails monthly (reset, verification) — silent failure here locks users out.
