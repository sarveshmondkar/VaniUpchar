# VaniUpchar audit report

Audit date: 27 November 2026. Code audited: `main` at `46896c3`.

The brief named the app "OneNote". The only application in this repository is **VaniUpchar**, a clinical platform for speech-language therapy, so that is what was audited.

**How each finding was checked**

| Mark | Meaning |
|---|---|
| **Live** | Reproduced in the running app (local dev servers, demo institute). |
| **Code** | Confirmed by reading the code path end to end. |
| **Unverified** | A concern that could not be confirmed; the finding says what would confirm it. |

Read-only checks were used wherever possible. No application code was changed during the audit.

---

## A. Executive summary

**What it is:** a multi-tenant web app for speech-language therapy institutes. It runs one clinical cycle:

register patient and case → allocate a therapist and supervisor → therapy plan → supervisor review → sessions → progress report → supervisor evaluation → feedback and rating → close.

It was built for Smart India Hackathon problem SIH1714 (Ministry of Social Justice and Empowerment).

**Maturity:** a strong pilot-grade product.
- The core supervised-therapy workflow is complete, connected and covered by tests.
- It is not yet ready to hold real patient data. Four issues need fixing first:
  - staff management lets a lower role create or promote an Admin (S1);
  - therapists can read every patient in the institute (S2);
  - staff can't recover a lost password (S3);
  - re-allocating a case leaves its visits with the old therapist (D1).

**Biggest strengths**
- **Tenant isolation:** enforced on every query and tested module by module in `tenantIsolation.test.js`.
- **Role scoping of clinical records:** plans, sessions, reports, feedback and ratings are limited to the cases a user is on.
- **Progress is measured:** goals have a baseline, target and cue level, and sessions record trials and correct answers per goal. Reports are drafted from that data, frozen when approved, and the sessions they cover lock against edits.
- **Supervision is built in:** a plan must be approved before sessions can be logged, reports are reviewed, and a review queue with a 3-day overdue flag keeps supervisors on time.
- **Engineering hygiene:**
  - 39 integration tests;
  - CI;
  - database CHECK constraints;
  - an audit log with sensitive fields redacted;
  - CSRF origin checks;
  - upload content checks.

**Biggest weaknesses**
- **Staff access control:** rank isn't enforced when creating or editing users (S1).
- **Patient data isn't scoped:** any therapist can read every patient (S2).
- **Clinical intake is thin:** there's no structured assessment, medical history or consent (C1, C2).
- **Appointments lose track of their case:** they aren't updated when a case is re-allocated, closed or deleted (D1, D2).
- **Half-built features:** discharge summaries and creating custom report templates look available but can't be used (F1, F2).

**Overall readiness:** suitable for demos, training and a supervised pilot with fake or consented data. It needs the Critical and High items in section J before real patient data goes in.

---

## B. Application map

### Modules

| Area | Module | Purpose | Screen(s) |
|---|---|---|---|
| Public | Landing | Explains the product; sign in or register | `/` (signed out) |
| Auth | Sign in, Register institute, Profile | Accounts, password change | `/login`, `/register`, `/settings/profile` |
| Overview | Dashboard | Role-specific summary, charts, review queue, upcoming visits | `/` (signed in) |
| Overview | Chat | One-to-one real-time messages with attachments | `/chat` |
| Overview | Notifications | In-app alerts (allocation, reviews, report due, reminders) | `/notifications`, bell |
| Clinical | Patients | Patient registry and demographics | `/patients`, `/patients/:id` |
| Clinical | Cases | One episode of care per complaint; allocation and closure | `/cases`, `/cases/:id` (8 tabs) |
| Clinical | Therapy plans | Versioned goals and activities with baseline, target and cue level; review | `/plans`, `/plans/:id`, `/plans/:id/edit` |
| Clinical | Appointments | Week grid or list, weekly series, working hours, reminders | `/appointments` |
| Clinical | Sessions | Session notes and per-goal trials | `/sessions` (plus dialogs from the case) |
| Clinical | Progress reports | Drafted from session data; review; snapshot; PDF | `/reports`, `/reports/:id` |
| Clinical | Report templates | Section templates used when writing a report | `/report-templates` |
| Evaluation | Feedback and ratings | Supervisor feedback per plan or report; clinical rating on 5 criteria | `/feedback` |
| Administration | Staff | Users, roles, activation | `/users` |
| Administration | Roles and permissions | Role ranks; view, create, edit and delete per module | `/roles` |
| Administration | Audit log | Every create, update, review and login | `/audit-logs` |
| Administration | Masters | Configurable lists (case types, priorities…) | `/masters` |
| Administration | Institute rules | Sessions per report; rating weights (admin only, from the user menu) | `/settings/institute` |

