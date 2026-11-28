import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FolderHeart, ClipboardCheck, FileClock, Hourglass, UserPlus, Users, UserRound, Undo2, PencilLine, AlertTriangle, CalendarDays, ArrowRight } from "lucide-react";
import { dashboardApi } from "@/api/dashboard.api";
import { usePermission } from "@/hooks/usePermission";
import KpiCard from "@/components/common/KpiCard";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CASE_STATUSES, MODULES, RATING_CRITERIA } from "@/constants/modules";
import { cn, titleCase } from "@/lib/utils";
import { BarList, Columns, Donut, ScoreRing, WeeklySessions } from "./charts";

const STATUS_STYLE = {
  REGISTERED: { stroke: "stroke-slate-400", dot: "bg-slate-400" },
  ALLOCATED: { stroke: "stroke-violet-500", dot: "bg-violet-500" },
  ACTIVE: { stroke: "stroke-teal-500", dot: "bg-teal-500" },
  IMPROVED: { stroke: "stroke-emerald-500", dot: "bg-emerald-500" },
  DISCONTINUED: { stroke: "stroke-rose-500", dot: "bg-rose-500" },
};
// Bar heights of the banner's voice waveform (VaniUpchar = "voice therapy").
const WAVE = [4, 9, 15, 7, 20, 28, 16, 34, 22, 12, 26, 38, 24, 14, 30, 18, 9, 22, 32, 15, 8, 19, 27, 12, 6, 14, 24, 10, 5];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const timeOf = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

// Greeting banner with the 2–3 things this role should act on first.
function Hero({ name, role, chips }) {
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-teal-700 via-teal-800 to-cyan-900 p-6 text-white shadow-sm sm:p-8 dark:from-teal-800 dark:via-teal-900 dark:to-slate-900">
      <svg viewBox="0 0 290 80" className="pointer-events-none absolute -right-4 bottom-0 h-28 w-auto text-teal-300 opacity-30 sm:h-36" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">
        {WAVE.map((h, i) => (
          <rect key={i} x={i * 10} y={40 - h} width="5" height={h * 2} rx="2.5" fill="currentColor" />
        ))}
      </svg>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-80">{today} · {role}</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-inherit sm:text-3xl">{greeting()}, {name}</h1>
      <div className="relative mt-5 flex flex-wrap gap-2">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={c.onClick}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium backdrop-blur transition hover:bg-white/25",
              c.alert ? "bg-accent text-white hover:bg-accent/90" : "bg-white/15",
            )}
          >
            <span className="text-base font-extrabold tabular-nums">{c.value ?? 0}</span>
            {c.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function Panel({ title, description, action, className, children }) {
  return (
    <Card className={className}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription className="mt-1">{description}</CardDescription> : null}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function CaseMix({ counts, onSelect }) {
  const segments = CASE_STATUSES.map((s) => ({ key: s, label: titleCase(s), value: counts?.[s] || 0, ...STATUS_STYLE[s] }));
  return (
    <Panel title="Case mix" description="Where every case in your view stands">
      <Donut segments={segments} centerLabel="cases" onSelect={onSelect} />
    </Panel>
  );
}

// The next 7 days as a strip of day tiles, then the next few visits.
function WeekAgenda({ upcoming, showTherapist, className }) {
  const navigate = useNavigate();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return d;
  });
  const next = upcoming.slice(0, 5);
  return (
    <Panel
      title="Coming up"
      description={upcoming.length ? `${upcoming.length} visit${upcoming.length === 1 ? "" : "s"} in the next 7 days` : "No visits booked in the next 7 days"}
      className={className}
      action={
        <button type="button" onClick={() => navigate("/appointments")} className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Calendar <ArrowRight className="h-4 w-4" />
        </button>
      }
    >
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d, i) => {
          const n = upcoming.filter((a) => sameDay(new Date(a.scheduledAt), d)).length;
          return (
            <div key={d.toISOString()} className={cn("rounded-xl border p-2 text-center", i === 0 ? "border-primary bg-primary/10" : "border-border", n && i !== 0 && "bg-secondary/60")}>
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">{i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" })}</p>
              <p className="text-lg font-extrabold leading-tight">{d.getDate()}</p>
              <div className="mt-1 flex h-2 items-center justify-center gap-0.5" aria-label={`${n} visit${n === 1 ? "" : "s"}`}>
                {Array.from({ length: Math.min(n, 4) }, (_, j) => (
                  <span key={j} className="h-1.5 w-1.5 rounded-full bg-accent" />
                ))}
                {n > 4 ? <span className="text-[9px] font-bold text-accent">+</span> : null}
              </div>
            </div>
          );
        })}
      </div>
      {next.length ? (
        <ul className="mt-4 divide-y divide-border">
          {next.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => navigate(`/cases/${a.case.id}`)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-secondary/50">
                <div className="w-20 shrink-0 text-xs">
                  <p className="font-semibold">{sameDay(new Date(a.scheduledAt), new Date()) ? "Today" : new Date(a.scheduledAt).toLocaleDateString("en-IN", { weekday: "short", day: "numeric" })}</p>
                  <p className="text-muted-foreground">{timeOf(a.scheduledAt)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.case.patient.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-mono">{a.case.caseNumber}</span> · {a.durationMinutes} min{showTherapist ? ` · ${a.therapist.name}` : ""}
                    {a.arrivedAt ? <span className="ml-1 font-semibold text-emerald-600 dark:text-emerald-300">· Arrived</span> : null}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-secondary/50 p-3 text-sm text-muted-foreground">
          <CalendarDays className="h-4 w-4" /> Booked visits will show up here.
        </div>
      )}
    </Panel>
  );
}

