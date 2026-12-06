import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ClipboardList, FileText, MessageSquareHeart, Mic2, Plus, Repeat, Star, TrendingUp, UserCog, History } from "lucide-react";
import { casesApi } from "@/api/cases.api";
import { feedbackApi } from "@/api/feedback.api";
import { ratingsApi } from "@/api/ratings.api";
import { appointmentsApi } from "@/api/appointments.api";
import StatusBadge from "@/components/common/StatusBadge";
import AppointmentFormDialog from "@/pages/appointments/AppointmentFormDialog";
import AssessmentFormDialog from "@/pages/cases/AssessmentFormDialog";
import { AssessmentDetails, assessmentTitle } from "@/pages/cases/AssessmentView";
import { usePermission } from "@/hooks/usePermission";
import { APPOINTMENT_STATUS_COLORS, MODULES } from "@/constants/modules";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import { RichText } from "@/components/common/Detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PlansTable from "@/pages/plans/PlansTable";
import SessionsTable from "@/pages/sessions/SessionsTable";
import ReportsTable from "@/pages/reports/ReportsTable";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import ReportFormDialog from "@/pages/reports/ReportFormDialog";
import FeedbackFormDialog from "@/pages/feedback/FeedbackFormDialog";
import RatingFormDialog from "@/pages/feedback/RatingFormDialog";
import PlanEditor from "@/pages/plans/PlanEditor";
import GoalProgressChart from "@/pages/cases/GoalProgressChart";
import { useInstituteRules } from "@/hooks/useInstituteRules";
import { formatDate, formatDateTime, formatScore, titleCase } from "@/lib/utils";

function TabToolbar({ children }) {
  return <div className="mb-4 flex flex-wrap justify-end gap-2">{children}</div>;
}