### How the modules connect

```mermaid
flowchart LR
  P[Patient] --> C[Case]
  C -->|allocate| A[Therapist + Supervisor]
  C --> PL[Therapy plan] -->|review| PL
  PL -->|approved| S[Sessions + goal measures]
  AP[Appointments] -->|log session| S
  S -->|N sessions| R[Progress report] -->|review| R
  R --> F[Feedback + rating]
  C -->|close| X[Improved / Discontinued]
  S & R & PL & C --> AU[Audit log]
  PL & R & C & AP --> N[Notifications]
```

**Navigation:** a sidebar grouped into Overview, Clinical, Evaluation and Administration. Items are hidden when the role can't view that module. A few settings are only in the user menu: Profile, and Institute rules (admin).

---

## C. User persona audit

Patients and caregivers aren't users of the system; they exist only as records. Front-desk work is done by the **Coordinator** role. There are no doctor or nurse roles: the clinicians are **therapists** (often student therapists) and **supervisors**.

### Admin
- **Responsibilities:** sets up the institute, staff, roles, masters, templates and rules; reads the audit log; full clinical access.
- **What works:**
  - all modules;
  - the institute rules page;
  - the role permission matrix with rank checks on roles;
  - the audit log filtered by module and action.
- **Problems:**
  - **S1:** another role given staff permissions can create a new Admin.
  - **S3:** there's no way to reset a staff member's password.
  - **F1:** "New template" never appears.
- **Missing:**
  - password reset for staff;
  - forcing a password change after first sign-in (S5);
  - a log of who viewed which patient (S6);
  - a data export or backup view.

### Coordinator (front desk)
- **Responsibilities:** register patients, open cases, allocate and re-allocate, book visits.
- **What works:**
  - patient registration with automatic codes (PT-0001);
  - "New case" from the patient page with the patient pre-filled;
  - allocation with caseload bars on the dashboard;
  - booking from the week grid.
- **Problems:**
  - **D3:** nothing warns about a duplicate patient.
  - **D1:** re-allocating a case leaves its booked visits with the old therapist.
  - **U1:** the case page doesn't show the case's visits, and there's no "Book visit" there.
- **Missing:**
  - duplicate check;
  - patient check-in or attendance status for today;
  - a printable day list of visits.

### Supervisor
- **Responsibilities:** review plans and reports, give feedback, rate therapists.
- **What works:**
  - the review queue (oldest first, overdue flag);
  - "request changes" requires remarks;
  - report review with the data snapshot;
  - ratings with institute weights;
  - the team caseload chart.
- **Problems:**
  - **U3:** a long review comment typed in a dialog is lost on Escape or an outside click.
  - **C1:** there's no assessment data to check a plan's baseline against.
- **Missing:** a side-by-side comparison of plan versions when a revised plan comes back.

### Therapist (often a student)
- **Responsibilities:** write plans, log sessions with per-goal trials, write reports, run visits.
- **What works:**
  - plan editor;
  - session dialog with goal measures;
  - "Log session" from an appointment, which closes the visit;
  - report drafted from goal data;
  - goal progress charts;
  - working hours;
  - "My clinical rating".
- **Problems:**
  - **S2:** can open any patient's record, not just their own.
  - **U3:** the plan editor has no unsaved-changes guard.
  - **U2:** the Sessions list has no patient name or search.
- **Missing:**
  - an assessment form;
  - a discharge summary;
  - a home programme to share with caregivers (C4).

### Custom roles
- **What works:** a role created on the Roles page gets view-only access by default, outside the sensitive modules. A role can't grant a permission the person granting it doesn't have.
- **Risk:** S1 applies as soon as an admin grants a custom role users:create or users:edit.

---

## D. Module-by-module audit