// Plans and reports awaiting review, oldest first, with overdue ones flagged.
function ReviewQueue({ className }) {
  const navigate = useNavigate();
  const { data } = useQuery({ queryKey: ["dashboard", "review-queue"], queryFn: dashboardApi.reviewQueue });
  if (!data) return null;
  const overdue = data.items.filter((i) => i.overdue).length;
  return (
    <Panel
      title="Review queue"
      className={className}
      description={
        <>
          {data.items.length ? `${data.items.length} waiting, oldest first.` : "All caught up: nothing waiting for review."}
          {overdue ? <span className="font-semibold text-destructive">{` ${overdue} waiting ${data.slaDays}+ days.`}</span> : ""}
        </>
      }
    >
      {data.items.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Case</TableHead>
              <TableHead className="hidden sm:table-cell">Therapist</TableHead>
              <TableHead className="text-right">Waiting</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((i) => (
              <TableRow key={`${i.type}-${i.id}`} className="cursor-pointer" onClick={() => navigate(i.type === "PLAN" ? `/plans/${i.id}` : `/reports/${i.id}`)}>
                <TableCell className="font-medium">{i.label}</TableCell>
                <TableCell>
                  <span className="font-mono text-xs">{i.caseNumber}</span> · {i.patientName}
                </TableCell>
                <TableCell className="hidden sm:table-cell">{i.therapistName || "—"}</TableCell>
                <TableCell className={cn("text-right tabular-nums", i.overdue && "font-semibold text-destructive")}>
                  {i.overdue ? <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-label="Overdue" /> : null}
                  {i.waitingDays === 0 ? "Today" : `${i.waitingDays} day${i.waitingDays === 1 ? "" : "s"}`}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="rounded-lg bg-success/10 p-4 text-sm font-medium text-success">Nothing to review. Nice work.</p>
      )}
    </Panel>
  );
}

const visitsToday = (upcoming) => upcoming.filter((a) => sameDay(new Date(a.scheduledAt), new Date())).length;
const workloadRows = (rows) => (rows || []).map((r) => ({ id: r.id, label: r.name, sub: r.qualification, value: r.openCases })).sort((a, b) => b.value - a.value);

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, can, isAdmin, isCoordinator, isSupervisor, isTherapist } = usePermission();
  // Custom roles (anything but the four standard ones) get the institute overview, limited to modules they can open.
  const isCustomRole = !(isAdmin || isCoordinator || isSupervisor || isTherapist);
  const showWorkload = isAdmin || isCoordinator;
  const view = (module) => can(module, "view");

  const { data, isLoading, isError } = useQuery({ queryKey: ["dashboard"], queryFn: dashboardApi.get });
  const workload = useQuery({ queryKey: ["dashboard", "workload"], queryFn: dashboardApi.workload, enabled: showWorkload });

  if (isLoading) return <Loader />;
  if (isError || !data) return <EmptyState title="Couldn't load the dashboard" description="Please refresh the page." />;

  const goCases = (status) => navigate(status ? `/cases?status=${status}` : "/cases");
  const goDue = () => navigate("/cases?reportDue=true");
  // First name, skipping titles like "Dr."
  const words = (user?.name || "").split(" ");
  const name = words.find((w) => !w.endsWith(".")) || words[0];
  const role = user?.role?.name || "";
  const upcoming = data.upcoming || [];
  const weekly = data.activity?.length ? (
    <Panel title="Sessions, last 8 weeks" description="Completed, missed and cancelled sessions per week" className="lg:col-span-2">
      <WeeklySessions weeks={data.activity} />
    </Panel>
  ) : null;

  if (isTherapist) {
    const criteria = RATING_CRITERIA.map((c) => ({ id: c.key, label: c.label, value: data.myRating?.criteria?.[c.key] ?? null }));
    return (
      <div>
        <Hero
          name={name}
          role={role}
          chips={[
            { label: "visits today", value: visitsToday(upcoming), onClick: () => navigate("/appointments") },
            { label: "reports due", value: data.reportsDue, onClick: goDue, alert: data.reportsDue > 0 },
            { label: "plans to finish", value: data.plansNeedingAttention, onClick: () => navigate("/plans") },
          ]}
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard icon={FolderHeart} tone="success" label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />
          <KpiCard icon={Undo2} tone="accent" label="Reports returned" value={data.reportsReturned} sub="Need your corrections" onClick={() => navigate("/reports?status=RETURNED")} />
          <KpiCard icon={ClipboardCheck} label="Plans under review" value={data.plansAwaitingReview} onClick={() => navigate("/plans?status=SUBMITTED")} />
          <KpiCard icon={FileClock} label="Reports under review" value={data.reportsAwaitingReview} onClick={() => navigate("/reports?status=SUBMITTED")} />
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <WeekAgenda upcoming={upcoming} className="lg:col-span-2" />
          <Panel title="My clinical rating" description={`From ${data.myRating?.ratedCases ?? 0} rated case${data.myRating?.ratedCases === 1 ? "" : "s"}`}>
            <div className="flex flex-col items-center gap-4">
              <ScoreRing score={data.myRating?.average} label="Overall rating" />
              <div className="w-full">
                <BarList rows={criteria} max={5} format={(v) => v.toFixed(1)} barClass="bg-success" />
              </div>
            </div>
          </Panel>
          {weekly}
          <CaseMix counts={data.casesByStatus} onSelect={goCases} />
        </div>
      </div>
    );
  }

  if (isSupervisor) {
    const team = (data.team || []).map((t) => ({ id: t.id, label: t.name, value: t.openCases }));
    return (
      <div>
        <Hero
          name={name}
          role={role}
          chips={[
            { label: "plans to review", value: data.pendingPlanReviews, onClick: () => navigate("/plans?status=SUBMITTED"), alert: data.pendingPlanReviews > 0 },
            { label: "reports to evaluate", value: data.pendingReportReviews, onClick: () => navigate("/reports?status=SUBMITTED"), alert: data.pendingReportReviews > 0 },
            { label: "reports due", value: data.reportsDue, onClick: goDue },
          ]}
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <ReviewQueue className="lg:col-span-2" />
          <CaseMix counts={data.casesByStatus} onSelect={goCases} />
          {weekly}
          <Panel title="My team" description="Open cases per therapist you supervise">
            <BarList rows={team} empty="No therapists on your cases yet." />
          </Panel>
          <WeekAgenda upcoming={upcoming} showTherapist className="lg:col-span-3" />
        </div>
      </div>
    );
  }

  // Admin, coordinator and custom roles: the institute overview, limited to modules the role can open.
  const intake = (data.intake || []).map((m) => ({ label: new Date(m.month).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }), value: m.count }));
  return (
    <div>
      <Hero
        name={name}
        role={role}
        chips={[
          view(MODULES.CASES) && { label: "awaiting allocation", value: data.unallocatedCases, onClick: () => goCases("REGISTERED"), alert: data.unallocatedCases > 0 },
          view(MODULES.THERAPY_PLANS) && view(MODULES.PROGRESS_REPORTS) && { label: "awaiting review", value: (data.pendingPlanReviews || 0) + (data.pendingReportReviews || 0), onClick: () => navigate("/plans?status=SUBMITTED") },
          view(MODULES.CASES) && { label: "reports due", value: data.reportsDue, onClick: goDue },
        ].filter(Boolean)}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {view(MODULES.PATIENTS) && <KpiCard icon={UserRound} tone="success" label="Patients" value={data.totalPatients} onClick={() => navigate("/patients")} />}
        {view(MODULES.CASES) && <KpiCard icon={FolderHeart} tone="success" label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />}
        {view(MODULES.USERS) && <KpiCard icon={Users} label="Therapists" value={data.staff?.therapists} onClick={() => navigate("/users?roleCode=THERAPIST")} />}
        {view(MODULES.USERS) && <KpiCard icon={Users} label="Supervisors" value={data.staff?.supervisors} onClick={() => navigate("/users?roleCode=SUPERVISOR")} />}
        {isCustomRole && view(MODULES.THERAPY_PLANS) && <KpiCard icon={PencilLine} label="Plans to review" value={data.pendingPlanReviews} onClick={() => navigate("/plans?status=SUBMITTED")} />}
        {isCustomRole && view(MODULES.PROGRESS_REPORTS) && <KpiCard icon={FileClock} label="Reports to evaluate" value={data.pendingReportReviews} onClick={() => navigate("/reports?status=SUBMITTED")} />}
        {isCustomRole && view(MODULES.CASES) && <KpiCard icon={UserPlus} tone="accent" label="Awaiting allocation" value={data.unallocatedCases} onClick={() => goCases("REGISTERED")} />}
        {isCustomRole && view(MODULES.CASES) && <KpiCard icon={Hourglass} tone="warning" label="Reports due" value={data.reportsDue} onClick={goDue} />}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {view(MODULES.CASES) && <CaseMix counts={data.casesByStatus} onSelect={goCases} />}
        {view(MODULES.SESSIONS) && weekly}
        {view(MODULES.CASES) && (
          <Panel title="New cases" description="Registered per month">
            <Columns items={intake} label="New cases per month" />
          </Panel>
        )}
        {showWorkload && workload.data ? (
          <>
            <Panel title="Therapist caseload" description="Open cases (allocated + active)">
              <BarList rows={workloadRows(workload.data.therapists)} empty="No therapists yet. Add staff from the Staff page." />
            </Panel>
            <Panel title="Supervisor caseload" description="Open cases (allocated + active)">
              <BarList rows={workloadRows(workload.data.supervisors)} barClass="bg-violet-500" empty="No supervisors yet. Add staff from the Staff page." />
            </Panel>
          </>
        ) : null}
        {isAdmin && <ReviewQueue className="lg:col-span-2" />}
        {view(MODULES.APPOINTMENTS) && <WeekAgenda upcoming={upcoming} showTherapist className={isAdmin ? "" : "lg:col-span-3"} />}
      </div>
    </div>
  );
}
