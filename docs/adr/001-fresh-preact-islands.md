# ADR 001: Use Deno Fresh with Preact Islands

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

Delivery drivers check earnings, log completed blocks, and record maintenance
expenses on phones between stops, often on weak cellular connections. Shipping a
full client-side SPA bundle slows initial rendering and increases hydration
overhead on pages that are mostly static layout or server-rendered forms.

## Options Considered

1. **Deno Fresh with Preact islands:** Server-renders routes by default and
   hydrates only interactive islands (`islands/BlockForm.tsx`,
   `islands/ExpenseForm.tsx`, `islands/DashboardSyncStatus.tsx`,
   `islands/AuthForm.tsx`).
2. **Client-side SPA (React/Vue + REST API):** Keeps all routing and rendering
   in the browser, requiring a larger JavaScript bundle and separate frontend
   build/hosting setup.
3. **Server-rendered HTML templates without islands:** Minimal JavaScript, but
   awkward for live offline-sync status updates, IndexedDB outbox queuing, and
   inline form feedback.

## Decision

Build FlexLedger on Deno Fresh with Preact islands, keeping layout chrome
(`components/BottomNav.tsx`, `components/BrandMark.tsx`,
`components/Button.tsx`) and per-page stylesheets (`assets/*.css`)
server-rendered with zero unnecessary client JavaScript.

## Consequences

- **Positive:** Fast initial loads (100 Performance on `/dashboard` in
  Lighthouse) and a single Deno toolchain for formatting, linting,
  type-checking, unit tests, and production builds (`deno task check`,
  `deno task build`).
- **Negative:** Client-only APIs (`localStorage`, `indexedDB`,
  `navigator.serviceWorker`) must stay isolated in `client.ts` and islands, and
  static service worker updates in `static/sw.js` must be copied into
  `_fresh/client/sw.js` after builds.
