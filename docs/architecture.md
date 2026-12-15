flowchart LR
  subgraph Client["Browser"]
    UI["Fresh SSR HTML + Hydrated Preact Islands"]
    SW["Service Worker (static/sw.js) + IndexedDB Outbox"]
  end

  subgraph App["Fresh Server (Deno v2, port 8080 in prod / 8000 local)"]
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