# VaniUpchar — Frontend

React client for the VaniUpchar speech-language therapy platform (Smart India Hackathon 2024, PS **SIH1714**).
Same architecture as the ZoopLegal frontend — Vite · React 18 · Tailwind + shadcn/ui primitives · TanStack Query ·
Axios (cookie auth with silent refresh) · HashRouter · Sonner toasts — with its own visual identity:
deep **teal + coral** on a soft mint canvas, Plus Jakarta Sans, rounded cards and a light sidebar.

## Run

```bash
cd frontend
npm install
cp .env.example .env     # optional in development
npm run dev              # http://localhost:5173
```

Start the backend first (`../backend`, default port 9082). In development Vite proxies `/api` **and** `/socket.io`
to it, so the HttpOnly auth cookies and live notifications work with no CORS setup. After `npm run seed` on the
backend, the login page shows one-click demo accounts (Admin, Coordinator, Supervisor, Therapist).

For a production build set `VITE_API_BASE_URL` (e.g. `https://api.example.com/api`) and `VITE_SOCKET_URL`, and make sure
the backend `CORS_ORIGIN` matches the site origin and the cookie settings suit your domains.

## Structure

```
src/
  api/          one *.api.js per backend module (thin axios wrappers)
  components/
    ui/         shadcn primitives (button, dialog, select, tabs, …)
    common/     DataTable, PageHeader, StatusBadge, KpiCard, ReviewDialog, EntityPicker (+User/Patient/Case pickers) …
    layout/     AppLayout, Sidebar, Topbar, NotificationBell, AuthLayout, ProtectedRoute, PermissionGuard
  constants/    module keys, role codes, status lists + badge colours
  context/      AuthContext
  hooks/        usePermission, useListState (URL-synced filters), useDebounce, useLiveNotifications (Socket.IO)
  lib/          apiClient (refresh-on-401), queryClient, socket, utils
  pages/        auth · dashboard · patients · cases · plans · sessions · reports · feedback · users · audit · notifications · settings
```

## What each role sees

| Role | Main screens |
|---|---|
| **Admin** | Everything, incl. staff management and the audit log |
| **Coordinator** | Registers patients/cases, **allocates** cases (workload shown), dashboard with unallocated cases |
| **Supervisor** | Their cases: **reviews plans and reports**, gives feedback, **rates therapists**, closes cases |
| **Therapist** | Their cases: writes plans (goal/activity editor), logs sessions, writes progress reports |

Navigation items, buttons and routes are hidden/guarded using the same permission matrix as the API
(`usePermission` mirrors the backend RBAC); the API remains the source of truth.

## Workflow in the UI

1. Coordinator: *Patients → Register patient*, then *Register case* → **Allocate** (therapist + supervisor).
2. Therapist: case page → **New plan** (goals + activities) → *Save & submit for review*.
3. Supervisor: **Review plan** → Approve (case becomes *Active*) or Request changes (with remarks).
4. Therapist: **Log session**; at 10 completed sessions a *Report due* badge and a live notification appear.
5. Therapist: **New progress report** → submit. Supervisor: **Evaluate** → Approve (next 10-session cycle starts) or Return.
6. Supervisor: **Give feedback** and **Rate therapist**; close the case as *Improved* or *Discontinued*.

Notifications arrive live (Socket.IO `notification:new`) and refresh the affected screens.
