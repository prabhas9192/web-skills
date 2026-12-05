# Browser & device matrix

## Minimum matrix
| Engine / device | Why | How |
|---|---|---|
| Chrome (desktop + Android) | majority share | Playwright chromium + one real Android phone |
| Safari iOS | every iPhone browser uses WebKit; most "works on my machine" bugs live here | Playwright webkit + a real iPhone |
| Safari macOS | WebKit desktop quirks | Playwright webkit |
| Firefox | Gecko differences, privacy defaults | Playwright firefox |
| Samsung Internet | large Android share in many markets | real device or BrowserStack |
| Windows high-contrast / forced colors | accessibility | Edge with contrast theme on |
| Low-end Android (2–4 GB RAM) | real performance | real device, Chrome DevTools CPU 4× throttle as a proxy |

Check browser share for *your* audience in analytics before cutting the matrix.

## Known traps by platform
**iOS Safari**
- `100vh` includes the hidden toolbar — use `100dvh`/`svh`.
- Inputs under 16px font trigger zoom on focus.
- On-screen keyboard covers fixed bottom bars and inputs — use `visualViewport` or `interactive-widget=resizes-content` and scroll the field into view.
- `position: fixed` + keyboard + scroll can jump; test modals with inputs.
- `:hover` styles stick after tap — wrap in `@media (hover: hover)`.
- Date/time inputs render native pickers; don't style them away.
- Autoplay video needs `muted playsinline`.
- Backdrop-filter and large blurs can be slow on older devices.
- Private mode: storage may throw or be wiped — wrap in try/catch.

**Android Chrome**
- Back button/gesture closes the app if you trap history wrongly; dialogs should close on back.
- Autofill paints yellow/blue backgrounds — style with `:autofill` carefully, keep contrast.
- Varying font scaling (users set 130%+) — layout must reflow.

**Firefox**
- Different scrollbar styling (`scrollbar-width`/`scrollbar-color`, not `::-webkit-scrollbar`).
- Stricter tracking protection may block third-party scripts/fonts — site must still work.
- Some newer CSS (e.g. anchor positioning) may lag — keep fallbacks.

**Desktop Safari**
- Older WebKit versions in the wild lag on new CSS/JS — check caniuse for anything new.
- `gap` in flexbox, `:has()`, `dialog` are fine in current versions; test what your analytics shows.

**Everywhere**
- Zoom to 200% and 400% (WCAG reflow), OS font size large, reduced motion on, dark mode on.
- Slow 3G throttling for loading states; offline mode for PWAs.
- Ad/tracker blockers on — critical flows must not depend on blocked scripts.

## Manual device pass script (15 minutes per device)
1. Load home, scroll everything, rotate the phone.
2. Open nav, every menu, every dialog; close each with the platform's back gesture.
3. Complete each critical flow once, including one validation error.
4. Type in every input with the on-screen keyboard — nothing hidden behind it.
5. Turn on large text and dark mode; repeat step 1 quickly.
6. Note issues with screenshot, device, OS and browser version.
