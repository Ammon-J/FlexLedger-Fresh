# FlexLedger

FlexLedger helps delivery drivers track delivery blocks, mileage, fuel costs,
and maintenance expenses for tax write-offs. It is built with
[Fresh](https://fresh.deno.dev/), Preact, Deno v2, and MongoDB 8.0.

## Contents

1. [Prerequisites](#prerequisites)
2. [Environment setup](#environment-setup)
3. [Development and testing](#development-and-testing)
4. [Project structure](#project-structure)
5. [Architecture diagram](#architecture-diagram)
6. [Architecture Decision Records (ADRs)](#architecture-decision-records-adrs)
7. [API documentation](#api-documentation)
8. [CI/CD and deployment](#cicd-and-deployment)

---

## Prerequisites

- [Deno](https://docs.deno.com/runtime/getting_started/installation/) v2.x
- [Node.js](https://nodejs.org/) 22.x (for the Playwright E2E workspace in
  `e2e/`)
- [MongoDB](https://www.mongodb.com/docs/manual/installation/) 8.0 listening on
  `127.0.0.1:27017` (or a MongoDB Atlas connection string)

## Environment setup

Create a `.env` file in the repository root (excluded from Git):

```env
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=flexledger
JWT_SECRET=replace-with-a-long-random-secret
```

## Development and testing

Run these commands from the repository root:

| Command               | Action                                                 |
| --------------------- | ------------------------------------------------------ |
| `deno task dev`       | Start the Vite development server                      |
| `deno task check`     | Format-check, lint, and type-check the Deno project    |
| `deno task test:unit` | Run unit tests with coverage (`cov_profile/lcov.info`) |
| `deno task build`     | Build the production bundle into `_fresh/`             |
| `deno task start`     | Serve the production build on `http://localhost:8000`  |

### Offline record entry

After signing in and opening the dashboard while online, the app proactively
caches the dashboard, maintenance page, both entry forms, and their required
assets. You can then open either form and submit without a connection, even if
you have not opened that form before. Offline submissions are saved to the
browser's IndexedDB outbox and return you to the corresponding dashboard, where
they appear with a "Not synced yet" label. They are sent to MongoDB when
connectivity returns. The server uses a per-user mutation ID to make retries
safe from duplicate records. Existing database records, editing, and other
ledger pages are not available offline.

Offline entry requires a supported browser, a secure origin (HTTPS or
localhost), and the same account to be signed in when the entry syncs.
Background Sync is used when the browser supports it; otherwise entries sync
when the app detects a connection or is reopened. Clearing the browser's site
data removes unsynced entries.

### End-to-end tests (Playwright)

Build `_fresh/` first, then run the Chromium suite against an isolated
`flexledger_e2e` database:

```powershell
deno task build
cd e2e
npm ci
npx playwright install chromium
$env:MONGODB_DB = "flexledger_e2e"
npx playwright test
cd ..
```

## Project structure

```text
.github/workflows/   GitHub Actions CI/CD workflow (ci-cd.yml)
assets/              Stylesheets loaded by the client entry point
components/          Shared, reusable UI components
docs/                Supplemental project documentation
e2e/                 Playwright end-to-end browser tests
islands/             Interactive Preact components hydrated in the browser
lib/                 Auth, database, JWT, session, record helpers, unit tests
routes/              File-system routes and REST API handlers
  api/               REST endpoints (auth, blocks, maintenance, user)
  account/           Profile, password, and account-deletion routes
  blocks/            Delivery-block routes
  expenses/          Maintenance-expense routes
static/              Static files served as-is
client.ts            Client entry point; imports styles and syncs offline writes
main.ts              Fresh app setup, middleware, and file-system routes
utils.ts             Shared Fresh route and state definitions
vite.config.ts       Vite configuration with the Fresh plugin
deno.json            Deno tasks, imports, exclusions, and compiler options
```

---

## Architecture diagram

```mermaid
flowchart LR
  subgraph Client["Browser"]
    UI["Fresh SSR HTML + Hydrated Preact Islands"]
  end

  subgraph App["Fresh Server (Deno v2, port 8080 in prod / 8000 local)"]
    Pages["Page Routes (/dashboard, /blocks/*, /expenses/*, /account/*)"]
    API["REST API (/api/auth/*, /api/blocks/*, /api/maintenance/*, /api/user/*)"]
    Lib["lib/ (auth, jwt, session, database, records)"]
  end

  subgraph Data["Database"]
    Mongo[("MongoDB 8.0 (flexledger / flexledger_e2e)")]
  end

  subgraph CI["GitHub Actions (.github/workflows/ci-cd.yml)"]
    Unit["unit-and-check (deno task check + test:unit)"]
    E2E["e2e (ubuntu-24.04 + native MongoDB 8.0 + Playwright)"]
    Deploy["deploy-cloud-run (main pushes only, gcloud --source .)"]
  end

  subgraph GCP["Google Cloud (flexledger-ammon, us-west1)"]
    Bucket["GCS Staging Bucket (run-sources-flexledger-ammon-us-west1)"]
    CloudBuild["Cloud Build"]
    CloudRun["Cloud Run Service (freshledger)"]
  end

  UI --> Pages
  UI --> API
  Pages --> Lib
  API --> Lib
  Lib --> Mongo

  Unit --> E2E
  E2E --> Deploy
  Deploy --> Bucket
  Bucket --> CloudBuild
  CloudBuild --> CloudRun
```

---

## Architecture Decision Records (ADRs)

### ADR-001: Fresh, Preact, and Deno v2 runtime

- **Status:** Accepted
- **Context:** FlexLedger needs server-rendered pages with targeted client-side
  interactivity for delivery-block, maintenance, and account forms without
  shipping a heavy single-page bundle.
- **Decision:** Build on Fresh with Deno v2 and scope browser hydration to
  Preact islands in `islands/`, keeping shared server helpers in `lib/`.
- **Consequences:** Formatting, linting, type-checking, and unit test coverage
  run through `deno task check` and `deno task test:unit`. Top-level
  `"exclude": ["e2e", "cov_profile"]` in `deno.json` keeps `deno check` from
  resolving Node-only Playwright types.

### ADR-002: MongoDB 8.0 document storage

- **Status:** Accepted
- **Context:** User accounts, delivery blocks, and maintenance records map
  directly to document collections and switch between local, E2E, and hosted
  environments via `MONGODB_URI` and `MONGODB_DB`.
- **Decision:** Store application data in MongoDB (`flexledger` for local
  development and `flexledger_e2e` for Playwright tests).
- **Consequences:** E2E runs isolate test accounts and records by setting
  `MONGODB_DB=flexledger_e2e` without modifying development data.

### ADR-003: Native MongoDB 8.0 on `ubuntu-24.04` instead of Docker services in CI

- **Status:** Accepted
- **Context:** Avoiding Docker steps inside GitHub Actions keeps the workflow
  self-contained, and MongoDB 7.0 apt repositories do not publish packages for
  Ubuntu 24.04 (`noble`) or Ubuntu 26.04 (`resolute`).
- **Decision:** Pin the `e2e` job to `ubuntu-24.04`, install `mongodb-org` from
  the `noble/mongodb-org/8.0` apt repository, start `mongod` on
  `127.0.0.1:27017` with `--fork`, and poll `mongosh` until ready.
- **Consequences:** All four Playwright suites run against a real MongoDB 8.0
  instance without container service blocks.

### ADR-004: Source-based Cloud Run deploy authenticated via `GCP_SA_KEY`

- **Status:** Accepted
- **Context:** Automated deployments from `main` need to update the
  `freshledger` Cloud Run service in `flexledger-ammon` (`us-west1`) without
  running Docker commands in the runner.
- **Decision:** Authenticate `google-github-actions/auth@v2` using the
  `GCP_SA_KEY` repository secret for
  `github-deployer@flexledger-ammon.iam.gserviceaccount.com` and run
  `gcloud run deploy freshledger --source . --region us-west1 --port 8080 --allow-unauthenticated`.
- **Consequences:** Source archives upload to
  `run-sources-flexledger-ammon-us-west1` and build remotely in Cloud Build. Key
  rotation is typically needed periodically for service account JSON keys.

---

## API documentation

Authenticated endpoints rely on the session cookie issued by
`/api/auth/register` and `/api/auth/login`. Unauthenticated requests to
protected endpoints generally return `401` (to verify exact error bodies per
handler in `routes/api/`).

### Auth endpoints

| Method | Path                 | Request fields                                                  | Notes / Verified status                                          |
| ------ | -------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| `POST` | `/api/auth/register` | `firstName`, `lastName`, `email`, `password`, `confirmPassword` | Creates account and session cookie (`2xx`)                       |
| `POST` | `/api/auth/login`    | `email`, `password`                                             | Starts session (`2xx` on valid credentials, non-`2xx` otherwise) |
| `POST` | `/api/auth/logout`   | None                                                            | Clears active session (`2xx`)                                    |
| `GET`  | `/api/auth/me`       | None                                                            | Returns current user (`2xx`) or `401` when logged out            |

Alias route files also exist at `routes/api/register.ts`, `routes/api/login.ts`,
`routes/api/logout.ts`, and `routes/api/me.ts`.

### Delivery blocks endpoints

| Method   | Path               | Request fields                                                   | Notes / Verified status                                           |
| -------- | ------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| `GET`    | `/api/blocks`      | None                                                             | Lists blocks for the authenticated user (to verify query filters) |
| `POST`   | `/api/blocks`      | `date`, `startOdometer`, `endOdometer`, `earnings`, `routeNotes` | Creates a block and returns `201`                                 |
| `PUT`    | `/api/blocks/[id]` | Updated block fields (including `routeNotes`)                    | Updates the block (`2xx`)                                         |
| `DELETE` | `/api/blocks/[id]` | None                                                             | Deletes the block (`2xx`)                                         |

### Maintenance expenses endpoints

| Method   | Path                    | Request fields                        | Notes / Verified status                                             |
| -------- | ----------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| `GET`    | `/api/maintenance`      | None                                  | Lists expenses for the authenticated user (to verify query filters) |
| `POST`   | `/api/maintenance`      | `date`, `type`, `cost`, `notes`       | Creates an expense and returns `201`                                |
| `PUT`    | `/api/maintenance/[id]` | Updated expense fields (e.g., `cost`) | Updates the expense (`2xx`)                                         |
| `DELETE` | `/api/maintenance/[id]` | None                                  | Deletes the expense (`2xx`)                                         |

### Account endpoints

| Method   | Path                 | Request fields                                      | Notes / Verified status           |
| -------- | -------------------- | --------------------------------------------------- | --------------------------------- |
| `PUT`    | `/api/user/profile`  | Profile fields (including `firstName`)              | Updates user profile (`2xx`)      |
| `PUT`    | `/api/user/password` | `currentPassword`, `newPassword`, `confirmPassword` | Replaces account password (`2xx`) |
| `DELETE` | `/api/user/account`  | `currentPassword`, `confirmation` (`"DELETE"`)      | Deletes user account (`2xx`)      |

---

## CI/CD and deployment

### Pipeline jobs (`.github/workflows/ci-cd.yml`)

1. **`unit-and-check`** (`push` to `main` and `test-implementation`, plus PRs to
   `main`): runs `deno task check` and `deno task test:unit`, uploading
   `cov_profile/lcov.info`.
2. **`e2e`** (`needs: unit-and-check`, `ubuntu-24.04`): installs MongoDB 8.0 via
   `apt`, starts `mongod` on `127.0.0.1:27017`, builds `_fresh/`, ensures `.env`
   exists for `deno task start`, runs all 4 specs in `e2e/tests/` against
   `MONGODB_DB=flexledger_e2e`, and uploads `e2e/playwright-report/`.
3. **`deploy-cloud-run`** (`push` to `refs/heads/main` only,
   `needs: [unit-and-check, e2e]`): authenticates with `GCP_SA_KEY` and runs:

```bash
gcloud run deploy freshledger \
  --source . \
  --region us-west1 \
  --port 8080 \
  --allow-unauthenticated
```

### Google Cloud IAM and GitHub secret setup

- **GCP Project ID:** `flexledger-ammon`
- **Cloud Run Service:** `freshledger` (`us-west1`, port `8080`)
- **Staging Bucket:** `run-sources-flexledger-ammon-us-west1`
- **Deploy Service Account:**
  `github-deployer@flexledger-ammon.iam.gserviceaccount.com`
- **Project IAM Roles:**
  - `roles/run.admin`
  - `roles/cloudbuild.builds.editor`
  - `roles/artifactregistry.writer`
  - `roles/iam.serviceAccountUser`
  - `roles/storage.admin`
- **GitHub Repository Secret:** `GCP_SA_KEY` under **Settings → Secrets and
  variables → Actions → Repository secrets** containing the raw JSON key for
  `github-deployer`. Delete local copies of `gcp-sa-key.json` after uploading.

### Branch protection on `main`

Configure an active branch ruleset targeting `main` that requires pull requests,
up-to-date branches, and the `unit-and-check` and `e2e` status checks before
merging. Leave `deploy-cloud-run` out of required PR checks because it only runs
on pushes to `main`.

- [Architecture Decision Records](./docs/adr/README.md)
