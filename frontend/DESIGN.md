# VaniUpchar frontend design system

## Direction

- **Product:** clinical workspace for speech-language therapy institutes: intake → allocation → plans → sessions → supervisor review → reports
- **Character:** calm, exact, a little warm
- **World:** the clinic's case file. Paper-white / graphite surfaces, deep teal ink, the voice waveform
- **Moments:** the dashboard's weekly sessions chart; the segmented "towards next report" meter on a case
- **Signature:** case and patient file numbers are always mono tags (`.file-ref`)

## Rules

- **Colour** (`src/index.css`): neutral cool-grey ramp for every surface. Teal `primary` is the only accent (primary buttons, links, selection, the chart series that matters). Coral `accent` means "needs attention" and nothing else: unread counts, report due, missed sessions. `success`, `warning`, `destructive`, `info` are semantic and appear as dots, text or 5–10 % tints, never as filled pills. `npm run check:contrast` checks every pair in both themes.
- **Status:** `StatusBadge` = neutral label + coloured dot. Tones live in `constants/modules.js` (`TONE`): neutral, info, active, success, warning, danger. Reuse them; do not add colour classes in pages.
- **Type:** Plus Jakarta Sans 400/500/600, IBM Plex Mono for codes, numbers in charts and counts. Sentence case everywhere, no uppercase tracked labels. Page title `text-xl/2xl font-semibold`; card title 15px semibold; labels `text-xs text-muted-foreground`. Figures use `tabular-nums`.
- **Radii:** controls 8px (`rounded-md`), cards / tables / dialogs 12px (`rounded-xl`), badges 6px.
- **Elevation:** hairline borders; `shadow-card` (barely there) on cards, `shadow-pop` on menus, popovers, dialogs.
- **Motion:** colour/opacity transitions only, 150 ms; buttons scale to 0.98 on press. No looping animation except spinners and loading skeletons.
- **Icons:** lucide only, 16px, `strokeWidth` 1.75 in navigation, muted colour. No emoji in the interface.
- **Copy:** no exclamation marks, no greeting headlines, no trailing period on single-sentence labels/descriptions. Required fields: `<span className="text-destructive">*</span>`.

## Shared pieces

| Piece | Where | Notes |
|---|---|---|
| Tokens | `src/index.css`, `tailwind.config.js` | `info` colour, `mono` font, `shadow-card` / `shadow-pop`, `.file-ref` |
| Shell | `components/layout/AppLayout, Sidebar, Topbar, BrandMark` | 240px sidebar, breadcrumb topbar, content max 1440px, Esc closes the mobile menu, document title per page |
| Page header | `components/common/PageHeader` | `back` (`{to}` or `{onClick}`), `meta` row under the title, right-aligned `actions` |
| Tables | `components/ui/table`, `components/common/DataTable` | sentence-case headers, keyboard-openable rows (Enter), columns hide on narrow screens via `className: "hidden md:table-cell"` |
| Tabs | `components/ui/tabs` | underline tabs that scroll horizontally |
| Buttons | `components/ui/button` | `dangerGhost` for row-level delete/remove; `accent` variant now equals `default` |
| Stats | `components/common/KpiCard` | label + figure + context, real `<button>` when clickable, no icon tiles |
| States | `EmptyState`, `Loader`, `DataTable` error state | |
| Dialogs | `components/ui/dialog` | fit the viewport on phones, discard-changes guard kept |

## Page checklist

All routes in `App.jsx` were reviewed and render without console errors (admin account, desktop 1440px and phone 375px).

| Area | Pages | Status |
|---|---|---|
| Public / auth | Landing, Login, Register, Verify email, Forgot / Reset password, Force password change, 404 | Done |
| Dashboard | Admin / coordinator / custom-role overview, supervisor, therapist variants | Done |
| Patients | List, detail, register / edit dialog | Done |
| Cases | List, detail (overview, assessment, plans, goal progress, appointments, sessions, reports, feedback, timeline, allocations), register / edit, allocate, close dialogs | Done |
| Therapy plans | List, detail, editor (page + dialog) | Done |
| Sessions | List, log-session dialog | Done |
| Appointments | Week grid, list view, book / reschedule, working hours, cancel, details | Done |
| Progress reports | List, detail (print), write / edit dialog | Done |
| Supervision | Review dialog (plans, reports), feedback & ratings page, rating and feedback dialogs | Done |
| Administration | Staff, roles & permissions, masters, report templates, institute rules, audit log | Done |
| Personal | Profile, notifications (page + bell), chat | Done |

## Not verified in a browser

- Coordinator dashboard (shares the admin overview code path). Therapist and supervisor dashboards, case actions and the review dialog were checked with the seed accounts
- Chat with real conversations and attachments (seed has none)
- Printing a progress report to PDF
