# Strategy, IA & Jurisdictions (Checklist §0 & §21)

## 1. Before Any Code
Answer five questions in one page (`assets/site-brief.md`) before scaffolding routes or visual styles:
1. **Primary action**: What single action defines success (paid checkout, qualified demo request, newsletter activation, SaaS trial)? Secondary links never compete visually with this CTA.
2. **Audience & top tasks**: Identify the top 3 visitor jobs in order of revenue/mission impact. Structure above-the-fold layout and top nav directly around those 3 tasks—not internal org charts.
3. **Content inventory & owners**: Every route lists a named human owner (not "Marketing team") and a review frequency (e.g. Pricing = quarterly, Docs = per release, Legal = annual). Never publish routes whose copy owner is missing.
4. **Information architecture & URL hygiene**:
   - Use lowercase kebab-case nouns (`/pricing`, `/docs/webhooks`, `/customers/fintech`).
   - Avoid dates in evergreen product URLs (`/blog/2026/...` only if chronological archive matters; otherwise `/guides/...`).
   - Limit primary navigation depth to 2 levels (`Section -> Item`).
5. **Redirects on redesign (`301` map)**:
   - Export all indexed/linked legacy URLs from Search Console + analytics + sitemap *before* deploy.
   - Map every retired path 1-to-1 to the closest surviving semantic match (`301 Permanent`), never bulk-redirecting everything to `/`.
   - Zero multi-hop chains (`A -> B -> C` wastes crawl budget; collapse to `A -> C`) and zero self-loops.
   - On launch day, verify Search Console property ownership, submit updated `sitemap.xml`, and monitor 404 logs for 14 days.

## 2. Jurisdiction Decision Matrix
Match visitor markets + company entity location before choosing analytics, forms, or legal footer links:

| Market / Law | Trigger | Mandatory Requirements |
|---|---|---|
| **EU / UK GDPR + ePrivacy** | Company in EEA/UK OR targets/monitors EEA/UK residents | Prior opt-in consent before non-essential cookies/scripts; equal Layer-1 Accept/Reject; footer consent withdrawal; Privacy Notice + lawful basis; DSR export/delete (`consumer-data-rights`) |
| **European Accessibility Act (EAA, June 2025)** | Consumer-facing SaaS, e-commerce, banking, transport, or e-books sold in the EU (outside micro-enterprises `< 10` staff AND `< €2M` turnover) | WCAG 2.1/2.2 AA compliance + public **Accessibility Statement** (`site-readiness`) |
| **DE / AT / CH Impressum** | Commercial websites directed at Germany, Austria, or Switzerland | Dedicated **Imprint / Impressum** page linked from every page: legal entity name, street address (not just P.O. Box), direct contact email/phone, commercial register & VAT ID |
| **California CCPA / CPRA** | Revenue > $25M, >= 100k CA consumers/yr, or >= 50% revenue from data sales/sharing | "Your Privacy Choices" opt-out link; honor browser **`Sec-GPC: 1`** signal automatically |
| **India DPDP Act** | Processing digital personal data in India or offering goods/services in India | Clear itemized notice before/at collection; clear affirmative consent; easy withdrawal link; verifiable parental consent for under-18 where applicable; Grievance Officer contact |
| **COPPA / GDPR-K (Minors)** | Services likely accessed by under-13 (US) or under-13..16 (EU) | Neutral age gate before collecting personal data; zero behavioral ad profiling of minors; parental consent workflow |
