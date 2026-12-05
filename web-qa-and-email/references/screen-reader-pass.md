# Real Screen-Reader Verification Protocol (Checklist §10)

Automated accessibility checks catch missing labels, contrast, and focus traps — they **cannot** verify whether announcements make sense to a listener or sound overly verbose. Run a manual pass on critical flows (`signup`, `checkout`, primary navigation, main modal/menu) before major releases.

## 1. Platform Matrix
| OS | Screen Reader + Browser Pairing | Quick Toggle |
|---|---|---|
| macOS | **VoiceOver** + Safari | `Cmd + F5` |
| iOS | **VoiceOver** + Mobile Safari | Side-button / Home triple-click |
| Windows | **NVDA** (free) + Firefox or Chrome | `Ctrl + Alt + N` |
| Android | **TalkBack** + Chrome | Hold both volume keys 3s |

## 2. Five-Minute Key-Flow Checklist
1. **Landmarks & Headings Rotor**: open the Elements/Headings list (`VO+U` in VoiceOver, `NVDA+F7` in NVDA). Verify 1 `<h1>`, logical `<main>`, `<nav>`, `<footer>`, and descriptive section headings — never `"Learn more"` repeated 5 times out of context.
2. **Keyboard-Only + Screen Reader Navigation**: step via `Tab` and arrow keys through top nav menus, filters, sortable table headers, and form controls. Every focus stop announces **Name + Role + Value/State** (`"Email address, edit text, invalid entry"`, `"Billing menu button, collapsed"`).
3. **Forms & Validation**: submit empty/invalid -> focus lands in summary or first invalid input, and the exact error message is read aloud via `aria-describedby` + `role="alert"` / `aria-live`.
4. **Dialogs & Drawers**: opening announces the dialog title (`role="dialog"`, `aria-labelledby`), focus stays inside, and closing returns announcement to the triggering button.
5. **Async Updates & Toasts**: loading state changes, search result counts, and non-modal toast notifications (`role="status" aria-live="polite"`) announce once cleanly without interrupting typing.
