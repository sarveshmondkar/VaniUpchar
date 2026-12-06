import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, ArrowRight } from "lucide-react";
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

// Same tones as the status dots elsewhere, so a colour means one thing across the app.
const STATUS_STYLE = {
  REGISTERED: { stroke: "stroke-muted-foreground/40", dot: "bg-muted-foreground/40" },
  ALLOCATED: { stroke: "stroke-info", dot: "bg-info" },
  ACTIVE: { stroke: "stroke-primary", dot: "bg-primary" },
  IMPROVED: { stroke: "stroke-success", dot: "bg-success" },
  DISCONTINUED: { stroke: "stroke-destructive", dot: "bg-destructive" },
};

const sameDay = (a, b) => a.toDateString() === b.toDateString();
const timeOf = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

// Page header: today's date and who is looking, then the few counts this role should act on first.
function Today({ name, role, items }) {
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <section className="mb-6">
      <h1 className="text-xl font-semibold sm:text-2xl">{today}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {name}
        {role ? ` · ${role}` : ""}
      </p>
      {items.length ? (
        <div className="mt-5 grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-card sm:grid-flow-col sm:auto-cols-fr sm:divide-x sm:divide-y-0">
          {items.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              className="flex items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
            >
              <span className="text-2xl font-semibold leading-none tabular-nums">{c.value ?? 0}</span>
              <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
                {c.alert ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="Needs attention" /> : null}
                <span className="truncate">{c.label}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      ) : null}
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
        <button type="button" onClick={() => navigate("/appointments")} className="flex items-center gap-1 rounded text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Calendar <ArrowRight className="h-4 w-4" />
        </button>
      }
    >
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d, i) => {
          const n = upcoming.filter((a) => sameDay(new Date(a.scheduledAt), d)).length;
          return (
            <div key={d.toISOString()} className={cn("rounded-lg border px-1 py-2 text-center", i === 0 ? "border-primary/50 bg-primary/5" : "border-border")}>
              <p className={cn("text-[11px]", i === 0 ? "font-medium text-primary" : "text-muted-foreground")}>{i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" })}</p>
              <p className="mt-0.5 text-base font-semibold leading-tight tabular-nums">{d.getDate()}</p>
              <div className="mt-1 flex h-2 items-center justify-center gap-0.5" aria-label={`${n} visit${n === 1 ? "" : "s"}`}>
                {Array.from({ length: Math.min(n, 4) }, (_, j) => (
                  <span key={j} className="h-1.5 w-1.5 rounded-full bg-primary" />
                ))}
                {n > 4 ? <span className="text-[11px] leading-none text-primary">+</span> : null}
              </div>
            </div>
          );
        })}
      </div>
      {next.length ? (
        <ul className="mt-4 divide-y divide-border">
          {next.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => navigate(`/cases/${a.case.id}`)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none">
                <div className="w-20 shrink-0 text-xs tabular-nums">
                  <p className="font-medium">{sameDay(new Date(a.scheduledAt), new Date()) ? "Today" : new Date(a.scheduledAt).toLocaleDateString("en-IN", { weekday: "short", day: "numeric" })}</p>
                  <p className="text-muted-foreground">{timeOf(a.scheduledAt)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.case.patient.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-mono">{a.case.caseNumber}</span> · {a.durationMinutes} min{showTherapist ? ` · ${a.therapist.name}` : ""}
                    {a.arrivedAt ? <span className="ml-1 font-medium text-success">· Arrived</span> : null}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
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
          {data.items.length ? `${data.items.length} waiting, oldest first` : "Nothing waiting for review"}
          {overdue ? <span className="font-medium text-destructive">{` · ${overdue} waiting ${data.slaDays}+ days`}</span> : ""}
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
                  <span className="file-ref mr-2">{i.caseNumber}</span>{i.patientName}
                </TableCell>
                <TableCell className="hidden sm:table-cell">{i.therapistName || "—"}</TableCell>
                <TableCell className={cn("whitespace-nowrap text-right tabular-nums", i.overdue && "font-medium text-destructive")}>
                  {i.overdue ? <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-label="Overdue" /> : null}
                  {i.waitingDays === 0 ? "Today" : `${i.waitingDays} day${i.waitingDays === 1 ? "" : "s"}`}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="rounded-lg bg-muted/60 p-4 text-sm text-muted-foreground">Plans and reports submitted for review will queue here, oldest first.</p>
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
  if (isError || !data) return <EmptyState title="Couldn't load the dashboard" description="Please refresh the page" />;

  const goCases = (status) => navigate(status ? `/cases?status=${status}` : "/cases");
  const goDue = () => navigate("/cases?reportDue=true");
  const name = user?.name || "";
  const role = user?.role?.name || "";
  const upcoming = data.upcoming || [];
  const weekly = data.activity?.length ? (
    <Panel title="Sessions, last 8 weeks" description="Completed, missed and cancelled per week" className="lg:col-span-2">
      <WeeklySessions weeks={data.activity} />
    </Panel>
  ) : null;

  if (isTherapist) {
    const criteria = RATING_CRITERIA.map((c) => ({ id: c.key, label: c.label, value: data.myRating?.criteria?.[c.key] ?? null }));
    return (
      <div>
        <Today
          name={name}
          role={role}
          items={[
            { label: "Visits today", value: visitsToday(upcoming), onClick: () => navigate("/appointments") },
            { label: "Reports due", value: data.reportsDue, onClick: goDue, alert: data.reportsDue > 0 },
            { label: "Plans to finish", value: data.plansNeedingAttention, onClick: () => navigate("/plans") },
          ]}
        />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />
          <KpiCard label="Reports returned" value={data.reportsReturned} sub="Need your corrections" onClick={() => navigate("/reports?status=RETURNED")} />
          <KpiCard label="Plans under review" value={data.plansAwaitingReview} onClick={() => navigate("/plans?status=SUBMITTED")} />
          <KpiCard label="Reports under review" value={data.reportsAwaitingReview} onClick={() => navigate("/reports?status=SUBMITTED")} />
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <WeekAgenda upcoming={upcoming} className="lg:col-span-2" />
          <Panel title="My clinical rating" description={`From ${data.myRating?.ratedCases ?? 0} rated case${data.myRating?.ratedCases === 1 ? "" : "s"}`}>
            <div className="flex flex-col items-center gap-4">
              <ScoreRing score={data.myRating?.average} label="Overall rating" />
              <div className="w-full">
                <BarList rows={criteria} max={5} format={(v) => v.toFixed(1)} />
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
        <Today
          name={name}
          role={role}
          items={[
            { label: "Plans to review", value: data.pendingPlanReviews, onClick: () => navigate("/plans?status=SUBMITTED"), alert: data.pendingPlanReviews > 0 },
            { label: "Reports to evaluate", value: data.pendingReportReviews, onClick: () => navigate("/reports?status=SUBMITTED"), alert: data.pendingReportReviews > 0 },
            { label: "Reports due", value: data.reportsDue, onClick: goDue },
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
      <Today
        name={name}
        role={role}
        items={[
          view(MODULES.CASES) && { label: "Awaiting allocation", value: data.unallocatedCases, onClick: () => goCases("REGISTERED"), alert: data.unallocatedCases > 0 },
          view(MODULES.THERAPY_PLANS) && view(MODULES.PROGRESS_REPORTS) && { label: "Awaiting review", value: (data.pendingPlanReviews || 0) + (data.pendingReportReviews || 0), onClick: () => navigate("/plans?status=SUBMITTED") },
          view(MODULES.CASES) && { label: "Reports due", value: data.reportsDue, onClick: goDue },
        ].filter(Boolean)}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {view(MODULES.PATIENTS) && <KpiCard label="Patients" value={data.totalPatients} onClick={() => navigate("/patients")} />}
        {view(MODULES.CASES) && <KpiCard label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />}
        {view(MODULES.USERS) && <KpiCard label="Therapists" value={data.staff?.therapists} onClick={() => navigate("/users?roleCode=THERAPIST")} />}
        {view(MODULES.USERS) && <KpiCard label="Supervisors" value={data.staff?.supervisors} onClick={() => navigate("/users?roleCode=SUPERVISOR")} />}
        {isCustomRole && view(MODULES.THERAPY_PLANS) && <KpiCard label="Plans to review" value={data.pendingPlanReviews} onClick={() => navigate("/plans?status=SUBMITTED")} />}
        {isCustomRole && view(MODULES.PROGRESS_REPORTS) && <KpiCard label="Reports to evaluate" value={data.pendingReportReviews} onClick={() => navigate("/reports?status=SUBMITTED")} />}
        {isCustomRole && view(MODULES.CASES) && <KpiCard label="Awaiting allocation" value={data.unallocatedCases} onClick={() => goCases("REGISTERED")} />}
        {isCustomRole && view(MODULES.CASES) && <KpiCard label="Reports due" value={data.reportsDue} onClick={goDue} />}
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
              <BarList rows={workloadRows(workload.data.supervisors)} barClass="bg-primary/60" empty="No supervisors yet. Add staff from the Staff page." />
            </Panel>
          </>
        ) : null}
        {isAdmin && <ReviewQueue className="lg:col-span-2" />}
        {view(MODULES.APPOINTMENTS) && <WeekAgenda upcoming={upcoming} showTherapist className={isAdmin ? "" : "lg:col-span-3"} />}
      </div>
    </div>
  );
}
