# India

## Contents
1. DPDP Act 2023 + DPDP Rules 2025
2. Consumer Protection (E-Commerce) Rules 2020
3. IT Rules 2021 (intermediaries)
4. Retention conflicts (GST, Income Tax, Companies Act, KYC)

## 1. Digital Personal Data Protection Act 2023 + Rules 2025

Applies to digital personal data processed in India, and to processing outside India when offering goods/services to people in India.

**Commencement (Rules notified 13/14 Nov 2025, G.S.R. 846(E)) — say which phase applies:**
| From | What binds |
|---|---|
| 13 Nov 2025 | Rules 1, 2, 17–21 (definitions, Data Protection Board) |
| 13 Nov 2026 | Consent Manager registration |
| ~13 May 2027 | Everything a fiduciary builds: notice, consent, rights, grievance (r.14), security (r.6), breach (r.7), retention/erasure (r.8), children (r.10) |

So the DPDP duties below are "build now, enforceable from May 2027". Already in force today and often missed: **CERT-In Directions (Apr 2022)** — report cyber incidents to CERT-In within **6 hours** of noticing them, and keep ICT system logs for a rolling **180 days** (within India or producible to CERT-In).

**Roles:** Data Principal (the user), Data Fiduciary (decides purpose — you), Data Processor (vendor processing on your behalf; you stay responsible for it), Consent Manager (registered intermediary users may use to give/withdraw consent).

**Notice (s.5 + Rules):** standalone, clear, itemised description of the personal data and specific purposes; how to withdraw consent, exercise rights and complain to the Board. Available in English or any of the 22 Eighth Schedule languages.

**Consent (s.6):** free, specific, informed, unconditional, unambiguous, clear affirmative action, limited to necessary data. Withdrawal must be as easy as giving consent; on withdrawal stop processing (and make processors stop) within a reasonable time. "Legitimate uses" (s.7) cover some processing without consent, e.g. data the user voluntarily provided for a specified purpose, legal compliance.

**Rights of the Data Principal:**
- s.11 Access: summary of personal data and processing activities; identities of all fiduciaries/processors it's shared with and what was shared.
- s.12 Correction, completion, updating and erasure. Erase unless retention is necessary for the purpose or required by law.
- s.13 Grievance redressal: readily available means; Rules require response within a period not exceeding **90 days**. User must exhaust this before going to the Board.
- s.14 Nominate another person to exercise rights on death or incapacity.
- Publish on the website/app how to exercise rights and the business contact (DPO for Significant Data Fiduciaries) who answers questions.

**Duties of the Data Principal (s.15):** no false complaints/impersonation — you may verify identity.

**Security (s.8(5) + Rules):** reasonable safeguards incl. encryption/obfuscation/masking, access control, logs and monitoring, backups for continuity; retain access/traffic logs for at least **1 year**; contracts with processors containing safeguards. Penalty for failing safeguards: up to **₹250 crore**.

**Breach (s.8(6) + Rule 7):** inform each affected Data Principal without delay (nature, extent, timing, consequences, mitigation, contact) and the Board without delay; detailed report to the Board within **72 hours** of becoming aware. Penalty for failure: up to ₹200 crore. (Rule 7 binds from ~May 2027; the CERT-In 6-hour report applies now and is separate — a real breach may need both.)

**Retention (s.8(7) + Rule 8 / Third Schedule):** erase once the purpose is no longer served or consent is withdrawn, unless law requires retention; make processors erase too. Large e-commerce entities (≥2 crore registered users in India; sellers on a marketplace aren't counted as the entity), online gaming intermediaries (≥50 lakh) and social media intermediaries (≥2 crore) must erase after **3 years** of inactivity — counted from the latest of: the user's last contact, their last exercise of a right, or the Rules' commencement — with **48 hours'** prior notice to the user. Rule 8(3) separately keeps personal data, traffic data and logs for at least 1 year for state purposes.

**Children & persons with disability (s.9):** under 18 = child. Verifiable parental/guardian consent before processing; no tracking, behavioural monitoring or targeted advertising directed at children; no processing likely to harm a child's well-being.

**Significant Data Fiduciaries (s.10):** notified by government by volume/sensitivity; need India-based DPO, independent auditor, annual DPIA and audit.

**Penalties:** up to ₹250 crore per instance (Schedule); ₹200 crore for breach-notification or children's-data failures; ₹50 crore for other failures.

## 2. Consumer Protection (E-Commerce) Rules 2020

For e-commerce entities selling to Indian consumers:
- Appoint a **Grievance Officer**; display name, contact, designation on the platform.
- Acknowledge complaints within **48 hours**, redress within **1 month**.
- Show seller details, return/refund/exchange/warranty policy, total price breakup; no fake reviews, no pre-ticked consent for purchases ("dark patterns" — see CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023: no forced action, drip pricing, confirm-shaming, subscription traps — cancellation must be as easy as sign-up).

## 3. IT (Intermediary Guidelines) Rules 2021

If the app is an intermediary (hosts user content): publish privacy policy/terms, grievance officer; acknowledge complaints within **24 hours**, dispose within **15 days**; retain user registration data 180 days after account cancellation.

## 4. Retention conflicts — what you must keep even after "delete my account"

| Record | Law | Keep for |
|---|---|---|
| Invoices, books of account, GST records | CGST Act s.36 | **72 months** from the due date of the annual return for that year (longer if under appeal/investigation) |
| Books of account (business) | Income Tax Act s.44AA / Rule 6F | 6 years from end of the relevant assessment year (longer if reassessment pending) |
| Company books | Companies Act s.128(5) | 8 financial years |
| KYC / transaction records (regulated entities) | PMLA + RBI KYC Directions | 5 years after the relationship ends / transaction |
| Intermediary registration data | IT Rules 2021 r.3(1)(h) | 180 days after cancellation |
| Security / access logs | DPDP Rules 6(1)(e), 8(3) | ≥ 1 year (from ~May 2027) |
| ICT system logs | CERT-In Directions 2022 | rolling 180 days (now) |

Pattern for a billing app: on deletion, erase the customer's login, profile extras, marketing consent, analytics IDs and notes; keep only the invoice fields the law requires (name, address, GSTIN, invoice lines, tax amounts) in a locked archive with `purge_after = due_date_of_annual_return(FY) + 72 months`, and tell the user. Note: when the app user is a *business* issuing invoices to *its* customers, the business is the fiduciary for those end-customers — the app is a processor and should give the business tools to fulfil their customers' requests.
