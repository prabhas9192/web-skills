---
name: auth-and-privacy
description: "Use when implementing or auditing login/signup flows, passwordless/MFA auth, session safety, cookie/GPC consent compliance, or GDPR/CCPA/India DPDP user data export, deletion, and retention workflows."
---

# Auth & Consumer Data Rights

Combines hard authentication UX/security with multi-jurisdiction consumer privacy & data-rights automation.

## Scripts

```bash
node scripts/auth-audit.mjs <login-page.html> --strict
node scripts/privacy-rights-audit.mjs <project-dir> --strict
```

## Key References

- Auth hardening, OAuth/passkeys & password-manager compliance: `references/auth-hardening.md`, `references/flows.md`, `references/security.md`
- Regulatory playbooks: `references/gdpr.md`, `references/ccpa.md`, `references/india.md`
