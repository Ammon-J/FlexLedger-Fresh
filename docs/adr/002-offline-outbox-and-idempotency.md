# ADR 002: Offline Outbox with IndexedDB and Idempotent Replay

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

Independent delivery drivers frequently finish blocks or buy fuel and
maintenance supplies in parking garages or rural areas without reliable signal.
Dropping form submissions on network failure loses records, while blind
automatic retries risk inserting duplicate blocks or expenses once connectivity
returns.

## Options Considered

1. **Service Worker cache + IndexedDB outbox + `clientMutationId`:** Cache
   authenticated app shells (`/dashboard`, `/expenses`, `/blocks/new`,
   `/expenses/new`) in `static/sw.js` (`flexledger-v3`), queue writes in
   IndexedDB (`flexledger-offline` / `outbox`), and replay them with a
   client-generated `clientMutationId`.
2. **Fail fast with an offline banner:** Simplest code path, but blocks drivers
   from logging entries until signal returns.
3. **Store pending mutations in `localStorage`:** Synchronous API, but poorly
   suited to structured queues and unavailable inside Service Worker contexts.

## Decision

Implement the Service Worker cache (`static/sw.js`) alongside the IndexedDB
outbox and sync engine in `lib/offline.ts`, scoping queued entries to
`flexledger-user-id` and deduplicating replayed `POST` requests on the server
using `clientMutationId`.

## Consequences

- **Positive:** Users can open cached forms offline, queue blocks and
  maintenance expenses locally, see pending state via `DashboardSyncStatus`, and
  reconnect without duplicating records.
- **Negative:** Requires guarding `prepareOfflinePages()` in `client.ts` with
  `navigator.onLine` so failed offline checks do not clear `flexledger-user-id`,
  plus Playwright E2E coverage verifying both offline queuing and replay
  idempotency (`e2e/tests/blocks.spec.ts`, `e2e/tests/expenses.spec.ts`).
