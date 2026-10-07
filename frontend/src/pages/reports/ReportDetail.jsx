import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Gavel, Pencil, Send } from "lucide-react";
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
      toast.success(updated.status === "APPROVED" ? "Report approved — next 10-session cycle started" : "Report returned to the therapist");
      setReviewOpen(false);
      refresh();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  if (isLoading) return <Loader />;
  if (isError || !report) return <EmptyState title="Report not found" description="You may not have access to it." />;

  const isCaseTherapist = user?.id === report.case?.therapistId;
  const canReview = isAdmin || (isSupervisor && user?.id === report.case?.supervisorId);
  const editable = report.status === "DRAFT" || report.status === "RETURNED";

  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" onClick={() => navigate(-1)}>
        <ArrowLeft className="h-4 w-4" /> Back
      </Button>
      <PageHeader
        title={`Progress report #${report.reportNumber}`}
        description={`${report.case?.caseNumber} · ${report.case?.patient?.name} · sessions ${report.fromSession}–${report.toSession}`}
        actions={
          <>
            <StatusBadge value={report.status} colorMap={REPORT_STATUS_COLORS} />
            {isCaseTherapist && editable && (
              <>
                <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
                <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}><Send className="h-4 w-4" /> Submit for evaluation</Button>
              </>
            )}
            {canReview && report.status === "SUBMITTED" && (
              <Button variant="accent" onClick={() => setReviewOpen(true)}><Gavel className="h-4 w-4" /> Evaluate</Button>
            )}
          </>
        }
      />

      {report.supervisorRemarks ? (
        <Card className="mb-4 border-warning/40 bg-warning/10">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-warning-foreground">Supervisor remarks · {report.reviewedBy?.name}</p>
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
              <Detail label="Case"><Link to={`/cases/${report.caseId}`} className="font-mono text-primary hover:underline">{report.case?.caseNumber}</Link></Detail>
              <Detail label="Recommendation">{report.recommendation ? titleCase(report.recommendation) : null}</Detail>
              <Detail label="Written by">{report.createdBy?.name}</Detail>
              <Detail label="Submitted">{formatDateTime(report.submittedAt)}</Detail>
              <Detail label="Evaluated">{report.reviewedAt ? `${formatDateTime(report.reviewedAt)} by ${report.reviewedBy?.name}` : null}</Detail>
            </DetailGrid>
          </CardContent>
        </Card>
      </div>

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
                  <TableCell className="font-semibold text-primary">#{s.sessionNumber}</TableCell>
                  <TableCell>{formatDate(s.sessionDate)}</TableCell>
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
        description="Approving starts the next 10-session cycle. Returning sends it back to the therapist for corrections."
        approveValue="APPROVED"
        rejectValue="RETURNED"
        rejectLabel="Return"
        loading={reviewMutation.isPending}
        onSubmit={(payload) => reviewMutation.mutate(payload)}
      />
    </div>
  );
}
