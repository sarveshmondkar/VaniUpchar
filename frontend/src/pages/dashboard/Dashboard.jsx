import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FolderHeart, ClipboardCheck, FileClock, Hourglass, UserPlus, Users, UserRound, Star, Undo2, PencilLine, AlertTriangle } from "lucide-react";
import { dashboardApi } from "@/api/dashboard.api";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import KpiCard from "@/components/common/KpiCard";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CASE_STATUSES, MODULES } from "@/constants/modules";
import { cn, formatScore, titleCase } from "@/lib/utils";
import { useInstituteRules } from "@/hooks/useInstituteRules";

const STATUS_BAR = {
  REGISTERED: "bg-slate-400",
  ALLOCATED: "bg-violet-500",
  ACTIVE: "bg-teal-600",
  IMPROVED: "bg-emerald-500",
  DISCONTINUED: "bg-rose-500",
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function StatusBreakdown({ counts, onSelect }) {
  const total = CASE_STATUSES.reduce((sum, s) => sum + (counts?.[s] || 0), 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cases by status</CardTitle>
        <CardDescription>{total} case{total === 1 ? "" : "s"} in your view</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {CASE_STATUSES.map((status) => {
          const n = counts?.[status] || 0;
          return (
            <button key={status} type="button" onClick={() => onSelect(status)} className="block w-full text-left">
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium">{titleCase(status)}</span>
                <span className="text-muted-foreground">{n}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div className={cn("h-full rounded-full transition-all", STATUS_BAR[status])} style={{ width: total ? `${(n / total) * 100}%` : 0 }} />
              </div>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}

function WorkloadTable({ title, rows }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>Open cases (allocated + active)</CardDescription>
      </CardHeader>
      <CardContent>
        {!rows?.length ? (
          <EmptyState title="No staff yet" description="Add staff from the Staff page." className="py-8" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Open cases</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <p className="font-medium">{r.name}</p>
                    {r.qualification ? <p className="text-xs text-muted-foreground">{r.qualification}</p> : null}
                  </TableCell>
                  <TableCell className="text-right font-semibold">{r.openCases}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

// Plans and reports awaiting review, oldest first, with overdue ones flagged.
function ReviewQueue() {
  const navigate = useNavigate();
  const { data } = useQuery({ queryKey: ["dashboard", "review-queue"], queryFn: dashboardApi.reviewQueue });
  if (!data) return null;
  const overdue = data.items.filter((i) => i.overdue).length;
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Review queue</CardTitle>
        <CardDescription>
          {data.items.length ? `${data.items.length} waiting, oldest first.` : "Nothing waiting for review."}
          {overdue ? ` ${overdue} waiting ${data.slaDays}+ days.` : ""}
        </CardDescription>
      </CardHeader>
      {data.items.length ? (
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Case</TableHead>
                <TableHead>Therapist</TableHead>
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
                  <TableCell>{i.therapistName || "—"}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", i.overdue && "font-semibold text-destructive")}>
                    {i.overdue ? <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-label="Overdue" /> : null}
                    {i.waitingDays === 0 ? "Today" : `${i.waitingDays} day${i.waitingDays === 1 ? "" : "s"}`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      ) : null}
    </Card>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, can, isAdmin, isCoordinator, isSupervisor, isTherapist } = usePermission();
  // Custom roles (anything but the four standard ones) get the institute overview, limited to modules they can open.
  const isCustomRole = !(isAdmin || isCoordinator || isSupervisor || isTherapist);
  const showOverview = isAdmin || isCoordinator || isCustomRole;
  const showWorkload = isAdmin || isCoordinator;
  const view = (module) => can(module, "view");

  const { data, isLoading, isError } = useQuery({ queryKey: ["dashboard"], queryFn: dashboardApi.get });
  const workload = useQuery({ queryKey: ["dashboard", "workload"], queryFn: dashboardApi.workload, enabled: showWorkload });
  const { reportSessionThreshold } = useInstituteRules();

  if (isLoading) return <Loader />;
  if (isError || !data) return <EmptyState title="Couldn't load the dashboard" description="Please refresh the page." />;

  const goCases = (status) => navigate(status ? `/cases?status=${status}` : "/cases");
  const goDue = () => navigate("/cases?reportDue=true");
  const firstName = (user?.name || "").split(" ")[0];

  return (
    <div>
      <PageHeader title={`${greeting()}, ${firstName}`} description="Here's what needs your attention today." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {showOverview && (
          <>
            {view(MODULES.CASES) && <KpiCard icon={UserPlus} tone="accent" label="Awaiting allocation" value={data.unallocatedCases} sub="Registered, no therapist yet" onClick={() => goCases("REGISTERED")} />}
            {view(MODULES.THERAPY_PLANS) && <KpiCard icon={ClipboardCheck} label="Plans to review" value={data.pendingPlanReviews} onClick={() => navigate("/plans?status=SUBMITTED")} />}
            {view(MODULES.PROGRESS_REPORTS) && <KpiCard icon={FileClock} label="Reports to evaluate" value={data.pendingReportReviews} onClick={() => navigate("/reports?status=SUBMITTED")} />}
            {view(MODULES.CASES) && <KpiCard icon={Hourglass} tone="warning" label="Reports due" value={data.reportsDue} sub={`${reportSessionThreshold}+ sessions since last report`} onClick={goDue} />}
            {view(MODULES.PATIENTS) && <KpiCard icon={UserRound} tone="success" label="Patients" value={data.totalPatients} onClick={() => navigate("/patients")} />}
            {view(MODULES.USERS) && <KpiCard icon={Users} label="Therapists" value={data.staff?.therapists} onClick={() => navigate("/users?roleCode=THERAPIST")} />}
            {view(MODULES.USERS) && <KpiCard icon={Users} label="Supervisors" value={data.staff?.supervisors} onClick={() => navigate("/users?roleCode=SUPERVISOR")} />}
            {view(MODULES.CASES) && <KpiCard icon={FolderHeart} tone="success" label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />}
          </>
        )}

        {isSupervisor && (
          <>
            <KpiCard icon={ClipboardCheck} tone="accent" label="Plans to review" value={data.pendingPlanReviews} onClick={() => navigate("/plans?status=SUBMITTED")} />
            <KpiCard icon={FileClock} tone="accent" label="Reports to evaluate" value={data.pendingReportReviews} onClick={() => navigate("/reports?status=SUBMITTED")} />
            <KpiCard icon={Hourglass} tone="warning" label="Reports due" value={data.reportsDue} sub={`Cases with ${reportSessionThreshold}+ sessions`} onClick={goDue} />
            <KpiCard icon={FolderHeart} tone="success" label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />
          </>
        )}

        {isTherapist && (
          <>
            <KpiCard icon={FolderHeart} tone="success" label="Active cases" value={data.casesByStatus?.ACTIVE} onClick={() => goCases("ACTIVE")} />
            <KpiCard icon={Hourglass} tone="warning" label="Progress reports due" value={data.reportsDue} sub={`${reportSessionThreshold}+ sessions since last report`} onClick={goDue} />
            <KpiCard icon={PencilLine} tone="accent" label="Plans needing attention" value={data.plansNeedingAttention} sub="Drafts & returned plans" onClick={() => navigate("/plans")} />
            <KpiCard icon={Undo2} tone="accent" label="Reports returned" value={data.reportsReturned} onClick={() => navigate("/reports?status=RETURNED")} />
            <KpiCard icon={ClipboardCheck} label="Plans under review" value={data.plansAwaitingReview} onClick={() => navigate("/plans?status=SUBMITTED")} />
            <KpiCard icon={FileClock} label="Reports under review" value={data.reportsAwaitingReview} onClick={() => navigate("/reports?status=SUBMITTED")} />
            <KpiCard
              icon={Star}
              tone="success"
              label="My clinical rating"
              value={formatScore(data.myRating?.average)}
              sub={`${data.myRating?.ratedCases ?? 0} rated case${data.myRating?.ratedCases === 1 ? "" : "s"}`}
              onClick={() => navigate("/feedback")}
            />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {(isSupervisor || isAdmin) && <ReviewQueue />}
        <StatusBreakdown counts={data.casesByStatus} onSelect={goCases} />
        {showWorkload && workload.data ? (
          <>
            <WorkloadTable title="Therapist workload" rows={workload.data.therapists} />
            <WorkloadTable title="Supervisor workload" rows={workload.data.supervisors} />
          </>
        ) : null}
      </div>
    </div>
  );
}