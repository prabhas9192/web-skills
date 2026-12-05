# Repo Setup, Code Quality, Code Splitting & RUM (Checklist §2 & §11)

## 1. Git & Review Discipline (§2)
- Enable branch protection on `main`/`master`: require passing CI status checks, >= 1 pull-request review on team repos, and disable force-pushes.
- Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`) or clear atomic PR titles so changelogs and bisect/reverts stay traceable.
- Enforce pre-commit or CI checks for formatting, lint, and type safety (`husky`/`lefthook` or CI step) so broken builds never land on `main`.

## 2. Linting, Formatting & Type Safety (§2)
- Commit explicit tool config rather than relying on IDE defaults:
  - TypeScript (`tsconfig.json` with `"strict": true`, `"noUncheckedIndexedAccess": true`).
  - Linter (`eslint.config.*`, `.eslintrc*`, or `biome.json`).
  - Formatter (`.prettierrc*` or `biome.json`).
  - Standard scripts in `package.json`: `lint`, `typecheck`, `test`, `build`.
- Keep exact lockfiles committed (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`) and check third-party dependency licenses regularly (flag unlicensed or unexpected strong-copyleft `GPL`/`AGPL` runtime packages in proprietary web apps).

## 3. Code Splitting, Tree Shaking & Source Maps (§11)
- Split heavy non-critical routes, rich editors, charting suites, PDF viewers, and modals using dynamic `import()` (`React.lazy` / route chunks) so initial route JS stays well under ~200–250 KB raw (~70 KB compressed).
- Import tree-shakeable ESM entrypoints (`lodash-es`, named icon imports) instead of barrel files or CJS globals; inspect bundle treemaps (`rollup-plugin-visualizer` / `@next/bundle-analyzer`).
- Never deploy unauthenticated `.js.map` source maps to public production CDNs unless intentionally open-source — upload maps privately to error tracking (Sentry) during CI and omit them from `dist/` public static roots.

## 4. Real-User Monitoring (RUM — Field Data) (§11)
Lab Lighthouse runs miss slow mobile CPUs, third-party cellular latency, and multi-step interactions. Capture Core Web Vitals (`LCP`, `INP`, `CLS`, `TTFB`) from real sessions using the `web-vitals` library after user consent (or cookieless aggregate beacon), segmenting **p75** by device class (`mobile` vs `desktop`) and route template.
