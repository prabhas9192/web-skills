# Flagship craft

## Contents
1. Typography
2. Layout & rhythm
3. Media art direction & delivery
4. Motion
5. Section patterns by archetype
6. Copy

---

## 1. Typography

**Choose a face with a voice, then use few sizes of it.**

Open-license families that hold up at flagship level (self-host WOFF2, subset to the scripts you need):
| Voice | Families |
|---|---|
| precise, technical (SaaS, tools) | Inter Display / Inter Variable, Geist, IBM Plex Sans, Mona Sans |
| warm, contemporary (consumer, local premium) | Instrument Sans, Manrope, Plus Jakarta Sans, Figtree, DM Sans |
| editorial, crafted (hospitality, heritage) | Fraunces, Newsreader, Instrument Serif (display), Literata |
| athletic, condensed (sport, cycling, outdoor) | Barlow Condensed, Big Shoulders Display, Oswald, Saira Condensed |
| mono accents (specs, prices, data) | JetBrains Mono, IBM Plex Mono, Geist Mono |
Licensed equivalents used by the benchmarks: Söhne (Stripe), SF Pro (Apple), Trade Gothic (Rapha).

Display scale (fluid):
```css
--display: clamp(3rem, 1.2rem + 6vw, 7.5rem);   /* 48 → 120px */
--h1:      clamp(2.5rem, 1.4rem + 3.6vw, 5rem);  /* 40 → 80px  */
--h2:      clamp(2rem, 1.3rem + 2.2vw, 3.5rem);  /* 32 → 56px  */
--lead:    clamp(1.125rem, 1rem + .4vw, 1.375rem);
```
Tracking by size (sentence case): 16px → 0; 24px → −0.5%; 48px → −1.5%; 72px+ → −2 to −3%.
Tracked caps (Rapha style) only for short labels/headlines: +4 to +8%, weight 600–700, condensed face.
Line-height: display 0.95–1.05; headings 1.1–1.2; body 1.5–1.65. `text-wrap: balance` on headings.
Weights: pick 2–3; consider in-between variable weights (450, 510, 550) for refinement.
Load: `font-display: swap`, preload only the display face's WOFF2, `size-adjust`/`ascent-override`
fallback metrics to avoid layout shift.

## 2. Layout & rhythm
- 12-column grid, max content 1200–1440px, gutters 24–32px; **full-bleed breakouts** for media
  (`grid-column: full`), text stays on the grid.
- Section padding 96–160px desktop, 64–96px mobile. Fewer, taller sections beat many short ones.
- One idea per section: a headline (≤ 8 words), one sentence, one visual. Specs and lists go in
  their own deliberately dense section.
- Asymmetry on purpose: large media 7–8 columns + text 4 columns, alternating; bento grids only
  when each tile is a real product moment.
- Quiet chrome: thin header that becomes translucent (`backdrop-filter`) over media; one primary
  CTA in the header; footer can be rich.

## 3. Media art direction & delivery
Art direction rules (write them into the brief):
- One light: same time of day, same color temperature, same lens feel across all images.
- Real subjects in real use (riders, hands at work, product in context) over isolated cut-outs,
  except product-launch renders on clean backgrounds.
- Crops planned per breakpoint (16:9 desktop hero, 4:5 mobile) via `<picture>` `media` sources.
- Grade images to the palette; the accent appears *in* the photography (a jersey, a frame color).

Delivery:
```html
<picture>
  <source type="image/avif" media="(max-width: 720px)" srcset="hero-m.avif 800w, hero-m@2x.avif 1600w" sizes="100vw">
  <source type="image/avif" srcset="hero.avif 1600w, hero@2x.avif 2880w" sizes="100vw">
  <img src="hero.jpg" width="2880" height="1620" alt="Mechanic truing a road wheel in the workshop"
       fetchpriority="high" decoding="async" style="object-fit:cover">
</picture>
```
- Hero: `fetchpriority="high"`, never lazy. Below the fold: `loading="lazy"`.
- Video hero: `<video autoplay muted loop playsinline poster="hero.avif" preload="metadata">`,
  H.264 MP4 + AV1/WebM, ≤ 4–6 MB, a visible pause button (WCAG 2.2.2), and a still image under
  `prefers-reduced-motion: reduce` or `Save-Data`.
- Text over media: scrim gradient or solid band so contrast passes on every frame; test the
  darkest and lightest frames.

## 4. Motion
Budget: one hero entrance + reveals on scroll + one signature moment. Nothing loops forever
except muted background video (with pause).

Scroll-driven reveal, CSS only, progressive:
```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal { animation: reveal linear both; animation-timeline: view(); animation-range: entry 10% cover 30%; }
    @keyframes reveal { from { opacity: 0; transform: translateY(2rem) scale(.98); } }
  }
}
```
Sticky storytelling: a `position: sticky` media panel while text steps scroll past; swap the
media per step with a class set by `IntersectionObserver` (or scroll-driven timelines).
Hero entrance: stagger headline → sub → media in ≤ 900ms total, `cubic-bezier(.2,.8,.2,1)`.
Page transitions: View Transitions API (`@view-transition { navigation: auto; }` for MPAs).
WebGL/3D only when it *is* the product or the signature (Stripe gradient); always with a static fallback.
Use a library (GSAP, Motion) only for timelines CSS can't express; never for simple fades.

## 5. Section patterns by archetype
**Premium local business (workshop, studio, clinic, restaurant)**
hero photo/video + one claim → proof in numbers (years, jobs done, rating source) → the craft
(process with real photos) → services & prices (dense, scannable) → the people (real names,
real photos, only with consent) → visit (map image, hours, booking) → footer.

**Product launch** — hero render + name → the one feature that matters (full-screen) → 3–5
feature stories (sticky media) → detail bento → specs table → compare → buy.

**SaaS** — claim + live product UI → logos/customers → 3 workflow stories with real UI →
integrations → proof (case study numbers) → pricing → CTA.

**Portfolio** — name + one-line positioning → 3–6 case studies as large media → about → contact.

## 6. Copy
- One confident claim, specific to this business: "Most bikes back the same day" beats
  "Quality service you can trust".
- Specifics create soul: real numbers, real places, real names (with consent), real prices.
- Short. Headlines ≤ 8 words; one supporting sentence; no hype words.
