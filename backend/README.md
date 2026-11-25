# VaniUpchar — Backend

Speech-Language Therapy Clinical Services platform (Smart India Hackathon 2024, PS **SIH1714**,
Ministry of Social Justice and Empowerment).

Digitizes the clinical cycle: **case allocation → therapy plan → supervisor review → sessions →
progress report (after the institute's session threshold, default 10) → supervisor evaluation → feedback + clinical rating**, repeating until
the case is *improved* or *discontinued*.

Stack and structure follow the ZoopLegal codebase: Express (ESM) · Prisma 7 + PostgreSQL · Zod ·
JWT in HttpOnly cookies · feature modules (`routes → controller → service`, `validation` with Zod).

## Setup

```bash
cd backend
npm install
cp .env.example .env        # fill in DATABASE_URL (PostgreSQL) + JWT secrets
npx prisma generate
npx prisma migrate dev --name init
npm run seed                # optional demo institute + 4 demo users
npm run dev                 # http://localhost:9082
```

### Run everything with Docker

From the repository root:

```bash
cp .env.example .env        # set POSTGRES_PASSWORD, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
docker compose up --build   # http://localhost:8080
docker compose exec backend npm run seed   # optional demo data
```

nginx serves the built frontend and proxies `/api` and `/socket.io` to the backend, so the browser sees one origin. Migrations are applied when the backend container starts.

## Tests

```bash
npm test
```

Integration tests (Vitest + Supertest) run against a **separate** database: `TEST_DATABASE_URL`, or your `DATABASE_URL` with `_test` appended to the database name (e.g. `vaniupchar_new_test`). Each run creates that database if needed, drops its schema and applies all migrations. Refuses to reset any database whose name doesn't end in `_test`.

- `test/workflow.test.js` — one case through the full lifecycle: register → allocate → plan (changes requested, then approved) → 10 sessions (a missed one doesn't count) → report (returned, then approved; covered sessions lock) → close. Also checks audit redaction.
- `test/tenantIsolation.test.js` — two institutes; institute A tries to read, change, delete and link to institute B's records through every module (patients, cases, plans, sessions, reports, users, roles, templates, masters, chat, attachments, feedback, ratings, notifications, audit log, dashboard).

GitHub Actions (`.github/workflows/ci.yml`) runs these tests against Postgres 16 and builds the frontend on every push to `main` and every pull request.

## API docs (Swagger)

Start the server and open **http://localhost:9082/api/docs** (raw OpenAPI JSON: `/api/docs.json`).
Call `POST /auth/login` from the page first — the browser keeps the HttpOnly cookie and sends it with every
*Try it out* request. Request bodies and query parameters are generated from the Zod validation schemas
(`src/docs/zodToOpenApi.js`), so docs and validation can't drift apart. When you add a route, add one row to the
`ENDPOINTS` table in `src/docs/openapi.js`. Disable in production with `SWAGGER_ENABLED=false`
(it is off by default when `NODE_ENV=production`).

## Layout

```
prisma/            schema.prisma, seed.js
src/
  config/          env.js, prisma.js
  constants/       roles, modules (RBAC matrix), statuses
  middlewares/     auth, rbac, validate (Zod), error
  docs/            OpenAPI spec builder + Swagger UI mount
  utils/           ApiError, apiResponse, asyncHandler, queryHelpers, auditLogger, notify, tokens, zodHelpers
  modules/         auth, users, roles, patients, cases, notifications   (+ more coming)
```

## Roles

| Role | Does |
|---|---|
| ADMIN | everything |
| COORDINATOR | registers patients/cases, allocates cases to a therapist + supervisor |
| SUPERVISOR | reviews plans/reports, feedback, clinical ratings (sees only supervised cases) |
| THERAPIST | (student) writes plans, logs sessions, writes progress reports (sees only own cases) |

## Workflow (SIH1714)

```
Coordinator registers patient + case ─▶ allocates therapist + supervisor      (case: ALLOCATED)
Therapist drafts plan (goals + activities) ─▶ submits
Supervisor reviews ─▶ APPROVED (case: ACTIVE)  |  CHANGES_REQUESTED (therapist edits, resubmits)
Therapist logs sessions ─▶ at 10 completed sessions a "report due" alert fires
Therapist writes progress report ─▶ submits ─▶ Supervisor APPROVES | RETURNS
        └── next 10-session cycle starts; repeat until the case is closed
Supervisor/Coordinator closes case: IMPROVED | DISCONTINUED (+reason)
Supervisor gives feedback + clinical rating (1-5 on 5 criteria) per therapist per case
```

Every review remark is also stored as `SupervisorFeedback`; every state change writes an audit log and
sends an in-app notification (also pushed live over Socket.IO).

## API

All responses use `{ success, message, data, meta? }`. Auth is cookie-based (HttpOnly access + refresh).
List endpoints are paginated (`page`, `pageSize`) and scoped by role: a therapist only sees their own
cases, a supervisor only the cases they supervise, admin/coordinator see everything.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` `login` `refresh` `logout` · `GET /api/auth/me` · `POST /api/auth/change-password` |
| Users / Roles | `GET/POST/PATCH/DELETE /api/users` (`?roleCode=SUPERVISOR`) · `GET /api/roles` |
| Patients | `GET/POST/PATCH/DELETE /api/patients` |
| Cases | `GET/POST/PATCH/DELETE /api/cases` · `POST /:id/allocate` (Admin/Coordinator) · `POST /:id/close` · `GET /:id/allocations` · `GET /:id/timeline` |
| Therapy plans | `GET/POST /api/plans` · `GET/PATCH /api/plans/:id` · `POST /:id/submit` · `POST /:id/review` (Supervisor: `{decision: APPROVED \| CHANGES_REQUESTED, remarks}`) |
| Sessions | `GET/POST /api/sessions` · `GET/PATCH /api/sessions/:id` |
| Progress reports | `GET/POST /api/reports` · `GET/PATCH /api/reports/:id` · `POST /:id/submit` · `POST /:id/review` (Supervisor: `{decision: APPROVED \| RETURNED, remarks}`) |
| Feedback | `GET/POST /api/feedback` |
| Clinical ratings | `GET/POST /api/ratings` · `GET /api/ratings/therapists/:id/summary` |
| Dashboard | `GET /api/dashboard` (role-specific) · `GET /api/dashboard/workload` (Admin/Coordinator) |
| Notifications | `GET /api/notifications` · `PATCH /read-all` · `PATCH /:id/read` |
| Audit | `GET /api/audit-logs` (Admin; filters: module, action, userId, entityType, from, to) |

### Live notifications (Socket.IO)
Connect to the same origin with credentials (the access cookie authenticates the socket) and listen for
`notification:new`:
```js
const socket = io("http://localhost:9082", { withCredentials: true });
socket.on("notification:new", (n) => { /* { id, type, title, message, link, ... } */ });
```

### Business rules enforced server-side
- Only the allocated therapist writes plans / sessions / reports; only the case's supervisor (or admin) reviews, gives feedback and rates.
- One open plan and one open report per case at a time; plans are versioned.
- Sessions require an **approved** plan (case `ACTIVE`). Only `COMPLETED` sessions count toward the report trigger.
- A progress report needs **≥ 10 completed sessions** since the previous report; the session range is computed by the server.
- Sessions covered by a submitted/approved report are locked.
- A therapist can be rated only after at least one session; re-rating updates the existing rating.

## Security

- **Production config fails fast.** With `NODE_ENV=production` the server refuses to start unless `DATABASE_URL` is set and `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` are distinct random values of at least 32 characters (generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
- **CSRF.** Auth uses HttpOnly `SameSite` cookies, plus an `Origin`/`Referer` check: any non-GET request coming from a browser must come from `CORS_ORIGIN` (or the API's own origin, for Swagger UI).
- **Rate limiting.** `POST /api/auth/login` allows 10 failed attempts per IP and email every 15 minutes; `POST /api/auth/register` allows 20 per IP per hour. The counters are kept in memory (use a Redis store when running more than one instance).
- **Proxies.** Set `TRUST_PROXY` to the number of reverse proxies in front of the API so that `req.ip` (used by rate limiting and the audit log) is the real client IP.
- **Audit log.** Personal fields (phone, email, DOB, guardian, address, notes, password hashes) are stored as `[REDACTED]`. Plan/report reviews, case allocation and case closure write their audit event in the same transaction as the change, so neither is saved without the other. Other events are best-effort.
- **Role deactivation.** Users whose role is deactivated cannot log in, refresh tokens, call the API or connect to sockets.
- **Account model.** One email belongs to exactly one institute (`User.email` is globally unique). This is a deliberate product decision; a staff member working at two clinics uses two accounts. Multi-organisation membership is future work.
