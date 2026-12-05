# Keyboard shortcuts, hotkeys, and command architecture

Keyboard shortcuts are not scattered `window.addEventListener('keydown')` calls bolted onto components. At production scale — across views, modals, platforms, international layouts, and assistive tech — shortcuts must be an **application-wide Command Architecture** driven by a single source of truth.

## Contents
1. Universal cross-platform shortcut grammar
2. Platform differences & browser-locked keys
3. Production traps (i18n, AltGr, IME, editable targets)
4. Accessibility (WCAG 2.1.4, screen readers, roving tabindex)
5. Scaling architecture: Command Registry + keymaps + sequences
6. Discoverability & progressive onboarding
7. Review checklist

---

## 1. Universal cross-platform shortcut grammar

Use a logical primary modifier token **`Mod`** (`⌘` on macOS, `Ctrl` on Windows/Linux). Never violate Tier 1–2 muscle memory.

| Tier | Domain | Universal bindings | Rules |
|---|---|---|---|
| **Tier 1: Sacred OS / text** | Editing & clipboard | `Mod+C/X/V`, `Mod+Shift+V` (plain paste), `Mod+Z` (undo), `Mod+Shift+Z` **and** Windows `Ctrl+Y` (redo), `Mod+A`, `Mod+F`, `Mod+S`, `Mod+P` | Never repurpose inside text contexts. Intercept `Mod+S` only to run your app's own save (preventing browser Save Page). |
| **Tier 2: App chrome & discovery** | Global UI | `Mod+K` (command palette), `/` (focus search), `?` (shortcut cheatsheet), `Esc` (close / cancel / deselect / blur), `Mod+,` (settings), `Mod+\` or `Mod+B` (sidebar toggle), `Mod+Enter` (submit form/comment) | `Mod+K` is the modern universal entry point. `Esc` unwinds exactly one overlay/selection layer per press. |
| **Tier 3: List triage** | Mail, issues, tables | `J`/`K` (next/prev), `Enter`/`O` (open), `X` (select), `C` (create), `E` (archive), `Backspace` (delete), `G → <key>` (go-to sequences: `G I`, `G H`, `G S`) | Guard strictly outside editable fields **and** obey WCAG 2.1.4 (Section 4). |
| **Tier 4: Canvas & IDE** | Spatial tools & editors | `Space+Drag` (pan), `Mod+=` / `Mod+-` / `Mod+0` (zoom), `V` (select), `H` (hand), `Mod+D` (duplicate / next match), `Mod+P` (quick open), `Mod+/` (toggle comment), `Alt+Up/Down` (move line), `Tab`/`Shift+Tab` (indent) | Use physical `event.code` for spatial tool clusters; show localized keycaps via `getLayoutMap()`. |
| **Tier 5: Browser / OS locked** | Tabs & windows | `Mod+W`, `Mod+T`, `Mod+Shift+T`, `Mod+N`, `Mod+L`, `Mod+Q`, `Mod+Tab`, `Alt+Tab`, `Mod+1..9` | Browsers block `preventDefault()` to prevent tab trapping. Never rely on these in standard web apps. |

*(In Electron/Tauri desktop builds you can reclaim `Mod+W`/`Mod+T`. In fullscreen Chromium apps like remote desktops/games, `navigator.keyboard.lock(["KeyW", "KeyT", "Escape"])` requires active `requestFullscreen()`.)*

---

## 2. Platform differences people forget

- **Redo on Windows/Linux:** Bind **both** `Ctrl+Shift+Z` and `Ctrl+Y`; macOS uses `⌘+⇧+Z`.
- **macOS native text shortcuts:** `Ctrl+A` (line start), `Ctrl+E` (line end), `Ctrl+K` (kill to line end), `Ctrl+P/N` (up/down) work natively in macOS text inputs — don't hijack bare `Ctrl+<letter>` inside inputs on macOS.
- **Display symbols, not raw strings:** Render OS-appropriate keycaps (`⌘ K` on macOS, `Ctrl K` on Windows/Linux) dynamically from the registry; never hardcode `"Cmd+K"` in static text.

---

## 3. Real-world production traps

### A. `event.key` vs. `event.code` (International layouts)
- `event.key` is the **logical character** (`"z"`, `"я"`, `"@"`). Breaking trap: `e.key === 'z'` stops working completely when the user switches to Russian, Arabic, Greek, or Hebrew.
- `event.code` is the **physical key position** (`"KeyZ"`, `"KeyW"`). Breaking trap: `e.code === 'KeyZ'` puts Undo on the wrong key for French AZERTY and German QWERTZ users.
- **Production rule:**
  - Use **layout-aware logical matching** for mnemonic text shortcuts (`Mod+Z/C/V/S`) on Latin layouts, falling back to `event.code` on non-Latin scripts.
  - Use **physical `event.code`** for spatial/positional clusters (`WASD`, `Mod+[` / `]`, `Mod+1..9`, canvas tools).
  - Use `navigator.keyboard?.getLayoutMap()` (when available) to display the actual glyph printed on the user's keyboard in tooltips and cheatsheets.

### B. The European `AltGr` trap
On German, French, Spanish, Polish, and Nordic Windows keyboards, typing `@`, `{`, `}`, `[`, `]`, `\`, `~`, `|` uses `AltGr`, which browsers report as **`e.ctrlKey && e.altKey`**.
- **Hard rule:** **Never ship default `Ctrl+Alt+<printable>` shortcuts** on Windows/web — they silently break typing `@` and `{}` for millions of European users. Suppress matching whenever `e.getModifierState?.('AltGraph')` is active.

### C. CJK IME composition & dead keys (`isComposing`)
While typing Chinese, Japanese, Korean, or accented European dead-key sequences, pressing `Enter` commits the IME candidate and `Esc` dismisses the candidate popup — **not** your form or modal.
- Always guard the dispatcher at the very top (including `keyCode === 229` for legacy WebKit/Safari edge cases):
  ```ts
  function isIMEComposing(e: KeyboardEvent, lastCompEndMs = 0): boolean {
    return e.isComposing || e.keyCode === 229 || (performance.now() - lastCompEndMs < 50);
  }
  ```

### D. Shadow DOM-safe editable target guarding
`e.target.tagName === 'INPUT'` fails inside Shadow DOM (retargeted to host) and misses rich-text editors (`ProseMirror`, `TipTap`, `Lexical`). Inspect `composedPath()` and maintain an explicit allowlist of shortcuts permitted inside inputs (`Esc` to blur, `Mod+Enter` to submit, `Mod+S` to save):
```ts
function isEditableTarget(e: KeyboardEvent): boolean {
  const el = (e.composedPath?.()[0] ?? e.target) as HTMLElement | null;
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(
      (el as HTMLInputElement).type
    );
  }
  return Boolean(el.closest('[role="textbox"], [contenteditable="true"]'));
}
```

---

## 4. Accessibility (WCAG 2.1.4 & assistive tech)

Single-character shortcuts (`J`, `K`, `E`, `C`, `/`, `?`) conflict with **NVDA/JAWS browse-mode navigation** (`H` heading, `B` button, `F` form, `K` link, `L` list) and cause catastrophic accidental actions for **voice-control users** (speaking a sentence types bare letters into the page).

- **WCAG 2.1.4 Character Key Shortcuts (Level A — mandatory):** Every shortcut made only of printable characters (even with `Shift`) **must** satisfy at least one of:
  1. **Turn off:** a global setting to disable single-character shortcuts.
  2. **Remap:** let the user remap it to include a non-printable modifier (`Ctrl`, `Alt`, `Meta`).
  3. **Active only on focus:** only active when its specific component/region has focus (e.g. `K` pauses only when the video player is focused).
- **`aria-keyshortcuts`:** Add standard ARIA shortcut strings (`aria-keyshortcuts="Control+K"`) to buttons/menu items so screen readers announce them — but remember `aria-keyshortcuts` **does not satisfy WCAG 2.1.4** by itself.
- **Composite widgets & roving `tabindex`:** Toolbars, menus, tablists, listboxes, and data grids use **roving `tabindex`** (`tabindex="0"` on the active item, `tabindex="-1"` on siblings; Arrow keys navigate inside, `Tab` moves cleanly to the next widget). Never create a keyboard trap (WCAG 2.1.2).

---

## 5. Scaling architecture: Command Registry + keymaps

Never scatter `keydown` listeners across components. Use **one global dispatcher** backed by a decoupled **Command Registry** and **layered keymaps** so six surfaces stay automatically in sync:
1. Keyboard dispatcher
2. `Mod+K` command palette (fuzzy search + shortcut badges)
3. Toolbars & context menus
4. Hover tooltip `<kbd>` hints
5. Context-aware `?` cheatsheet
6. User keybinding remapper + JSON export

```ts
export interface Command {
  id: string;                              // "issue.archive"
  title: string;                           // "Archive issue"
  category: string;                        // "Issues"
  when?: string;                           // "listFocus && hasSelection && !modalOpen"
  allowInInput?: boolean;                  // true only for Esc, Mod+Enter, Mod+S
  run: (ctx: AppContext) => void | Promise<void>;
}

