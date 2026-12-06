import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, FileText, Flag, Hourglass, Mic2, MoreHorizontal, Pencil, ShieldAlert, UserCog, FolderX } from "lucide-react";
import { casesApi } from "@/api/cases.api";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { Detail, RichText } from "@/components/common/Detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import CaseFormDialog from "@/pages/cases/CaseFormDialog";
import AllocateCaseDialog from "@/pages/cases/AllocateCaseDialog";
import CloseCaseDialog from "@/pages/cases/CloseCaseDialog";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import ReportFormDialog from "@/pages/reports/ReportFormDialog";
import PlanEditor from "@/pages/plans/PlanEditor";
import { AllocationsTab, AppointmentsTab, AssessmentTab, FeedbackTab, PlansTab, ProgressTab, ReportsTab, SessionsTab, TimelineTab } from "@/pages/cases/CaseTabs";
import { CASE_STATUS_COLORS, MODULES, PRIORITY_COLORS } from "@/constants/modules";
import { useInstituteRules } from "@/hooks/useInstituteRules";
import { calcAge, cn, formatDate, formatDateTime, titleCase } from "@/lib/utils";

// Sessions since the last approved report, one segment per session up to the institute's threshold.
function ReportMeter({ done, threshold, due }) {
  const filled = Math.min(done, threshold);
  return (
    <div>
      <div className="flex gap-1" role="meter" aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={filled} aria-label="Sessions towards the next progress report">
        {Array.from({ length: threshold }, (_, i) => (
          <span key={i} className={cn("h-2 flex-1 rounded-full", i < filled ? (due ? "bg-accent" : "bg-primary") : "bg-muted")} />
        ))}
      </div>
      <p className="mt-2 text-sm tabular-nums text-muted-foreground">
        {done} of {threshold} sessions
      </p>
    </div>
  );
}

function Person({ person }) {
  if (!person?.name) return null;
  return (
    <>
      <span className="text-foreground">{person.name}</span>
      {person.qualification ? <span className="block text-xs text-muted-foreground">{person.qualification}</span> : null}
    </>
  );
}

