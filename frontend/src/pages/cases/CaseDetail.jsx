import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ClipboardList, FileText, Flag, Hourglass, Mic2, Pencil, ShieldAlert, UserCog } from "lucide-react";
import { casesApi } from "@/api/cases.api";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { Detail, DetailGrid, RichText } from "@/components/common/Detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CaseFormDialog from "@/pages/cases/CaseFormDialog";
import AllocateCaseDialog from "@/pages/cases/AllocateCaseDialog";
import CloseCaseDialog from "@/pages/cases/CloseCaseDialog";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import ReportFormDialog from "@/pages/reports/ReportFormDialog";
import PlanEditor from "@/pages/plans/PlanEditor";
import { AllocationsTab, AppointmentsTab, AssessmentTab, FeedbackTab, PlansTab, ProgressTab, ReportsTab, SessionsTab, TimelineTab } from "@/pages/cases/CaseTabs";
import { CASE_STATUS_COLORS, MODULES, PRIORITY_COLORS } from "@/constants/modules";
import { useInstituteRules } from "@/hooks/useInstituteRules";
import { calcAge, formatDate, formatDateTime, titleCase } from "@/lib/utils";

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
  if (isError || !c) return <EmptyState title="Case not found" description="It may have been deleted, or it isn't assigned to you." />;

  const closed = c.status === "IMPROVED" || c.status === "DISCONTINUED";
  const isCaseTherapist = user?.id === c.therapistId;
  const canReview = isAdmin || (isSupervisor && user?.id === c.supervisorId);
  const sinceReport = Math.min(c.sessionsSinceLastReport, threshold);

  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" onClick={() => navigate("/cases")}>
        <ArrowLeft className="h-4 w-4" /> Cases
      </Button>
      <PageHeader
        title={c.caseNumber}
        description={`${c.patient?.name} · ${[calcAge(c.patient?.dateOfBirth), c.caseType ? titleCase(c.caseType) : null].filter(Boolean).join(" · ") || "No details yet"}`}
        actions={
          <>
            <StatusBadge value={c.status} colorMap={CASE_STATUS_COLORS} />
            {c.reportDue ? (
              <Badge variant="accent" className="gap-1"><Hourglass className="h-3 w-3" /> Report due</Badge>
            ) : null}
            {/* One-click shortcuts for the allocated therapist; the tabs below offer the same actions. */}
            {isCaseTherapist && !closed && (
              <>
                {["ALLOCATED", "ACTIVE"].includes(c.status) && can(MODULES.THERAPY_PLANS, "create") && (
                  <Button variant="outline" onClick={() => setPlanOpen(true)}><ClipboardList className="h-4 w-4" /> New plan</Button>
                )}
                {c.status === "ACTIVE" && can(MODULES.SESSIONS, "create") && (
                  <Button variant={c.reportDue ? "outline" : "default"} onClick={() => setSessionOpen(true)}><Mic2 className="h-4 w-4" /> Log session</Button>
                )}
                {c.status === "ACTIVE" && c.reportDue && can(MODULES.PROGRESS_REPORTS, "create") && (
                  <Button onClick={() => setReportOpen(true)}><FileText className="h-4 w-4" /> Write report</Button>
                )}
              </>
            )}
            {(isAdmin || isCoordinator) && !closed && (
              <Button variant="outline" onClick={() => setAllocateOpen(true)}>
                <UserCog className="h-4 w-4" /> {c.therapistId ? "Re-allocate" : "Allocate"}
              </Button>
            )}
            {can(MODULES.CASES, "edit") && !closed && (
              <>
                <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
                <Button variant="outline" onClick={() => setCloseOpen(true)}><Flag className="h-4 w-4" /> Close case</Button>
              </>
            )}
          </>
        }
      />

      {c.patient?.precautions ? (
        <div role="note" className="mb-4 flex gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold">Precautions</p>
            <RichText>{c.patient.precautions}</RichText>
          </div>
        </div>
      ) : null}
      {!c.patient?.consentRecordedAt ? (
        <p className="mb-4 text-sm text-muted-foreground">
          No consent recorded for this patient.{" "}
          <Link to={`/patients/${c.patientId}`} className="font-medium text-primary hover:underline">Record it on the patient page</Link>.
        </p>
      ) : null}
      <Tabs defaultValue="overview">
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assessment">Assessment</TabsTrigger>
          <TabsTrigger value="plans">Therapy plans</TabsTrigger>
          <TabsTrigger value="progress">Goal progress</TabsTrigger>
          <TabsTrigger value="appointments">Appointments</TabsTrigger>
          <TabsTrigger value="sessions">Sessions ({c._count?.sessions ?? 0})</TabsTrigger>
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
                <DetailGrid>
                  <Detail label="Patient"><Link to={`/patients/${c.patientId}`} className="font-medium text-primary hover:underline">{c.patient?.name}</Link></Detail>
                  <Detail label="Case type">{c.caseType ? titleCase(c.caseType) : null}</Detail>
                  <Detail label="Priority"><StatusBadge value={c.priority} colorMap={PRIORITY_COLORS} /></Detail>
                  <Detail label="Therapist">{c.therapist?.name ? `${c.therapist.name}${c.therapist.qualification ? ` · ${c.therapist.qualification}` : ""}` : null}</Detail>
                  <Detail label="Supervisor">{c.supervisor?.name ? `${c.supervisor.name}${c.supervisor.qualification ? ` · ${c.supervisor.qualification}` : ""}` : null}</Detail>
                  <Detail label="Allocated">{c.allocatedAt ? formatDateTime(c.allocatedAt) : null}</Detail>
                </DetailGrid>
                {closed ? (
                  <div className="rounded-lg border border-border bg-secondary/40 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Closed {formatDate(c.closedAt)}</p>
                    <div className="mt-1"><RichText>{c.closureReason || "No reason recorded."}</RichText></div>
                    {c.dischargeSummary ? (
                      <div className="mt-3 border-t border-border pt-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Discharge summary</p>
                        <div className="mt-1"><RichText>{c.dischargeSummary}</RichText></div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card className="h-fit">
              <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sessions completed</p>
                  <p className="mt-1 text-3xl font-extrabold">{c.sessionsCompleted}</p>
                </div>
                <div>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium">Towards next report</span>
                    <span className="text-muted-foreground">{c.sessionsSinceLastReport} / {threshold}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                    <div className={`h-full rounded-full transition-all ${c.reportDue ? "bg-accent" : "bg-primary"}`} style={{ width: `${(sinceReport / threshold) * 100}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {c.reportUnderReview ? "Report submitted — waiting for the supervisor." : c.reportDue ? "A progress report is due." : `${Math.max(threshold - c.sessionsSinceLastReport, 0)} more session(s) until a report is due.`}
                  </p>
                </div>
                <Detail label="Last report approved">{c.lastReportAt ? formatDate(c.lastReportAt) : null}</Detail>
              </CardContent>
            </Card>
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