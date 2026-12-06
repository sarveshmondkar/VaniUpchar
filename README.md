# VaniUpchar — speech therapy clinical platform

[![CI](https://github.com/sarveshmondkar/VaniUpchar/actions/workflows/ci.yml/badge.svg)](https://github.com/sarveshmondkar/VaniUpchar/actions/workflows/ci.yml)

A multi-tenant web app for speech-language therapy clinics, built for Smart India Hackathon 2024 problem statement **SIH1714** (Ministry of Social Justice and Empowerment). It digitizes the clinical cycle:

**register case → allocate therapist + supervisor → therapy plan → supervisor review → sessions → progress report → supervisor evaluation → feedback and rating → close**

**Live demo:** _add your Render URL here after deploying (see [Deploy](#deploy))._ Demo logins are listed below.

| Dashboard | Goal progress | Progress report |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Goal progress chart](docs/screenshots/goal-progress.jpg) | ![Progress report](docs/screenshots/progress-report.jpg) |

## Features

- **Cases and roles:** admin, coordinator, supervisor and therapist, plus custom roles with a per-module permission matrix.
- **Measurable therapy plans:** each goal has a baseline, a target and a cue level. Sessions record trials and correct answers per goal, and the goal-progress charts are built from those records.
- **Progress reports from session data:** the report is drafted from the recorded goal outcomes and attendance. A frozen snapshot is kept when the supervisor approves it, and it can be exported as a PDF.
- **Review queue:** plans and reports waiting for a supervisor, flagged once they are 3 days overdue.
- **Appointments:**
  - a week calendar grid;
  - each therapist's working hours;
  - weekly series that are booked all-or-nothing, with clash checks;
  - a reminder 24 hours before each visit.
- **Institute rules:** the admin sets how many sessions trigger a progress report and how much each clinical rating criterion counts.
- **Chat:** real-time chat with file attachments over Socket.IO. Attachments are checked by type and file content, and can be stored in S3 or R2 behind short-lived signed links.
- **Email through Resend:** sign-up confirmation, password reset links and visit reminders to therapists, each sent once even if a request is retried.
- **Audit log** of every change, with passwords and tokens redacted.
- **API docs:** Swagger, generated from the same Zod schemas that validate requests.

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React + React Query] -->|HTTPS, one origin| N[nginx<br/>static files + reverse proxy]
  N -->|/api, /socket.io| A[Express API<br/>routes → controller → service]
  A -->|Prisma 7| P[(PostgreSQL)]
  A -->|uploads| S[(S3 / R2 bucket<br/>or local disk)]
  A -. in-process timer .-> R[Appointment reminders]
```

- **Frontend:** React 18, Vite, Tailwind, shadcn-style components and React Query.
- **Backend:** Express (ESM), Prisma 7 with the `pg` driver adapter, Zod validation, and JWT in HttpOnly cookies. Each feature module has routes, a controller, a service and a validation file (`backend/src/modules/*`).
- **One origin:** nginx serves the built app and proxies the API, so the auth cookie is first-party and CORS isn't involved in production.

## Tenant isolation

Every institute's data lives in the same database, so isolation is enforced in code:

- **Institute from the token:** every query filters by `instituteId`, which comes from the signed-in user's token and never from the request.
- **Case-level scoping:** clinical records are also limited to the user's role. A therapist sees only their own cases and a supervisor only the cases they supervise (`scopeForUser`, `findScopedCase` in `backend/src/utils/caseAccess.js`).
- **Hidden, not forbidden:** a record that is out of scope returns 404, not 403, so its existence isn't revealed.
- **Tested:** [`backend/test/tenantIsolation.test.js`](backend/test/tenantIsolation.test.js) creates two institutes. It then tries to read, change, delete and link institute B's records from institute A through every module.

## Security decisions

- **Sessions:**
  - access and refresh tokens are HttpOnly cookies;
  - the refresh token is stored as a hash and rotated on every refresh;
  - changing a password signs out the user's other sessions.
- **CSRF and secrets:**
  - state-changing requests must come from the app's own origin (`verifyOrigin`), since cookies are sent automatically;
  - in production the server refuses to start with missing or weak JWT secrets.
- **Login limits:** failed logins are rate-limited per IP plus email, so one user can't lock out a whole clinic sharing an IP.
- **Uploads:**
  - an allow-list of file types, and the file's first bytes must match its extension;
  - no SVG or HTML;
  - files are served with `nosniff`;
  - bucket links expire after 5 minutes, and access is checked before each link is issued.
- **Database rules:** CHECK constraints back up the validation (for example, working-hour slots and the report threshold).
- **Audit log:** sensitive fields are redacted, and multi-step changes such as reviews and working hours write their audit row in the same transaction.

## Run locally

Requires Node 22 and PostgreSQL 16.

```bash
cd backend && npm install && cp .env.example .env   # set DATABASE_URL
npx prisma migrate dev && npm run seed && npm run dev
cd ../frontend && npm install && npm run dev        # http://localhost:5173
```

Or run the whole stack with Docker: `cp .env.example .env`, fill it in, then `docker compose up --build` and open http://localhost:8080.

**Demo logins** (after `npm run seed`; the password is `DEMO_SEED_PASSWORD`, default `ChangeMe123!`):

- `admin@demo-institute.test`
- `coordinator@demo-institute.test`
- `supervisor@demo-institute.test`
- `therapist@demo-institute.test`

## Tests

```bash
cd backend && npm test
```

The integration tests use Vitest and Supertest against a separate `_test` database. They cover:

- the full case lifecycle;
- tenant isolation across every module;
- goal progress and report snapshots;
- appointments and weekly series;
- working hours;
- institute rules;
- upload storage.

CI runs them against Postgres 16 and builds the frontend on every push and pull request.

## Deploy

[`render.yaml`](render.yaml) is a Render Blueprint. In Render, choose **New → Blueprint** and pick this repository. It creates:

- a Postgres database;
- the API, a Docker service that applies migrations on start and, with `SEED_DEMO=true`, loads the demo institute;
- the web app, nginx proxying to the API's public URL (free services have no private network).

After the first deploy:

1. Set `DEMO_SEED_PASSWORD` on the API.
2. Fill in the `S3_*` values, for example a Cloudflare R2 bucket. Render's disk is wiped on every deploy, so uploads need a bucket.
3. If the web service's URL isn't `https://vaniupchar-web.onrender.com`, set `CORS_ORIGIN` and `APP_URL` on the API to it; if the API's URL isn't `https://vaniupchar-api.onrender.com`, set `API_UPSTREAM` on the web app to it.
4. For email (sign-up confirmation for new institutes, "forgot password" links and visit reminders to therapists), set `RESEND_API_KEY` (from [Resend](https://resend.com/api-keys)) and `EMAIL_FROM` on a domain you have verified in Resend. Without a verified domain, Resend's test sender `onboarding@resend.dev` only delivers to your own Resend account's address. Leave the key empty to skip verification.

Free Render services sleep when idle, so the first request after a while is slow.

## Out of scope

These were left out on purpose:

- billing;
- staff working in several organizations;
- clinic branches;
- a caregiver portal;
- email and SMS delivery;
- offline mode;
- localization;
- Postgres row-level security (isolation is enforced in the app and tested).
