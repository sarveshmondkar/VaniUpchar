import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Gavel, Pencil, Send } from "lucide-react";
import { reportsApi } from "@/api/reports.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import ReviewDialog from "@/components/common/ReviewDialog";
import { Detail, DetailGrid, RichText } from "@/components/common/Detail";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import ReportFormDialog from "@/pages/reports/ReportFormDialog";
import { REPORT_STATUS_COLORS, SESSION_STATUS_COLORS } from "@/constants/modules";
import { formatDate, formatDateTime, titleCase } from "@/lib/utils";

// The browser's "Save as PDF" produces the PDF. Print in light colours even when the app is in dark mode.
function printReport() {
  const root = document.documentElement;
  const dark = root.classList.contains("dark");
  root.classList.remove("dark");
  window.print();
  if (dark) root.classList.add("dark");
}

const pctText = (v) => (v === null || v === undefined ? "—" : `${v}%`);

export default function ReportDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin, isSupervisor } = usePermission();
  const [editOpen, setEditOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const { data: report, isLoading, isError } = useQuery({ queryKey: ["report", id], queryFn: () => reportsApi.get(id) });

  const refresh = () => ["reports", "report", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));

  const submitMutation = useMutation({
    mutationFn: () => reportsApi.submit(id),
    onSuccess: () => {
      toast.success("Report submitted for evaluation");
      refresh();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload) => reportsApi.review(id, payload),
    onSuccess: (updated) => {
      toast.success(updated.status === "APPROVED" ? "Report approved — next report cycle started" : "Report returned to the therapist");
      setReviewOpen(false);
      refresh();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  if (isLoading) return <Loader />;
  if (isError || !report) return <EmptyState title="Report not found" description="You may not have access to it" />;

  const isCaseTherapist = user?.id === report.case?.therapistId;
  const canReview = isAdmin || (isSupervisor && user?.id === report.case?.supervisorId);
  const editable = report.status === "DRAFT" || report.status === "RETURNED";

  return (
    <div>
      <PageHeader
        back={{ onClick: () => navigate(-1), label: "Back" }}
        title={`Progress report #${report.reportNumber}`}
        meta={
          <>
            <Link to={`/cases/${report.caseId}`} className="file-ref">{report.case?.caseNumber}</Link>
            <span>{report.case?.patient?.name}</span>
            <span className="tabular-nums">Sessions {report.fromSession}–{report.toSession}</span>
            <StatusBadge value={report.status} colorMap={REPORT_STATUS_COLORS} />
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Button variant="outline" onClick={printReport}><Download className="h-4 w-4" /> Download PDF</Button>
            {isCaseTherapist && editable && (
              <>
                <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
                <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}><Send className="h-4 w-4" /> Submit for evaluation</Button>
              </>
            )}
            {canReview && report.status === "SUBMITTED" && (
              <Button variant="accent" onClick={() => setReviewOpen(true)}><Gavel className="h-4 w-4" /> Evaluate</Button>
            )}
          </div>
        }
      />

      {report.supervisorRemarks ? (
        <Card className="mb-4 border-warning/30 bg-warning/5 shadow-none">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-warning">Supervisor remarks · {report.reviewedBy?.name}</p>
            <div className="mt-1"><RichText>{report.supervisorRemarks}</RichText></div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Report</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <Detail label="Progress summary"><RichText>{report.summary}</RichText></Detail>
            <Detail label="Progress against goals"><RichText>{report.goalsProgress}</RichText></Detail>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent>
            <DetailGrid className="sm:grid-cols-1 lg:grid-cols-1">
              <Detail label="Case"><Link to={`/cases/${report.caseId}`} className="file-ref">{report.case?.caseNumber}</Link></Detail>
              <Detail label="Status">{titleCase(report.status)}</Detail>
              <Detail label="Patient">{report.case?.patient ? `${report.case.patient.name} (${report.case.patient.patientCode})` : null}</Detail>
              <Detail label="Attendance">
                {report.attendance ? `${report.attendance.COMPLETED} completed · ${report.attendance.MISSED} missed · ${report.attendance.CANCELLED} cancelled` : null}
              </Detail>
              <Detail label="Recommendation">{report.recommendation ? titleCase(report.recommendation) : null}</Detail>
              <Detail label="Written by">{report.createdBy?.name}</Detail>
              <Detail label="Submitted">{formatDateTime(report.submittedAt)}</Detail>
              <Detail label="Evaluated">{report.reviewedAt ? `${formatDateTime(report.reviewedAt)} by ${report.reviewedBy?.name}` : null}</Detail>
            </DetailGrid>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4 break-inside-avoid">
        <CardHeader>
          <CardTitle>Goal outcomes</CardTitle>
          <p className="text-xs text-muted-foreground">
            {!["SUBMITTED", "APPROVED"].includes(report.status)
              ? "Live from session goal data; frozen when the report is submitted."
              : report.snapshot
                ? `As submitted on ${formatDateTime(report.snapshot.capturedAt)}.`
                : "Submitted before goal snapshots existed, so this is current session data."}{" "}
            Accuracy = correct ÷ trials; the average is pooled across measured sessions.
          </p>
        </CardHeader>
        <CardContent>
          {report.goalOutcomes?.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Goal</TableHead>
                  <TableHead className="text-right">Baseline</TableHead>
                  <TableHead className="text-right">Target</TableHead>
                  <TableHead className="text-right">First</TableHead>
                  <TableHead className="text-right">Latest</TableHead>
                  <TableHead className="text-right">Average</TableHead>
                  <TableHead className="text-right">Sessions</TableHead>
                  <TableHead>Target met</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.goalOutcomes.map((g, i) => (
                  <TableRow key={g.goalId}>
                    <TableCell className="min-w-[16rem]">
                      <span className="mr-1 font-mono text-xs text-muted-foreground">G{i + 1}</span> {g.description}
                      {g.measurementMethod ? <p className="text-xs text-muted-foreground">{g.measurementMethod}</p> : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{pctText(g.baselinePercent)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pctText(g.targetPercent)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pctText(g.firstAccuracy)}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{pctText(g.latestAccuracy)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pctText(g.averageAccuracy)}</TableCell>
                    <TableCell className="text-right tabular-nums">{g.sessionsMeasured}</TableCell>
                    <TableCell className="whitespace-nowrap">{g.targetMet === null ? "—" : g.targetMet ? <span className="text-success">Met</span> : "Not yet"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">No approved plan goals for this case.</p>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle>Sessions covered</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Activities</TableHead>
                <TableHead>Observations</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.sessions?.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono tabular-nums">#{s.sessionNumber}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{formatDate(s.sessionDate)}</TableCell>
                  <TableCell><StatusBadge value={s.status} colorMap={SESSION_STATUS_COLORS} /></TableCell>
                  <TableCell className="max-w-xs"><span className="line-clamp-2">{s.activitiesDone}</span></TableCell>
                  <TableCell className="max-w-xs"><span className="line-clamp-2 text-muted-foreground">{s.observations || "—"}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ReportFormDialog open={editOpen} onOpenChange={setEditOpen} report={report} />
      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        title={`Evaluate report #${report.reportNumber}`}
        description="Approving starts the next report cycle. Returning sends it back to the therapist for corrections."
        approveValue="APPROVED"
        rejectValue="RETURNED"
        rejectLabel="Return"
        loading={reviewMutation.isPending}
        onSubmit={(payload) => reviewMutation.mutate(payload)}
      />
    </div>
  );
}
