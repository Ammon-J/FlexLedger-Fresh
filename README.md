# FlexLedger

FlexLedger helps delivery drivers track delivery blocks, mileage, fuel costs,
and maintenance expenses for tax write-offs. It is built with
[Fresh](https://fresh.deno.dev/), Preact, Deno v2, and MongoDB 8.0.

## Table of Contents

1. [Prerequisites](#1-prerequisites)

2. [Environment Setup](#2-environment-setup)

3. [Development & Testing](#3-development--testing)

4. [Project Structure](#4-project-structure)

5. [System Architecture & Diagrams](#5-system-architecture--diagrams)

6. [Architecture Decision Records (ADRs)](#6-architecture-decision-records-adrs)

7. [REST API Reference](#7-rest-api-reference)

8. [CI/CD & Google Cloud Run Deployment](#8-cicd--google-cloud-run-deployment)

## 1. Prerequisites

* [Deno](https://docs.deno.com/runtime/getting_started/installation/) v2.x

* [Node.js](https://nodejs.org/) 22.x (for the Playwright E2E workspace in
  `e2e/`)

* [MongoDB](https://www.mongodb.com/docs/manual/installation/) 8.0 listening on
  `127.0.0.1:27017` (or a MongoDB Atlas connection string)

## 2. Environment Setup

Create a `.env` file in the repository root (excluded from Git):

```
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=flexledger
JWT_SECRET=replace-with-a-long-random-secret

```

## 3. Development & Testing

Run these commands from the repository root:

| Command | Action | 
| ----- | ----- | 
| `deno task dev` | Start the Vite development server | 
| `deno task check` | Format-check, lint, and type-check the Deno project | 
| `deno task test:unit` | Run unit tests with coverage (`cov_profile/lcov.info`) | 
| `deno task build` | Build the production bundle into `_fresh/` | 
| `deno task start` | Serve the production build on `http://localhost:8000` | 

### Offline Record Entry

After signing in and opening the dashboard while online, the app proactively
caches the dashboard, maintenance page, both entry forms, and their required
assets (`flexledger-v3` Service Worker cache). You can then open either form
and submit without a connection, even if you have not opened that form before.
Offline submissions are saved to the browser's IndexedDB outbox
(`flexledger-offline` / `outbox`) and return you to the corresponding
dashboard, where they appear with a "Not synced yet" label. They are sent to
MongoDB when connectivity returns. The server uses a per-user
`clientMutationId` to make retries safe from duplicate records. Existing
database records, editing, and other ledger pages are not available offline.

Offline entry requires a supported browser, a secure origin (HTTPS or
localhost), and the same account to be signed in when the entry syncs.
Background Sync is used when the browser supports it; otherwise entries sync
when the app detects a connection or is reopened. Clearing the browser's site
data removes unsynced entries.

### End-to-End Tests (Playwright)

Build `_fresh/` first, then run all 5 Chromium test suites against an isolated
`flexledger_e2e` database:

```
deno task build
cd e2e
npm ci
npx playwright install chromium
$env:MONGODB_DB = "flexledger_e2e"
npx playwright test
cd ..

```

## 4. Project Structure

```
.github/workflows/   GitHub Actions CI/CD workflow (ci-cd.yml)
assets/              Stylesheets loaded by the client entry point
components/          Shared, reusable UI components
docs/                Supplemental project documentation and ADRs
e2e/                 Playwright end-to-end browser tests (5 spec suites)
islands/             Interactive Preact components hydrated in the browser
lib/                 Auth, database, JWT, session, offline outbox, CSV export, unit tests
routes/              File-system routes and REST API handlers
  api/               REST endpoints (auth, blocks, maintenance, user, export)
  account/           Profile, password, and account-deletion routes
  blocks/            Delivery-block routes
  expenses/          Maintenance-expense routes
static/              Static files served as-is (including Service Worker sw.js)
client.ts            Client entry point; registers Service Worker and syncs offline writes
main.ts              Fresh app setup, middleware, and file-system routes
utils.ts             Shared Fresh route and state definitions
vite.config.ts       Vite configuration with the Fresh plugin
deno.json            Deno tasks, imports, exclusions, and compiler options

```

## 5. System Architecture & Diagrams

FlexLedger pairs server-side route rendering with selective client-side Preact
islands and a Service Worker / IndexedDB offline outbox so delivery drivers can
log blocks and maintenance expenses without cellular connectivity.

### High-Level System & CI/CD Diagram

```
flowchart LR
  subgraph Client["Browser"]
    UI["Fresh SSR HTML + Hydrated Preact Islands"]
    SW["Service Worker (static/sw.js) + IndexedDB Outbox"]
  end

  subgraph App["Fresh Server (Deno v2, port 8080 prod / 8000 local)"]
    Pages["Page Routes (/dashboard, /blocks/*, /expenses/*, /account/*)"]
    API["REST API (/api/auth/*, /api/blocks/*, /api/maintenance/*, /api/user/*, /api/export)"]
    Lib["lib/ (auth, jwt, session, database, records, offline, csvExport)"]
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

  UI <--> SW
  UI --> Pages
  UI --> API
  SW -. "Background Sync / Online Replay" .-> API
  Pages --> Lib
  API --> Lib
  Lib --> Mongo

  Unit --> E2E
  E2E --> Deploy
  Deploy --> Bucket
  Bucket --> CloudBuild
  CloudBuild --> CloudRun

```

### Offline Entry & Sync Sequence

```
sequenceDiagram
  autonumber
  actor Driver
  participant Island as BlockForm / ExpenseForm Island
  participant IDB as IndexedDB Outbox (flexledger-offline / outbox)
  participant SW as Service Worker (static/sw.js, flexledger-v3)
  participant API as Fresh API (/api/blocks or /api/maintenance)
  participant DB as MongoDB 8.0

  Driver->>Island: Submit entry while offline
  Island->>IDB: Store payload with per-user clientMutationId
  Island-->>Driver: Redirect to dashboard ("Not synced yet")
  Note over SW,API: Device regains network connectivity
  SW->>IDB: Read queued mutations for active user
  SW->>API: POST /api/blocks or /api/maintenance (with clientMutationId)
  API->>DB: Insert record if clientMutationId not yet processed
  DB-->>API: 201 Created / 200 OK
  API-->>SW: Sync confirmed
  SW->>IDB: Remove synced entry from outbox

```

## 6. Architecture Decision Records (ADRs)

Full standalone ADR records are also maintained in
[`docs/adr/`](./docs/adr/README.md).

### ADR-001: Fresh, Preact, and Deno v2 Runtime

* **Status:** Accepted

* **Context:** FlexLedger needs server-rendered pages with targeted client-side
  interactivity for delivery-block, maintenance, and account forms without
  shipping a heavy single-page bundle.

* **Decision:** Build on Fresh with Deno v2 and scope browser hydration to
  Preact islands in `islands/`, keeping shared server helpers in `lib/`.

* **Consequences:** Formatting, linting, type-checking, and unit test coverage
  run through `deno task check` and `deno task test:unit`. Top-level
  `"exclude": ["e2e", "cov_profile"]` in `deno.json` keeps `deno check` from
  resolving Node-only Playwright types.

### ADR-002: Offline Outbox with IndexedDB and Idempotent Replay

* **Status:** Accepted

* **Context:** Independent delivery drivers frequently finish blocks or buy
  fuel and maintenance supplies in parking garages or rural areas without
  reliable signal.

* **Decision:** Cache authenticated app shells (`/dashboard`, `/expenses`,
  `/blocks/new`, `/expenses/new`) in `static/sw.js` (`flexledger-v3`), queue
  writes in IndexedDB (`flexledger-offline` / `outbox`), and replay them with a
  client-generated `clientMutationId`.

* **Consequences:** Offline submissions persist safely across refreshes and
  deduplicate cleanly on replay without risking duplicate database records.

### ADR-003: Cloud Run and MongoDB 8.0 Storage & CI

* **Status:** Accepted

* **Context:** User accounts, delivery blocks, and maintenance records map
  directly to document collections and require isolated local/E2E testing
  alongside automated Cloud Run deployment from `main`.

* **Decision:** Store application data in MongoDB 8.0 (`flexledger` vs.
  `flexledger_e2e`), run native MongoDB 8.0 on `ubuntu-24.04` in GitHub Actions
  for all 5 Playwright specs, and deploy to Cloud Run (`freshledger` in
  `us-west1`) via `gcloud run deploy --source .` authenticated with `GCP_SA_KEY`.

* **Consequences:** All five Playwright suites (`account`, `auth`, `blocks`,
  `expenses`, and `export`) run against a real MongoDB 8.0 instance without
  container service blocks, and merges to `main` deploy automatically.

## 7. REST API Reference

### Overview & Authentication

* **Session Mechanism:** Authenticated routes require a valid HTTP-only JWT
  session cookie issued by `POST /api/auth/register` or `POST /api/auth/login`.

* **Content Type:** JSON endpoints accept and return `application/json`.
  `GET /api/export` returns `text/csv; charset=utf-8` as a file download.

* **Standard Error Responses:**

  * `400 Bad Request` — Missing or invalid request fields
    (`{ "error": "<message>" }`)

  * `401 Unauthorized` — Missing, expired, or invalid session cookie

  * `404 Not Found` — Record ID does not exist or belongs to another user

### Authentication Endpoints (`/api/auth/*`)

Alias routes at `/api/register`, `/api/login`, `/api/logout`, and `/api/me`
delegate to the same handlers.

#### `POST /api/auth/register`

Creates a new driver account, hashes the password, and sets the session cookie.

* **Auth required:** No

* **Request body:**

  ```
  {
    "firstName": "Ammon",
    "lastName": "Johnson",
    "email": "driver@example.com",
    "password": "StrongPassword123!",
    "confirmPassword": "StrongPassword123!"
  }
  
  ```

* **Responses:**

  * `201 Created` (sets `Set-Cookie` session header):

    ```
    {
      "user": {
        "id": "6760a1b2c3d4e5f60718293a",
        "firstName": "Ammon",
        "lastName": "Johnson",
        "email": "driver@example.com"
      }
    }
    
    ```

  * `400 Bad Request` — Missing fields, mismatched passwords, weak password,
    or email already registered.

#### `POST /api/auth/login`

Verifies user credentials and starts an authenticated session.

* **Auth required:** No

* **Request body:**

  ```
  {
    "email": "driver@example.com",
    "password": "StrongPassword123!"
  }
  
  ```

* **Responses:**

  * `200 OK` (sets `Set-Cookie` session header):

    ```
    {
      "user": {
        "id": "6760a1b2c3d4e5f60718293a",
        "firstName": "Ammon",
        "lastName": "Johnson",
        "email": "driver@example.com"
      }
    }
    
    ```

  * `400 Bad Request` — Missing `email` or `password`.

  * `401 Unauthorized` — Email not found or password does not match.

#### `POST /api/auth/logout`

Clears the active session cookie.

* **Auth required:** No

* **Request body:** None

* **Responses:** `200 OK` (`{ "ok": true }`).

#### `GET /api/auth/me`

Returns the profile of the currently signed-in user.

* **Auth required:** Yes

* **Responses:**

  * `200 OK`:

    ```
    {
      "user": {
        "id": "6760a1b2c3d4e5f60718293a",
        "firstName": "Ammon",
        "lastName": "Johnson",
        "email": "driver@example.com"
      }
    }
    
    ```

  * `401 Unauthorized` — No active session.

### Delivery Blocks Endpoints (`/api/blocks`)

#### `GET /api/blocks`

Lists all delivery blocks belonging to the authenticated user, sorted by `date`
descending.

* **Auth required:** Yes

* **Responses:**

  * `200 OK`:

    ```
    {
      "blocks": [
        {
          "id": "6760a2f1c3d4e5f60718293b",
          "userId": "6760a1b2c3d4e5f60718293a",
          "date": "2026-12-15",
          "startOdometer": 104210.5,
          "endOdometer": 104295.0,
          "miles": 84.5,
          "earnings": 112.5,
          "routeNotes": "Amazon Flex 3.5hr morning block"
        }
      ]
    }
    
    ```

  * `401 Unauthorized` — Not signed in.

#### `POST /api/blocks`

Creates a new delivery block for the authenticated user. Deduplicates offline
retries using `(userId, clientMutationId)`.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "date": "2026-12-15",
    "startOdometer": 104210.5,
    "endOdometer": 104295.0,
    "earnings": 112.5,
    "routeNotes": "Amazon Flex 3.5hr morning block",
    "clientMutationId": "550e8400-e29b-41d4-a716-446655440000"
  }
  
  ```

* **Responses:**

  * `201 Created` — Returns `{ "block": { ... } }`.

  * `400 Bad Request` — Invalid date, negative values, or
    `endOdometer < startOdometer`.

  * `401 Unauthorized` — Not signed in.

#### `PUT /api/blocks/[id]`

Updates an existing delivery block owned by the authenticated user.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "date": "2026-12-15",
    "startOdometer": 104210.5,
    "endOdometer": 104300.0,
    "earnings": 118.0,
    "routeNotes": "Updated route notes"
  }
  
  ```

* **Responses:**

  * `200 OK` — Returns `{ "block": { ... } }` with recalculated `miles`.

  * `400 Bad Request` — Invalid field values.

  * `401 Unauthorized` — Not signed in.

  * `404 Not Found` — Block not found or owned by another user.

#### `DELETE /api/blocks/[id]`

Deletes a delivery block owned by the authenticated user.

* **Auth required:** Yes

* **Responses:** `200 OK` (`{ "ok": true }`), `401 Unauthorized`, or
  `404 Not Found`.

### Maintenance Expenses Endpoints (`/api/maintenance`)

#### `GET /api/maintenance`

Lists all fuel and maintenance expense records belonging to the authenticated
user, sorted by `date` descending.

* **Auth required:** Yes

* **Responses:**

  * `200 OK`:

    ```
    {
      "expenses": [
        {
          "id": "6760a3b9c3d4e5f60718293c",
          "userId": "6760a1b2c3d4e5f60718293a",
          "date": "2026-12-15",
          "type": "Fuel",
          "cost": 38.45,
          "notes": "Sinclair DINOPAY fill-up"
        }
      ]
    }
    
    ```

  * `401 Unauthorized` — Not signed in.

#### `POST /api/maintenance`

Logs a new fuel or maintenance expense. Deduplicates offline retries using
`(userId, clientMutationId)`.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "date": "2026-12-15",
    "type": "Fuel",
    "cost": 38.45,
    "notes": "Sinclair DINOPAY fill-up",
    "clientMutationId": "7c9e6679-7425-40de-944b-e07fc1f90ae7"
  }
  
  ```

* **Responses:**

  * `201 Created` — Returns `{ "expense": { ... } }`.

  * `400 Bad Request` — Missing required fields or negative `cost`.

  * `401 Unauthorized` — Not signed in.

#### `PUT /api/maintenance/[id]`

Updates an existing expense record owned by the authenticated user.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "date": "2026-12-15",
    "type": "Brakes",
    "cost": 145.0,
    "notes": "Ceramic brake pads replacement"
  }
  
  ```

* **Responses:** `200 OK` (`{ "expense": { ... } }`), `400 Bad Request`,
  `401 Unauthorized`, or `404 Not Found`.

#### `DELETE /api/maintenance/[id]`

Deletes an expense record owned by the authenticated user.

* **Auth required:** Yes

* **Responses:** `200 OK` (`{ "ok": true }`), `401 Unauthorized`, or
  `404 Not Found`.

### Tax Export Endpoint (`/api/export`)

#### `GET /api/export?year=2026`

Generates and downloads a tax-ready CSV report containing the authenticated
user's delivery blocks, calculated business mileage deductions, maintenance
expenses, and annual summary totals.

* **Auth required:** Yes

* **Query parameters:** `year` (4-digit tax year, defaults to `2026`).

* **Mileage deduction rules (2026):** Applies IRS standard business mileage
  rates of **\$0.725/mile** (`2026-01-01` to `2026-06-30`) and **\$0.76/mile**
  (`2026-07-01` to `2026-12-31`), alongside itemized maintenance costs.

* **Responses:**

  * `200 OK` (`Content-Type: text/csv; charset=utf-8`,
    `Content-Disposition: attachment; filename="flexledger-tax-2026.csv"`).

  * `400 Bad Request` — Invalid `year` parameter.

  * `401 Unauthorized` — Not signed in.

### User Account Endpoints (`/api/user/*`)

#### `PUT /api/user/profile`

Updates `firstName`, `lastName`, and `email` for the authenticated user.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "firstName": "Ammon",
    "lastName": "Johnson",
    "email": "updated@example.com"
  }
  
  ```

* **Responses:** `200 OK` (`{ "user": { ... } }`), `400 Bad Request`, or
  `401 Unauthorized`.

#### `PUT /api/user/password`

Replaces the authenticated user's password after verifying `currentPassword`.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "currentPassword": "OldPassword123!",
    "newPassword": "NewStrongPassword456!",
    "confirmPassword": "NewStrongPassword456!"
  }
  
  ```

* **Responses:** `200 OK` (`{ "ok": true }`), `400 Bad Request`, or
  `401 Unauthorized`.

#### `DELETE /api/user/account`

Permanently deletes the authenticated user's account, all associated delivery
blocks, and all associated maintenance expenses, then clears the session cookie.

* **Auth required:** Yes

* **Request body:**

  ```
  {
    "currentPassword": "StrongPassword123!",
    "confirmation": "DELETE"
  }
  
  ```

* **Responses:** `200 OK` (`{ "ok": true }`), `400 Bad Request`, or
  `401 Unauthorized`.

## 8. CI/CD & Google Cloud Run Deployment

### Automated Pipeline Jobs (`.github/workflows/ci-cd.yml`)

1. **`unit-and-check`** (`push` to `main` and `test-implementation`, plus PRs to
   `main`): runs `deno task check` and `deno task test:unit`, uploading
   `cov_profile/lcov.info`.

2. **`e2e`** (`needs: unit-and-check`, `ubuntu-24.04`): installs MongoDB 8.0 via
   `apt`, starts `mongod` on `127.0.0.1:27017`, builds `_fresh/`, ensures `.env`
   exists for `deno task start`, runs all 5 specs (`account`, `auth`, `blocks`,
   `expenses`, `export`) in `e2e/tests/` against `MONGODB_DB=flexledger_e2e`,
   and uploads `e2e/playwright-report/`.

3. **`deploy-cloud-run`** (`push` to `refs/heads/main` only,
   `needs: [unit-and-check, e2e]`): authenticates with `GCP_SA_KEY` and deploys
   from source to Cloud Run.

### Manual Deployment via Google Cloud CLI

```
gcloud config set project flexledger-ammon

gcloud run deploy freshledger \
  --source . \
  --region us-west1 \
  --port 8080 \
  --allow-unauthenticated

```

### Google Cloud IAM & GitHub Secret Setup

* **GCP Project ID:** `flexledger-ammon`

* **Cloud Run Service:** `freshledger` (`us-west1`, port `8080`)

* **Runtime Environment Variables:** `MONGODB_URI`, `MONGODB_DB` (`flexledger`),
  and `JWT_SECRET`

* **Staging Bucket:** `run-sources-flexledger-ammon-us-west1`

* **Deploy Service Account:**
  `github-deployer@flexledger-ammon.iam.gserviceaccount.com`

* **Project IAM Roles:**

  * `roles/run.admin`

  * `roles/cloudbuild.builds.editor`

  * `roles/artifactregistry.writer`

  * `roles/iam.serviceAccountUser`

  * `roles/storage.admin`

* **GitHub Repository Secret:** `GCP_SA_KEY` under **Settings → Secrets and
  variables → Actions → Repository secrets** containing the raw JSON key for
  `github-deployer`. Delete local copies of `gcp-sa-key.json` after uploading.

### Branch Protection on `main`

Configure an active branch ruleset targeting `main` that requires pull requests,
up-to-date branches, and the `unit-and-check` and `e2e` status checks before
merging. Leave `deploy-cloud-run` out of required PR checks because it only runs
on pushes to `main`.