export interface Keybinding {
  commandId: string;                       // or "-issue.archive" tombstone to unbind a default
  key: string;                             // "g i" or "mod+k"
  mac?: string;                            // optional macOS override
  matchMode?: 'logical' | 'physical';      // mnemonic vs. spatial event.code
  when?: string;                           // overrides or narrows command.when
  source: 'default' | 'plugin' | 'user';
}
```

### Key scaling mechanisms
- **Hierarchical scope stack + `when` clauses:** Track active contexts (`global < view < panel < editor < modal/palette`). Opening a modal pushes a scope onto the stack, pausing lower bindings; `Esc` pops the top scope and restores focus.
- **Precedence layers:** `Active modal scope > User override > Plugin/extension > Default`. Support tombstone unbinding (`"-command.id"`).
- **Multi-key sequence (chord) state machine:** Index sequences (`g i`, `g d`, `mod+k mod+s`) in a prefix trie with a **`~900ms` timeout**, reset on `Esc`/blur/unknown key, and display a quiet bottom-corner chord HUD (`G → I Inbox · D Drafts · S Settings`). **Enforce prefix invariance:** a key cannot be both an instant single-key command and a sequence prefix in the same `when` scope.
- **Build-time CI conflict linter:** Fail CI if two default commands bind the same key in overlapping `when` scopes, introduce a prefix collision, use `Ctrl+Alt+<printable>`, or bind a browser-locked key (`Mod+W/T/N/L`).

---

## 6. Discoverability & progressive onboarding

Users have a strong production bias — they won't read a shortcut manual before working. Teach shortcuts inside the workflow:
1. **Quiet global access (`Mod+K`):** Keep `Mod+K` working silently via `aria-keyshortcuts` without broadcasting raw `(Ctrl+K)` / `(⌘K)` parentheticals inside primary header buttons on public editorial, university, commerce, or marketing sites — label the button cleanly (`Search`, `Quick finder`). Reserve visible shortcut hints for developer/productivity tools, tooltips, menu items, and right-aligned `<kbd>` badges inside an opened palette.
2. **Dynamic `<kbd>` tokens in tooltips & menus:** Style `<kbd>` as an atomic design-system component (monospace, `tabular-nums`, crisp 1px border, subtle surface tint, live-bound to the registry).
3. **Context-filtered `?` cheatsheet:** Show shortcuts active on the *current screen* at the top; make the sheet searchable.
4. **Rate-limited behavioral nudges:** Optional — after a user clicks the same high-frequency button 3–5 times in one session, show a quiet dismissible hint once (*"Tip: press `E` to archive"*), with a permanent opt-out.

---

## 7. Review checklist

- [ ] One centralized Command Registry drives dispatcher, `Mod+K` palette, tooltips, menus, and `?` cheatsheet.
- [ ] `Mod` normalizes `⌘` (macOS) vs. `Ctrl` (Win/Linux); both `Ctrl+Shift+Z` and `Ctrl+Y` trigger Redo on Win/Linux.
- [ ] Dispatcher guards IME composition (`e.isComposing || e.keyCode === 229`), `AltGr`, and Shadow DOM editable targets (`composedPath()`).
- [ ] Zero default `Ctrl+Alt+<printable>` bindings; zero reliance on browser-locked keys (`Mod+W/T/N/L/Tab`).
- [ ] Every single-character shortcut satisfies WCAG 2.1.4 (turn-off toggle, remap, or focus-only scoping).
- [ ] Modals/palettes isolate keyboard dispatch and pop cleanly one layer per `Esc`.
- [ ] Multi-key sequences have a `~900ms` timeout, chord HUD, and zero prefix collisions in the same scope.
- [ ] Shortcuts trigger optimistic visual feedback within `<100ms` and show live OS-formatted `<kbd>` badges.