| Module | Works (how checked) | Broken, incomplete or risky | Recommendations |
|---|---|---|---|
| **Sign in / Register** | Rate-limited login; refresh token stored hashed and rotated; deactivated accounts blocked on every request (Code). Landing page for visitors (Live). | **S4:** a capitalised email fails to sign in (Live: `Therapist@Demo-Institute.test` returns 401). **S3:** no "forgot password". **S8:** no idle timeout. Institute sign-up has no email verification (Code). | Store and compare emails lowercased and trimmed. Add admin-triggered password reset. Add an idle sign-out option. |
| **Profile** | Change password; other sessions signed out (Code). | — | — |
| **Dashboard** | Role layouts; charts; queue; agenda (Live, tests). | Week and month buckets use UTC (D6). | Bucket by clinic time zone. |
| **Patients** | Create, edit and search; delete blocked while cases are open; soft delete; audit (Code, Live). | **S2:** not role-scoped. **D3:** no duplicate check. **C2:** no medical or developmental history, hearing status, precautions or consent fields. Phone fields are free text, 7–20 characters, with no format check. | Scope to the user's cases. Warn when name + date of birth or phone already exist. Add a clinical-history section and a consent record. |
| **Cases** | Atomic case numbers; allocation history; close with a reason (required when discontinued); deletion blocked once sessions are logged; 8 tabs (Live). | **D1:** re-allocation doesn't move booked visits. **D2:** closing or deleting doesn't cancel booked visits. **U1:** no Appointments tab. **C3:** closing records only a reason, no discharge summary. **D4:** several open cases per patient are allowed without a warning. | On re-allocate, move future visits to the new therapist and re-check working hours. On close or delete, cancel future visits. Add an Appointments tab. |
| **Therapy plans** | Versions; goals with baseline, target and cue level; submit, review and request changes (Code, tests). | **U3:** no unsaved-changes guard on `/plans/:id/edit`. **C1:** baselines have no linked assessment. | Warn before leaving with unsaved edits. Link baselines to an assessment. |
| **Appointments** | Week grid, weekly series (all or nothing), working hours, cancel a single visit or the series, reminders (Live, tests). | **D5:** the clash check and the insert aren't atomic. The grid uses the browser's time zone (U6). No check-in or "arrived" state. The grid scrolls sideways on phones (U7). | Add a database exclusion constraint. Add an "Arrived" status for the front desk. |
| **Sessions** | Future dates rejected; sessions covered by a submitted report are locked; goal measures (Code, tests). | **U2:** list shows the case number but not the patient name; no search or date filter (Live). | Add a patient column, search and date range. |
| **Progress reports** | Threshold from institute rules; draft from goal data; snapshot on approval; PDF; review (Live, tests). | **F2:** reports have no type, so discharge reports aren't possible. | Add a report type, and a discharge report at case closure. |
| **Report templates** | Edit, restore standard wording, deactivate; "Use" for progress templates (Live). | **F1:** the "New template" button never renders. The page passes `action`, but `PageHeader` reads `actions` (Live and Code: `reportTemplatesPage.jsx:77`, `PageHeader.jsx:3`). **F2:** the "Discharge summary" template has no "Use" and no workflow. | Fix the prop name. Wire up discharge templates or hide them. |
| **Feedback and ratings** | Scoped by role; weighted overall score; one rating per case and therapist (Code, tests). | — | — |
| **Chat** | Real time; attachments checked by type and content; signed bucket links (tests). | Unverified: attachments are never deleted (no clean-up of unsent uploads). | Add a clean-up job for uploads never attached to a message. |
| **Notifications** | In-app; links to the item; mark all as read (Code). | In-app only (email and SMS are out of scope). | — |
| **Staff** | Create, edit, deactivate; can't deactivate yourself or change your own role; sessions revoked on deactivation (Code). | **S1:** no rank check on the role being assigned or on the person being edited. **S3:** no password reset. **S5:** the "Temporary password" is never forced to change. | Apply the rank rule used on Roles. Add reset and force-change. |
| **Roles and permissions** | Rank checks; can't grant what you lack; Admin can't be restricted; system roles protected (Code). | Coordinators can open the Roles page read-only (Live). That's harmless but extra navigation. | — |
| **Audit log** | Creates, updates, reviews and sign-ins; IP address; redaction (Live). | **S6:** viewing patient records isn't logged. **S7:** failed sign-ins aren't logged. | Log reads of patient and case records, and failed sign-ins. |
| **Masters** | List, add, edit and remove values per type (Code). | — | — |
| **Institute rules** | Admin-only; CHECK constraint (Live, tests). | Other users' browsers can show the old threshold for up to 5 minutes. | Acceptable. |

