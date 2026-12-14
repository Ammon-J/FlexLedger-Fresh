# ADR 003: Deploy on Google Cloud Run with MongoDB

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

FlexLedger needs a container-friendly runtime with predictable deployment from
GitHub Actions, document storage that maps cleanly to delivery block and
maintenance records, and an isolated database for automated end-to-end tests.

## Options Considered

1. **Google Cloud Run + MongoDB:** Containerize the Fresh server (`Dockerfile`,
   port `8080`) and deploy to `us-west1` from `.github/workflows/ci-cd.yml`
   after CI checks pass, backed by MongoDB (`MONGODB_URI` / `MONGODB_DB`).
2. **Deno Deploy:** Tight Deno integration, but migrating away avoids lock-in
   ahead of Deno Deploy's April 2027 sunset and keeps container behavior
   identical locally and in production.
3. **Relational SQL database with local Docker volume:** Strong relational
   constraints, but adds migration overhead and stateful volume management for
   straightforward per-user documents.

## Decision

Deploy the containerized Fresh application to Google Cloud Run (`freshledger` in
`us-west1`, port `8080`) only on pushes to `main` after both `unit-and-check`
and `e2e` succeed, while running CI E2E tests against an ephemeral MongoDB 8.0
service using the `flexledger_e2e` database.

## Consequences

- **Positive:** Automated CI/CD gates production deploys on formatting, linting,
  type-checking, unit test coverage (`cov_profile/lcov.info`), and all
  Playwright E2E tests.
- **Negative:** Requires managing `GCP_SA_KEY`, `JWT_SECRET`, and MongoDB
  connection environment variables across local `.env`, GitHub Actions, and
  Cloud Run.
