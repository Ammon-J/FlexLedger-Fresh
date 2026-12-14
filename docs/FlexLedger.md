# FlexLedger

## Project Description

FlexLedger is a full-stack web application built for independent delivery
drivers to track delivery blocks, mileage, earnings, and vehicle maintenance.

## Technologies Used

- **Frontend and server:** Fresh, Preact, and Deno. Fresh file-system routes
  serve both pages and API handlers.
- **Database:** MongoDB, used for accounts, sessions, delivery blocks, and
  maintenance records.

## Team Members & Contributions

- **[Team 1]** - Backend architecture, database schema, and authentication
  routes.
- **[Team 2]** - Frontend development, responsive design, and PWA Service Worker
  integration.
- _(Note: All members actively contribute to GitHub via feature branches and
  pull requests)._

## Project Management & Agile Workflow

- **Version Control:** Git and GitHub.
- **Issue Tracking:** Development progress and sprint planning are managed on
  our [Trello Board Link].
- **Sprint Cycle:** We operate on weekly sprints with defined goals. Weekly
  planning and retrospective notes can be found in the `docs/sprints` folder or
  under GitHub Issues tagged `agile-notes`.

## Setup and Installation Instructions

1. Install Deno and navigate to the project directory.
2. Create a `.env` file in the root directory and add your environment
   variables:
   - `MONGODB_URI=your_mongodb_connection_string` (or use `MONGO_URI`)
   - `MONGODB_DB=flexledger` (optional; defaults to `flexledger`)
3. Start the Fresh development server with `deno task dev`.
4. Open the local URL printed by Vite.

Use `deno task build` to create the production build and `deno task start` to
serve it. The same Fresh server handles page routes and `/api` routes. MongoDB
is required for account and ledger operations.

## API Documentation

### Auth Routes

- `POST /api/register` and `POST /api/auth/register` - Creates a new user
  account.
- `POST /api/login` and `POST /api/auth/login` - Authenticates a user and
  creates a server-side session.
- `POST /api/logout` and `POST /api/auth/logout` - Revokes the current session
  and clears its HttpOnly cookies.
- `GET /api/me` and `GET /api/auth/me` - Returns the current authenticated
  user's profile.

### Delivery Block Routes

- `GET /api/blocks` - Returns delivery blocks belonging to the authenticated
  user, newest first. The session cookie is required; block queries are scoped
  to that session's user ID.
- `POST /api/blocks` - Saves a delivery block for the authenticated user. Send a
  JSON body with `date` (`YYYY-MM-DD`), `startOdometer`, and `endOdometer`;
  `earnings` and `routeNotes` are optional. Odometer values must be non-negative
  numbers and the end reading cannot be less than the start. Earnings must be
  non-negative and have up to two decimal places. Route notes are limited to
  1000 characters. Miles driven are calculated as `endOdometer - startOdometer`
  on the server. The user's current default vehicle is copied to the block when
  one is set.

Created documents in the MongoDB `blocks` collection store the authenticated
`userId`, block `date`, both odometer readings, calculated `milesDriven`,
optional `vehicle`, `earnings`, and `routeNotes`, and `createdAt`. The endpoint
returns `201 Created` with the new block. The session cookie is required, and
clients cannot set the block owner or calculated mileage themselves.

The block-entry form is available at `/blocks/new` and submits to
`POST /api/blocks`.

These are POST API endpoints; opening `/api/register` directly in a browser
sends a GET request and returns `405 Method Not Allowed`. Submit the
registration form or send a POST request with JSON.

Register and login accept JSON bodies with `email` and `password`; registration
also requires `firstName`, `lastName`, and `confirmPassword`, and accepts an
optional `defaultVehicle`. Successful requests return a JSON `user` object
including the user's name and set an HttpOnly session cookie. Sessions expire
after seven days; the API stores only a hash of each random session token. Users
are stored in MongoDB with scrypt password hashes.

### User / Account Routes

- `/account` - View and edit the authenticated user's name, email, and optional
  default vehicle; change password and sign out.
- `/account/password` - Update the user's password.
- `/account/delete` - Permanently delete the account after entering the current
  password and typing `DELETE`.
- `GET /api/user/profile` - Retrieves the authenticated user's account
  information and preferences (e.g., default vehicle).
- `PUT /api/user/profile` - Updates the user's `firstName`, `lastName`, `email`,
  and/or `defaultVehicle`.
- `PUT /api/user/password` - Updates the user's password. Send
  `currentPassword`, `newPassword`, and `confirmPassword`.
- `DELETE /api/user/account` - Permanently deletes the user account and
  associated ledger data. Send `currentPassword` and `confirmation: "DELETE"` in
  a JSON body.

### Block Routes

- `POST /api/blocks` - Creates a new delivery block record.
- `GET /api/blocks` - Retrieves all blocks for the authenticated user.
- `PUT /api/blocks/:id` - Updates a specific block.
- `DELETE /api/blocks/:id` - Deletes a specific block.

### Maintenance Routes

- `POST /api/maintenance` - Creates a vehicle maintenance expense. Send `date`
  (`YYYY-MM-DD`), `type` (what was replaced or repaired), and `cost`; `notes`
  are optional and limited to 1000 characters.
- `GET /api/maintenance` - Retrieves maintenance expenses belonging to the
  authenticated user, newest first.
- `GET /api/maintenance/:id` - Retrieves one maintenance expense owned by the
  authenticated user.
- `PUT /api/maintenance/:id` - Updates a maintenance expense owned by the
  authenticated user.
- `DELETE /api/maintenance/:id` - Deletes a maintenance expense owned by the
  authenticated user.

Maintenance expenses are stored in the MongoDB `maintenance` collection with the
authenticated `userId`, service `date`, repair or replacement `type`, required
non-negative `cost` (up to two decimal places), optional `notes`, and
`createdAt`. The Expenses pages are available at `/expenses`, `/expenses/new`,
and `/expenses/:id`; users can create, view, edit, and delete their own records.

### Offline entry

After an authenticated user opens the dashboard or maintenance page online, the
app proactively caches both pages, both creation forms, and their required
static assets. The user can open either form offline without having visited the
form first. Offline submissions are stored in a browser IndexedDB outbox and
return the user to the relevant dashboard, where they appear with a "Not synced
yet" label. The outbox syncs when the browser reconnects (using Background Sync
where supported, or the app's online/startup listeners otherwise). The dashboard
displays pending record counts and confirms after MongoDB accepts the entries.

The authenticated POST endpoints accept a `clientMutationId`; unique per-user
indexes make retrying an offline submission idempotent. Each queued entry is
bound to the account that was signed in when it was submitted, preventing it
from being saved to a different account after a user switch. Existing database
records, editing, and other ledger pages still require a network connection.
Unsynced entries are stored on the device and will be lost if its site data is
cleared.

## Known Issues or Future Improvements

- **Future Improvement:** Implement a third-party API integration (e.g., Google
  Maps API) to automatically calculate `milesDriven` based on route start and
  end points.
- **Future Improvement:** Incorporate an OCR (Optical Character Recognition)
  library to automatically scan and parse paper gas receipts.