---

## E. End-to-end workflow audit

### 1. Patient registration to allocation (Coordinator)
1. Patients → "Register patient": name is required; date of birth can't be in the future.
2. Patient page → "New case": the patient is pre-filled; chief complaint is required.
3. Case → "Allocate": choose a therapist and supervisor; both are notified.

- **Friction:** no duplicate warning (D3), and no clinical history at intake (C2).
- **Data reuse:** good. The patient carries through to the case, plan, sessions and reports.

### 2. Plan to approval (Therapist, then Supervisor)
1. The therapist creates a plan from the case and submits it.
2. The supervisor sees it in the queue and either approves it or requests changes; remarks are required for changes.
3. Approval makes the case Active.

- **Missing transition:** there's no assessment step before the plan (C1).
- **Data loss risk:** long text in the plan editor isn't protected (U3).

### 3. Booking to session (Coordinator or Therapist)
1. Book from the week grid, inside the therapist's working hours; weekly series are all or nothing.
2. A reminder goes out 24 hours before.
3. "Log session" on the visit opens the session dialog linked to the visit, which closes it.

- **Gaps:**
  - no check-in step (arrived or waiting);
  - the case page has no list of its visits (U1);
  - re-allocation leaves visits with the old therapist (D1).

### 4. Sessions to report to evaluation
1. When the institute's threshold of completed sessions is reached, a "report due" notification goes out.
2. The report is drafted from goal outcomes and attendance; the therapist submits it.
3. The supervisor approves or returns it. Approval freezes a snapshot and locks the sessions it covers; the next report cycle starts.

- This works well. It's the strongest part of the product.

### 5. Feedback and rating (Supervisor)
1. Give feedback on a plan or report, and rate the therapist on 5 weighted criteria.

- Works. Therapists see their own rating on the dashboard.

### 6. Case closure
1. "Close case" → Improved (only from Active) or Discontinued (reason required).

- **Dead ends:**
  - no discharge summary (F2, C3);
  - future visits are left booked and still trigger reminders (D2).

### 7. Staff onboarding
1. Admin → Staff → "Add staff member" with a temporary password and a role.

- **Gaps:**
  - no forced password change (S5);
  - no reset (S3);
  - the rank of the assigned role isn't checked (S1).

### 8. Institute registration
1. A public form creates the institute and its admin; standard roles, masters and templates are created automatically.

- **Gap:** no email verification, so anyone can create institutes. They are isolated, but this is still a spam risk.

---

## F. Clinical feature gap analysis

| Capability | Status | Notes |
|---|---|---|
| Patient registration and demographics | **Present** | Guardian, language and referral captured. |
| Duplicate patient prevention | **Missing (expected)** | D3. |
| Longitudinal record | **Present** | Patient → cases → plans, sessions, reports, timeline. |
| Initial assessment or evaluation (case history, oral-motor exam, standardised test scores, hearing screen) | **Missing (essential)** | C1. Baselines and the diagnosis have no documented source. |
| Medical and developmental history, precautions, allergies | **Missing (expected)** | C2. Relevant to swallowing and voice work. |
| Consent (treatment and data use) | **Missing (expected)** | C2. Needed before real data; this audit makes no regulatory claim. |
| Diagnosis | **Partial** | Free-text provisional diagnosis; no coding (ICD coding optional). |
| Treatment plan with measurable goals | **Present** | Strong. |
| Session documentation | **Present** | Activities, response, observations, home assignment, per-goal trials. |
| Progress measurement and charts | **Present** | Goal charts; report outcomes. |
| Supervision and review | **Present** | Queue, service-level flag, remarks, ratings. |
| Scheduling and reminders | **Present** | Weekly series, working hours; in-app only. |
| Check-in and patient flow | **Missing (expected)** | No arrival or waiting status. |
| Discharge summary | **Partial / broken** | A template exists but can't be used (F2, C3). |
| Home programme and caregiver communication | **Partial** | Free-text home assignment only (C4). |
| Referrals out | **Missing (optional)** | "Referred by" is captured; outgoing referrals aren't. |
| Outcome reporting across the institute | **Partial** | Dashboard counts and charts; no exportable outcome report (improved vs discontinued by case type). |
| Audit trail | **Present, with gaps** | Record views aren't logged (S6). |
| Role-based access | **Present, with gaps** | S1, S2. |
| Billing, prescriptions, labs, imaging | **Out of scope** | Not part of speech therapy supervision at this scope. |
| Caregiver portal, email and SMS, offline mode, localisation | **Out of scope for now** | Listed as later work in the README. |

