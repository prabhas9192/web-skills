# Menu Engineering: Safe Triangle, Typeahead & IA Testing

Copy-ready implementation modules for production menus plus the Information Architecture (IA) validation workflow.

## 1. Safe Triangle Submenu Guard (TypeScript / JS)

Prevents cascading submenus from closing prematurely during diagonal mouse movement between a parent row and the child submenu panel:

```ts
interface Point { x: number; y: number }

function sign(p1: Point, p2: Point, p3: Point): number {
  return (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
}

export function pointInTriangle(pt: Point, a: Point, b: Point, c: Point): boolean {
  const d1 = sign(pt, a, b), d2 = sign(pt, b, c), d3 = sign(pt, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/**
 * Returns true if the pointer is moving safely inside the diagonal corridor
 * toward the open submenu box (`submenuRect`). Assumes submenu opens to the right
 * (mirror left/right corners if flipped left for viewport collision or RTL).
 */
export function inSubmenuSafeTriangle(
  prevCursor: Point,
  curCursor: Point,
  submenuRect: DOMRect,
  opensLeft = false
): boolean {
  const edgeX = opensLeft ? submenuRect.right : submenuRect.left;
  const topCorner: Point = { x: edgeX, y: submenuRect.top };
  const botCorner: Point = { x: edgeX, y: submenuRect.bottom };
  return pointInTriangle(curCursor, prevCursor, topCorner, botCorner);
}
```

**Integration pattern:**
1. Record recent pointer coordinates (`lastMovePt`) on `pointermove`.
2. When hovering a new sibling parent item while a submenu is open, check `inSubmenuSafeTriangle(anchorPt, curPt, submenuRect)`:
   - If `true`, defer switching for `~200ms` (re-check on timer expiry).
   - If `false` (user moved cleanly vertically or paused outside the corridor), switch immediately.

## 2. Accessible `role="menu"` Keyboard + 500ms Typeahead Controller

```ts
export function attachMenuKeyboard(
  menuEl: HTMLElement,
  triggerEl: HTMLElement,
  closeMenu: () => void
) {
  let typeBuf = '';
  let typeTimer: ReturnType<typeof setTimeout> | undefined;

  const items = () =>
    [...menuEl.querySelectorAll<HTMLElement>(
      '[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemcheckbox"]:not([aria-disabled="true"]), [role="menuitemradio"]:not([aria-disabled="true"])'
    )];

  const focusIdx = (idx: number) => {
    const list = items();
    if (!list.length) return;
    const clamped = ((idx % list.length) + list.length) % list.length;
    list.forEach((el, i) => (el.tabIndex = i === clamped ? 0 : -1));
    list[clamped].focus();
  };

  menuEl.addEventListener('keydown', (e) => {
    const list = items();
    const cur = list.indexOf(document.activeElement as HTMLElement);

    if (e.key === 'ArrowDown') { e.preventDefault(); focusIdx(cur + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusIdx(cur - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusIdx(0); }
    else if (e.key === 'End') { e.preventDefault(); focusIdx(list.length - 1); }
    else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
      triggerEl.focus();
    } else if (e.key === 'Tab') {
      closeMenu(); // Menu acts as a single Tab stop
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // 500ms typeahead character buffer (matches WAI-ARIA APG)
      clearTimeout(typeTimer);
      typeBuf += e.key.toLowerCase();
      typeTimer = setTimeout(() => { typeBuf = ''; }, 500);
      const start = cur >= 0 ? cur + 1 : 0;
      const ordered = [...list.slice(start), ...list.slice(0, start)];
      const match = ordered.find((el) =>
        (el.textContent || '').trim().toLowerCase().startsWith(typeBuf)
      );
      if (match) focusIdx(list.indexOf(match));
    }
  });
}
```

## 3. Split Menu Ordering Pattern (Sears & Shneiderman 1994)

Use when rendering `> 10` items with strongly skewed selection frequency (`Fonts`, `Languages`, `Currencies`, `Saved Filters`, `Emoji/Reaction Pickers`):

```ts
export function buildSplitMenu<T>(
  allItems: T[],
  labelOf: (item: T) => string,
  topIds: string[],
  idOf: (item: T) => string,
  maxPinned = 4
): { frequent: T[]; alphabetical: T[] } {
  const byId = new Map(allItems.map((it) => [idOf(it), it]));
  const frequent = topIds
    .map((id) => byId.get(id))
    .filter((it): it is T => Boolean(it))
    .slice(0, maxPinned);

  // Keep the full A-Z list intact and static so spatial muscle memory never breaks
  const alphabetical = [...allItems].sort((a, b) =>
    labelOf(a).localeCompare(labelOf(b), undefined, { sensitivity: 'base' })
  );
  return { frequent, alphabetical };
}
```

## 4. Validating Menu Hierarchies (Card Sorting → Dendrogram → Tree Testing)

Before locking a complex product IA (`> 15` destinations or a multi-category settings sidebar):
1. **Open / Hybrid Card Sort (15–30 users):** Write one concrete task/feature per card without internal jargon (use `"Team permissions"`, not `"RBAC matrix"`).
2. **Cluster & Dendrogram Inspection:** Run hierarchical cluster analysis; merge categories with `> 75%` co-grouping and split/rename categories showing low agreement (`< 45%`).
3. **Tree Test Before Styling:** Test the plain text tree (`Where would you go to rotate an API token?`). Target **≥ 80% success** and **≥ 75% first-click directness** before building visual megamenus or sidebars.