// Initial assessment and re-assessments, newest first. The case's therapist records and corrects them.
export function AssessmentTab({ caseRecord, isCaseTherapist }) {
  const { user } = usePermission();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const { data, isLoading } = useQuery({ queryKey: ["assessments", caseRecord.id], queryFn: () => casesApi.assessments(caseRecord.id) });
  const open = !["IMPROVED", "DISCONTINUED"].includes(caseRecord.status);
  return (
    <div>
      {isCaseTherapist && open && (
        <TabToolbar>
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" /> {data?.length ? "Add re-assessment" : "Record assessment"}</Button>
        </TabToolbar>
      )}
      {isLoading ? (
        <Loader />
      ) : !data?.length ? (
        <EmptyState icon={ClipboardList} title="No assessment yet" description="The therapist records the initial assessment before writing the therapy plan. Its findings are shown next to the goals while planning and reviewing." />
      ) : (
        <div className="space-y-4">
          {data.map((a) => (
            <Card key={a.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{assessmentTitle(a)}</p>
                    <p className="text-xs text-muted-foreground">{a.assessedBy?.name}{a.assessedBy?.qualification ? ` · ${a.assessedBy.qualification}` : ""}</p>
                  </div>
                  {open && a.assessedBy?.id === user?.id ? (
                    <Button size="sm" variant="outline" onClick={() => { setEditing(a); setFormOpen(true); }}>Edit</Button>
                  ) : null}
                </div>
                <AssessmentDetails assessment={a} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <AssessmentFormDialog open={formOpen} onOpenChange={setFormOpen} caseId={caseRecord.id} assessment={editing} hasAssessments={!!data?.length} />
    </div>
  );
}

const VISIT_WINDOW_DAYS = 60; // the API returns at most 62 days per request

// Booked visits for this case over the next 60 days, with booking for open cases.
export function AppointmentsTab({ caseRecord }) {
  const { can } = usePermission();
  const [bookOpen, setBookOpen] = useState(false);
  const [from] = useState(() => new Date(new Date().setHours(0, 0, 0, 0)));
  const to = new Date(from.getTime() + VISIT_WINDOW_DAYS * 864e5);
  const { data, isLoading } = useQuery({
    queryKey: ["appointments", { caseId: caseRecord.id, from: from.toISOString() }],
    queryFn: () => appointmentsApi.list({ caseId: caseRecord.id, from: from.toISOString(), to: to.toISOString() }),
  });
  const open = ["ALLOCATED", "ACTIVE"].includes(caseRecord.status);
  return (
    <div>
      <TabToolbar>
        <Button variant="outline" asChild>
          <Link to="/appointments"><CalendarDays className="h-4 w-4" /> Calendar</Link>
        </Button>
        {open && can(MODULES.APPOINTMENTS, "create") && (
          <Button onClick={() => setBookOpen(true)}><Plus className="h-4 w-4" /> Book visit</Button>
        )}
      </TabToolbar>
      {isLoading ? (
        <Loader />
      ) : !data?.length ? (
        <EmptyState icon={CalendarDays} title="No visits in the next 60 days" description={open ? "Book the next visit for this case." : "This case is closed."} />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Therapist</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap font-medium tabular-nums">
                    {formatDateTime(a.scheduledAt)}
                    {a.seriesId ? <Repeat className="ml-1.5 inline h-3.5 w-3.5 text-muted-foreground" aria-label="Weekly series" /> : null}
                  </TableCell>
                  <TableCell>{a.durationMinutes} min</TableCell>
                  <TableCell>{a.therapist?.name || "—"}</TableCell>
                  <TableCell>
                    <StatusBadge value={a.status} colorMap={APPOINTMENT_STATUS_COLORS} />
                    {a.cancelReason ? <span className="ml-2 text-xs text-muted-foreground">{a.cancelReason}</span> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <AppointmentFormDialog open={bookOpen} onOpenChange={setBookOpen} caseId={caseRecord.id} caseLabel={`${caseRecord.caseNumber} · ${caseRecord.patient?.name}`} />
    </div>
  );
}

export function PlansTab({ caseRecord, isCaseTherapist }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const open = ["ALLOCATED", "ACTIVE"].includes(caseRecord.status);
  return (
    <div>
      {isCaseTherapist && open && (
        <TabToolbar>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New plan</Button>
        </TabToolbar>
      )}
      <PlansTable params={{ caseId: caseRecord.id, page }} showCase={false} onPageChange={setPage} />
      <PlanEditor open={createOpen} onOpenChange={setCreateOpen} initialCaseId={caseRecord.id} />
    </div>
  );
}

export function ProgressTab({ caseRecord }) {
  const { data: goals, isLoading } = useQuery({ queryKey: ["case-progress", caseRecord.id], queryFn: () => casesApi.progress(caseRecord.id) });
  if (isLoading) return <Loader />;
  if (!goals?.length) return <EmptyState icon={TrendingUp} title="No approved plan yet" description="Goal progress appears once a therapy plan is approved and sessions record goal data" />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {goals.map((g, i) => (
        <Card key={g.id}>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm">
                <span className="mr-1 font-mono text-xs text-muted-foreground">G{i + 1}</span> {g.description}
              </p>
              {!g.isCurrentPlan && <Badge variant="outline">Plan v{g.planVersion}</Badge>}
            </div>
            {g.measurementMethod ? <p className="text-xs text-muted-foreground">{g.measurementMethod}</p> : null}
            <GoalProgressChart goal={g} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function SessionsTab({ caseRecord, isCaseTherapist }) {
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const { reportSessionThreshold } = useInstituteRules();
  return (
    <div>
      {isCaseTherapist && caseRecord.status === "ACTIVE" && (
        <TabToolbar>
          <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" /> Log session</Button>
        </TabToolbar>
      )}
      <SessionsTable params={{ caseId: caseRecord.id, page, sortBy: "sessionNumber", sortDir: "desc" }} showCase={false} onPageChange={setPage} />
      <SessionFormDialog open={formOpen} onOpenChange={setFormOpen} caseId={caseRecord.id} caseLabel={`${caseRecord.caseNumber} · ${caseRecord.patient?.name}`} />
    </div>
  );
}

export function ReportsTab({ caseRecord, isCaseTherapist }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const { reportSessionThreshold } = useInstituteRules();
  return (
    <div>
      {isCaseTherapist && caseRecord.status === "ACTIVE" && (
        <TabToolbar>
          <Button disabled={!caseRecord.reportDue} title={caseRecord.reportDue ? undefined : `Available after ${reportSessionThreshold} completed sessions`} onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" /> New progress report
          </Button>
        </TabToolbar>
      )}
      <ReportsTable params={{ caseId: caseRecord.id, page }} showCase={false} onPageChange={setPage} />
      <ReportFormDialog open={formOpen} onOpenChange={setFormOpen} caseId={caseRecord.id} caseLabel={`${caseRecord.caseNumber} · ${caseRecord.patient?.name}`} onSaved={(r) => navigate(`/reports/${r.id}`)} />
    </div>
  );
}

export function FeedbackTab({ caseRecord, canReview }) {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const label = `${caseRecord.caseNumber} · ${caseRecord.patient?.name}`;

  const { data: feedback, isLoading } = useQuery({ queryKey: ["feedback", { caseId: caseRecord.id }], queryFn: () => feedbackApi.list({ caseId: caseRecord.id, pageSize: 50 }) });
  const { data: ratings } = useQuery({ queryKey: ["ratings", { caseId: caseRecord.id }], queryFn: () => ratingsApi.list({ caseId: caseRecord.id, pageSize: 5 }) });
  const rating = ratings?.data?.find((r) => r.therapistId === caseRecord.therapistId);

  return (
    <div className="space-y-4">
      {canReview && (
        <TabToolbar>
          <Button variant="outline" onClick={() => setRatingOpen(true)}><Star className="h-4 w-4" /> {rating ? "Update rating" : "Rate therapist"}</Button>
          <Button onClick={() => setFeedbackOpen(true)}><Plus className="h-4 w-4" /> Give feedback</Button>
        </TabToolbar>
      )}

      {rating ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Clinical rating · {rating.therapist?.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Planning {rating.planningScore} · Sessions {rating.sessionHandlingScore} · Documentation {rating.documentationScore} · Rapport {rating.patientRapportScore} · Professionalism {rating.professionalismScore}
              </p>
              {rating.remarks ? <p className="mt-1 text-sm">{rating.remarks}</p> : null}
            </div>
            <p className="text-right">
              <span className="text-[28px] font-semibold leading-none tabular-nums">{formatScore(rating.overallScore)}</span>
              <span className="ml-1 text-sm text-muted-foreground">/ 5</span>
            </p>
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <Loader />
      ) : !feedback?.data?.length ? (
        <EmptyState icon={MessageSquareHeart} title="No feedback yet" description="Supervisor remarks on plans, reports and sessions appear here" className="py-10" />
      ) : (
        feedback.data.map((f) => (
          <Card key={f.id}>
            <CardContent className="p-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{f.supervisor?.name}</p>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{titleCase(f.entityType)}</Badge>
                  <span className="text-xs tabular-nums text-muted-foreground">{formatDateTime(f.createdAt)}</span>
                </div>
              </div>
              <RichText>{f.comment}</RichText>
            </CardContent>
          </Card>
        ))
      )}

      <FeedbackFormDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} caseId={caseRecord.id} caseLabel={label} />
      <RatingFormDialog open={ratingOpen} onOpenChange={setRatingOpen} caseId={caseRecord.id} caseLabel={label} />
    </div>
  );
}

const TIMELINE_ICON = { PLAN: ClipboardList, SESSION: Mic2, REPORT: FileText, FEEDBACK: MessageSquareHeart };

function timelineText(e) {
  switch (e.type) {
    case "PLAN":
      return { title: `Therapy plan v${e.version}`, sub: titleCase(e.status), link: `/plans/${e.id}` };
    case "SESSION":
      return { title: `Session #${e.sessionNumber}`, sub: titleCase(e.status) };
    case "REPORT":
      return { title: `Progress report #${e.reportNumber} (sessions ${e.fromSession}–${e.toSession})`, sub: titleCase(e.status), link: `/reports/${e.id}` };
    default:
      return { title: `Feedback from ${e.supervisor?.name || "supervisor"}`, sub: e.comment };
  }
}

export function TimelineTab({ caseId }) {
  const { data, isLoading } = useQuery({ queryKey: ["case", caseId, "timeline"], queryFn: () => casesApi.timeline(caseId) });
  if (isLoading) return <Loader />;
  if (!data?.length) return <EmptyState icon={History} title="Nothing here yet" description="Plans, sessions, reports and feedback appear in order as they happen" className="py-10" />;

  return (
    <ol className="relative ml-3.5 space-y-6 border-l border-border pl-7">
      {data.map((e) => {
        const Icon = TIMELINE_ICON[e.type] || ClipboardList;
        const t = timelineText(e);
        return (
          <li key={`${e.type}-${e.id}`} className="relative">
            <span className="absolute -left-[43px] flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
              <Icon className="h-3.5 w-3.5" />
            </span>
            <p className="text-sm font-medium">
              {t.link ? <Link to={t.link} className="text-primary hover:underline">{t.title}</Link> : t.title}
            </p>
            <p className="line-clamp-2 text-sm text-muted-foreground">{t.sub}</p>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">{formatDate(e.at)}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function AllocationsTab({ caseId }) {
  const { data, isLoading } = useQuery({ queryKey: ["case", caseId, "allocations"], queryFn: () => casesApi.allocations(caseId) });
  if (isLoading) return <Loader />;
  if (!data?.length) return <EmptyState icon={UserCog} title="Not allocated yet" description="Allocation history appears once a coordinator assigns the case" className="py-10" />;

  return (
    <Card className="overflow-hidden">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Therapist</TableHead>
          <TableHead>Supervisor</TableHead>
          <TableHead>Allocated by</TableHead>
          <TableHead>From</TableHead>
          <TableHead>Until</TableHead>
          <TableHead>Remarks</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((a) => (
          <TableRow key={a.id}>
            <TableCell className="font-medium">{a.therapist?.name}</TableCell>
            <TableCell>{a.supervisor?.name}</TableCell>
            <TableCell>{a.allocatedBy?.name}</TableCell>
            <TableCell className="whitespace-nowrap tabular-nums">{formatDateTime(a.allocatedAt)}</TableCell>
            <TableCell className="whitespace-nowrap tabular-nums">{a.releasedAt ? formatDateTime(a.releasedAt) : <Badge>Current</Badge>}</TableCell>
            <TableCell className="max-w-xs text-muted-foreground">{a.remarks || "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </Card>
  );
}