---

## G. UX/UI findings

| ID | Screen | Problem | Impact | Proposed solution |
|---|---|---|---|---|
| U1 | Case page, Patient page | No list of the case's visits and no "Book visit" there (Code: no appointment references in `pages/cases` or `pages/patients`) | The coordinator switches to the calendar and filters by hand | Add an Appointments tab with "Book visit" pre-filled for the case |
| U2 | `/sessions` | Shows case numbers but no patient names; only an outcome filter (Live) | Hard to find a patient's session | Add a patient column, search and a date range |
| U3 | Plan editor, session, report and review dialogs | No unsaved-changes guard; dialogs close on Escape or an outside click (Code: no `beforeunload` or blocker anywhere) | Lost clinical notes | Confirm before discarding a form that has been changed |
| U4 | Report templates | "New template" missing (F1) | Feature can't be found | Fix the prop |
| U5 | Whole app | Colour contrast not measured (axe couldn't be run; Unverified) | Possible readability problems | Run axe or Lighthouse in CI |
| U6 | Appointments grid | Uses the browser's time zone; working hours use clinic time (known shortcut) | Wrong placement outside India | Render in the clinic's time zone |
| U7 | Appointments grid on a phone | Grid is at least 760px wide and scrolls sideways (Code) | Clumsy on phones | Show a day view on small screens |
| U8 | Roles page for Coordinators | Read-only page with no actions (Live) | Navigation noise | Hide it unless the role can edit |

Earlier work already fixed missing labels on buttons, search boxes and 26 form fields, and checked phone width on the dashboard and landing page.

---

## H. Functional and technical findings

| ID | Finding | Evidence | Severity |
|---|---|---|---|
| F1 | "New template" button never renders | Live: no button for the admin. Code: `reportTemplatesPage.jsx:77` passes `action=`; `PageHeader` reads `actions`. The empty state that has its own button never shows, because 3 standard templates always exist | Medium |
| F2 | Discharge templates have no workflow | Code: "Use" only for `reportType === 'PROGRESS'`; the reports module has no report type; closing a case only takes a reason | Medium |
| D5 | Appointment clash check isn't atomic | Code comment in `appointment.service.js` | Medium |
| D6 | Dashboard buckets use UTC | Code: `dashboard.service.js` | Low |
| T1 | Single-server assumptions: in-memory rate limits, an in-process reminder timer, Socket.IO without a shared adapter | Code comments in `security.middleware.js` and `server.js` | Low now, High when scaling to more servers |
| T2 | Free Render Postgres may expire or be limited | Unverified: depends on Render's current free-tier terms | Medium for the live demo |

---

## I. Security and data integrity findings

| ID | Risk | Evidence | Severity | Mitigation |
|---|---|---|---|---|
| **S1** | **Privilege escalation through Staff.** Anyone with users:create can create an Admin. Anyone with users:edit can promote someone to Admin or change an Admin's role. Anyone with users:delete can deactivate the Admin. | Code: `users.service.js` `createUser`, `updateUser` and `deactivateUser` never compare role ranks. `roles.service.js` does compare them for roles. | **Critical** when users permissions are given to any non-admin role; otherwise High | Require the target role's rank, and the edited person's current rank, to be below the actor's own rank. Reuse the rule from `roles.service.js`. Add tests. |
| **S2** | **Patient records aren't role-scoped.** Therapists and supervisors can list and open every patient in the institute: phone, address, guardian, notes and case list. | Code: `listPatients(instituteId, query)` and `getPatient(instituteId, id)` take no user. Clinical modules use `scopeForUser`. Live: couldn't show it, because the demo's 2 patients are both on the therapist's cases. | **High** | Therapists and supervisors see only patients with a case they're on; coordinators and admins see all. Add a test to the tenant isolation suite. |
| S3 | No password recovery; the admin can't reset a password | Code: no route; `updateUserSchema` has no password field | High (operations) | Admin "Reset password" with a one-time temporary password and a forced change |
| S4 | Email matching is case-sensitive | Live: a capitalised email gets 401. Code: no lowercasing; addresses differing only by case can coexist | Medium | Lowercase and trim on write and on sign-in; migrate existing rows |
| S5 | Temporary password never has to be changed | Code | Low | A `mustChangePassword` flag checked at sign-in |
| S6 | Viewing a patient record isn't audited | Code: `getPatient` and `getCase` don't call `recordAudit` | Medium | Log record views (patient and case) |
| S7 | Failed sign-ins aren't audited | Code: the audit is written only after a successful sign-in | Low | Log failures with the email and IP |
| S8 | No idle timeout; the refresh token lasts 7 days | Code: `env.js` | Low | Optional idle sign-out for shared clinic computers |
| S9 | Emails are unique across all institutes, so registering with a used email reveals that it exists elsewhere | Code: `email @unique`; conflict message | Low | Generic message; a decision on multi-institute staff (out of scope) |
| D1 | Re-allocating a case doesn't move booked visits | Code: `allocateCase` never touches `Appointment`; `therapistId` is fixed when the visit is booked | **High** | Move future SCHEDULED visits to the new therapist inside the same transaction and re-check working hours. Notify both therapists. |
| D2 | Closing or deleting a case leaves future visits booked, and reminders still go out | Code: `closeCase` and `deleteCase` don't change appointments; `sendDueReminders` doesn't check the case's status or deletion | Medium | Cancel future visits on close and delete; filter reminders to open cases |
| D3 | No duplicate-patient detection | Code: `createPatient` | Medium | Warn on a matching name and date of birth, or phone; let the user confirm |
| D4 | Several open cases per patient allowed silently | Code: `createCase` | Low | Warn, but allow (it can be legitimate) |

---

## J. Prioritised action plan

Kind: Bug = bug fix, Feature = missing feature, UX = UX improvement, Enh = enhancement.

| ID | Module | Issue | Category | Severity | Impacted user | Recommended solution | Depends on | Priority | Kind |
|---|---|---|---|---|---|---|---|---|---|
| J1 | Staff | S1: no rank check when assigning roles | Security | Critical | Admin, institute | Rank rule from roles applied to create, edit and deactivate; tests | — | P0 | Bug |
| J2 | Patients | S2: not role-scoped | Security | High | Patients, Therapist | Scope by case membership; isolation test | — | P0 | Bug |
| J3 | Cases / Appointments | D1: re-allocation leaves visits with the old therapist | Data integrity | High | Coordinator, Therapist | Move future visits in the allocation transaction | — | P0 | Bug |
| J4 | Staff / Auth | S3: no password reset | Feature gap | High | All staff | Admin reset plus forced change (with J8) | — | P0 | Feature |
| J5 | Cases / Appointments | D2: close or delete leaves visits and reminders | Data integrity | Medium | Therapist | Cancel on close and delete; filter reminders | — | P1 | Bug |
| J6 | Auth | S4: case-sensitive emails | Functional | Medium | All | Normalise emails plus a migration | — | P1 | Bug |
| J7 | Report templates | F1: "New template" hidden | Functional | Medium | Admin | Rename the prop to `actions` | — | P1 | Bug |
| J8 | Staff | S5: temporary password never forced to change | Security | Low | Staff | `mustChangePassword` | J4 | P1 | Feature |
| J9 | Patients | D3: duplicate patients | Data integrity | Medium | Coordinator | Match warning on create | — | P1 | Feature |
| J10 | Case closure / Reports | F2, C3: no discharge summary | Clinical | Medium | Therapist, Supervisor | Report type plus a discharge report at closure | — | P1 | Feature |
| J11 | Audit | S6, S7: views and failed sign-ins not logged | Security | Medium | Admin | Audit record views and sign-in failures | — | P1 | Enh |
| J12 | Case page | U1: visits not shown on the case | UX | Medium | Coordinator, Therapist | Appointments tab with "Book visit" | — | P1 | UX |
| J13 | Forms | U3: no unsaved-changes guard | UX | Medium | Therapist, Supervisor | Confirm before discarding a changed form | — | P1 | UX |
| J14 | Sessions | U2: no patient name or search | UX | Medium | All clinical | Patient column, search, date range | — | P2 | UX |
| J15 | Intake | C1: no structured assessment | Clinical | High | Therapist, Supervisor | Assessment form per case, linked to plan baselines | — | P2 | Feature |
| J16 | Patients | C2: history, precautions, consent | Clinical | Medium | Therapist | Clinical history section plus a consent record | J15 | P2 | Feature |
| J17 | Appointments | Check-in / arrived state | Workflow | Medium | Coordinator | An "Arrived" status and a today list | — | P2 | Feature |
| J18 | Appointments | D5: clash race | Data integrity | Medium | Coordinator | Database exclusion constraint on therapist and time range | — | P2 | Refactor |
| J19 | Whole app | U5: contrast unverified | Accessibility | Low | All | axe in CI | — | P3 | Enh |
| J20 | Platform | T1: single-server assumptions | Performance | Low | — | Redis for rate limits and Socket.IO; a job queue for reminders | Scaling | P3 | Refactor |
| J21 | Dashboard, Grid | D6, U6: UTC and browser time zone | Functional | Low | All | Use the clinic's time zone everywhere | — | P3 | Bug |
| J22 | Register | No email verification | Security | Low | — | Verify the institute's email before activating it | Email delivery | P3 | Feature |

---

## K. Quick wins

Each takes less than about an hour and has its own check.

1. **J7:** rename `action` to `actions` in `reportTemplatesPage.jsx` (one line).
2. **J6:** lowercase and trim emails in the sign-in, register and staff schemas, plus a one-off SQL update.
3. **J1:** add the rank check to `users.service.js`, reusing the logic in `roles.service.js`, with tests.
4. **J5:** cancel SCHEDULED visits in `closeCase` and `deleteCase`; add `case: { status: open, deletedAt: null }` to the reminder query.
5. **J14:** add a patient name column to the Sessions table; the data is already returned with the case.
6. **U8:** hide Roles for roles without edit permission.

## L. Long-term improvements

- **Clinical depth:** an assessment module (C1), clinical history and consent (C2), a discharge workflow (C3), home programmes shared with caregivers (C4), and an outcome report by case type and therapist.
- **Front-desk flow:** check-in, a day list, rescheduling from the case, and SMS or email reminders through a job queue.
- **Security:** access logging, password reset and policy, idle timeout, optional two-factor sign-in for admins, and a data-protection review before real patient data. India's DPDP Act 2023 is likely relevant; this audit makes no compliance claim.
- **Scale:** Redis-backed rate limits and Socket.IO, a job queue, database constraints for appointment overlaps, and backups and restore tests for the managed database.

---

## M. Overall product readiness

| Area | Rating | Reasoning |
|---|---|---|
| UX | **Good** | Consistent components, role-based dashboards, clear empty and error states, labelled controls. Losses: no unsaved-changes guard, visits not shown on cases, a thin Sessions list. |
| Functionality | **Good** | Core flows are verified by 39 integration tests and in the browser. Two features look available but aren't usable (F1, F2). |
| Clinical workflow | **Fair** | The supervision and measurement loop is excellent. Intake (assessment, history, consent) and discharge are missing. |
| Operational workflow | **Fair** | Scheduling is solid. Missing: check-in, password reset, and visit handling on re-allocation and closure. |
| Accessibility | **Good, partly verified** | Labels and names were fixed and checked; keyboard focus uses Radix defaults. Contrast and screen-reader passes not done. |
| Security | **Fair** | Strong foundations (isolation, cookies, CSRF, redaction, upload checks), but S1 and S2 must be fixed before real use. |
| Data integrity | **Good, with gaps** | Atomic counters, CHECK constraints, locks on reported sessions, snapshots. Gaps: visits across re-allocation and closure, duplicates. |
| Reliability | **Good for one server** | Errors are handled and audits written inside transactions where needed. The reminder timer runs in-process. |
| Scalability | **Limited** | Fine for one clinic on one server. Running several servers needs shared stores (T1). |

### Not covered by this audit, and what would cover it
- **Real S3 or R2 bucket uploads:** tested only with a fake client. Needs bucket credentials.
- **The deployed Render site:** not deployed yet.
- **Screen readers and colour contrast:** running axe in the page was blocked. Run axe or Lighthouse locally or in CI.
- **Load and concurrency:** no load test. Use k6 or a similar tool against a staging copy.
- **The patient leak (S2) in the running app:** needs a patient who isn't on the therapist's cases. The code path is unambiguous.