export default function CaseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can, user, isAdmin, isCoordinator, isSupervisor } = usePermission();
  const [editOpen, setEditOpen] = useState(false);
  const [allocateOpen, setAllocateOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);

  const { data: c, isLoading, isError } = useQuery({ queryKey: ["case", id], queryFn: () => casesApi.get(id) });
  const { reportSessionThreshold: threshold } = useInstituteRules();

  if (isLoading) return <Loader />;
  if (isError || !c) return <EmptyState icon={FolderX} title="Case not found" description="It may have been deleted, or it isn't assigned to you" action={<Button variant="outline" asChild><Link to="/cases">Back to cases</Link></Button>} />;

  const closed = c.status === "IMPROVED" || c.status === "DISCONTINUED";
  const isCaseTherapist = user?.id === c.therapistId;
  const canReview = isAdmin || (isSupervisor && user?.id === c.supervisorId);
  const canAllocate = (isAdmin || isCoordinator) && !closed;
  const canEdit = can(MODULES.CASES, "edit") && !closed;
  const therapistOpen = isCaseTherapist && !closed;
  const canPlan = therapistOpen && ["ALLOCATED", "ACTIVE"].includes(c.status) && can(MODULES.THERAPY_PLANS, "create");
  const canLog = therapistOpen && c.status === "ACTIVE" && can(MODULES.SESSIONS, "create");
  const canReport = therapistOpen && c.status === "ACTIVE" && c.reportDue && can(MODULES.PROGRESS_REPORTS, "create");
  const age = calcAge(c.patient?.dateOfBirth);

  return (
    <div>
      <PageHeader
        back={{ to: "/cases", label: "Cases" }}
        title={c.patient?.name || c.caseNumber}
        meta={
          <>
            <span className="file-ref">{c.caseNumber}</span>
            <StatusBadge value={c.status} colorMap={CASE_STATUS_COLORS} />
            {c.caseType ? <span>{titleCase(c.caseType)}</span> : null}
            {age ? <span>{age}</span> : null}
            {c.reportDue ? (
              <Badge variant="accent"><Hourglass className="h-3 w-3" /> Report due</Badge>
            ) : null}
          </>
        }
        actions={
          <>
            {/* Shortcuts for the allocated therapist; the tabs below offer the same actions. */}
            {canPlan && (
              <Button variant="outline" onClick={() => setPlanOpen(true)}><ClipboardList /> New plan</Button>
            )}
            {canLog && (
              <Button variant={canReport ? "outline" : "default"} onClick={() => setSessionOpen(true)}><Mic2 /> Log session</Button>
            )}
            {canReport && (
              <Button onClick={() => setReportOpen(true)}><FileText /> Write report</Button>
            )}
            {canAllocate && (
              <Button variant={c.therapistId ? "outline" : "default"} onClick={() => setAllocateOpen(true)}>
                <UserCog /> {c.therapistId ? "Re-allocate" : "Allocate"}
              </Button>
            )}
            {canEdit && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="More case actions"><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => setEditOpen(true)}><Pencil /> Edit case</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setCloseOpen(true)} className="text-destructive focus:text-destructive [&_svg]:text-destructive"><Flag /> Close case</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
      />

      {c.patient?.precautions ? (
        <div role="note" className="mb-4 flex gap-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-medium text-warning">Precautions</p>
            <RichText>{c.patient.precautions}</RichText>
          </div>
        </div>
      ) : null}
      {!c.patient?.consentRecordedAt ? (
        <p className="mb-4 text-sm text-muted-foreground">
          No consent recorded for this patient.{" "}
          <Link to={`/patients/${c.patientId}`} className="font-medium text-primary hover:underline">Record it on the patient page</Link>
        </p>
      ) : null}

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assessment">Assessment</TabsTrigger>
          <TabsTrigger value="plans">Therapy plans</TabsTrigger>
          <TabsTrigger value="progress">Goal progress</TabsTrigger>
          <TabsTrigger value="appointments">Appointments</TabsTrigger>
          <TabsTrigger value="sessions">
            Sessions <span className="font-mono text-xs tabular-nums text-muted-foreground">{c._count?.sessions ?? 0}</span>
          </TabsTrigger>
          <TabsTrigger value="reports">Progress reports</TabsTrigger>
          <TabsTrigger value="feedback">Feedback & rating</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="allocations">Allocations</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>Clinical details</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Detail label="Chief complaint"><RichText>{c.chiefComplaint}</RichText></Detail>
                <Detail label="Provisional diagnosis"><RichText>{c.diagnosis}</RichText></Detail>
                <div className="grid gap-x-6 gap-y-4 border-t border-border pt-5 sm:grid-cols-3">
                  <Detail label="Patient">
                    <Link to={`/patients/${c.patientId}`} className="font-medium text-primary hover:underline">{c.patient?.name}</Link>
                  </Detail>
                  <Detail label="Case type">{c.caseType ? titleCase(c.caseType) : null}</Detail>
                  <Detail label="Priority"><StatusBadge value={c.priority} colorMap={PRIORITY_COLORS} /></Detail>
                </div>
                {closed ? (
                  <div className="rounded-lg border border-border bg-muted/50 p-4">
                    <p className="text-xs text-muted-foreground">Closed {formatDate(c.closedAt)}</p>
                    <div className="mt-1"><RichText>{c.closureReason || "No reason recorded"}</RichText></div>
                    {c.dischargeSummary ? (
                      <div className="mt-3 border-t border-border pt-3">
                        <p className="text-xs text-muted-foreground">Discharge summary</p>
                        <div className="mt-1"><RichText>{c.dischargeSummary}</RichText></div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[32px] font-semibold leading-none tabular-nums">{c.sessionsCompleted}</span>
                    <span className="text-sm text-muted-foreground">sessions completed</span>
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium">Towards next report</p>
                    <ReportMeter done={c.sessionsSinceLastReport} threshold={threshold} due={c.reportDue} />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {c.reportUnderReview
                        ? "Report submitted, waiting for the supervisor"
                        : c.reportDue
                          ? "A progress report is due"
                          : `${Math.max(threshold - c.sessionsSinceLastReport, 0)} more until a report is due`}
                    </p>
                  </div>
                  <Detail label="Last report approved">{c.lastReportAt ? formatDate(c.lastReportAt) : null}</Detail>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle>Care team</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <Detail label="Therapist"><Person person={c.therapist} /></Detail>
                  <Detail label="Supervisor"><Person person={c.supervisor} /></Detail>
                  <Detail label="Allocated">{c.allocatedAt ? formatDateTime(c.allocatedAt) : null}</Detail>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="assessment"><AssessmentTab caseRecord={c} isCaseTherapist={isCaseTherapist} /></TabsContent>
        <TabsContent value="plans"><PlansTab caseRecord={c} isCaseTherapist={isCaseTherapist} /></TabsContent>
        <TabsContent value="progress"><ProgressTab caseRecord={c} /></TabsContent>
        <TabsContent value="appointments"><AppointmentsTab caseRecord={c} /></TabsContent>
        <TabsContent value="sessions"><SessionsTab caseRecord={c} isCaseTherapist={isCaseTherapist} /></TabsContent>
        <TabsContent value="reports"><ReportsTab caseRecord={c} isCaseTherapist={isCaseTherapist} /></TabsContent>
        <TabsContent value="feedback"><FeedbackTab caseRecord={c} canReview={canReview && !!c.therapistId} /></TabsContent>
        <TabsContent value="timeline"><TimelineTab caseId={c.id} /></TabsContent>
        <TabsContent value="allocations"><AllocationsTab caseId={c.id} /></TabsContent>
      </Tabs>

      <CaseFormDialog open={editOpen} onOpenChange={setEditOpen} caseRecord={c} />
      <AllocateCaseDialog open={allocateOpen} onOpenChange={setAllocateOpen} caseRecord={c} />
      <CloseCaseDialog open={closeOpen} onOpenChange={setCloseOpen} caseRecord={c} />
      <PlanEditor open={planOpen} onOpenChange={setPlanOpen} initialCaseId={c.id} />
      <SessionFormDialog open={sessionOpen} onOpenChange={setSessionOpen} caseId={c.id} caseLabel={`${c.caseNumber} · ${c.patient?.name}`} />
      <ReportFormDialog open={reportOpen} onOpenChange={setReportOpen} caseId={c.id} caseLabel={`${c.caseNumber} · ${c.patient?.name}`} onSaved={(r) => navigate(`/reports/${r.id}`)} />
    </div>
  );
}
