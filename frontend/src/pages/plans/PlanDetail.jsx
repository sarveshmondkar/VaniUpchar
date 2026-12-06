import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gavel, Pencil, Send } from "lucide-react";
import { plansApi } from "@/api/plans.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import ReviewDialog from "@/components/common/ReviewDialog";
import { Detail, DetailGrid, RichText } from "@/components/common/Detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PLAN_STATUS_COLORS } from "@/constants/modules";
import { formatDate, formatDateTime, titleCase } from "@/lib/utils";
import { LatestAssessment } from "@/pages/cases/AssessmentView";

export default function PlanDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin, isSupervisor } = usePermission();
  const [reviewOpen, setReviewOpen] = useState(false);

  const { data: plan, isLoading, isError } = useQuery({ queryKey: ["plan", id], queryFn: () => plansApi.get(id) });

  const refresh = () => ["plans", "plan", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));

  const submitMutation = useMutation({
    mutationFn: () => plansApi.submit(id),
    onSuccess: () => {
      toast.success("Plan submitted — your supervisor has been notified");
      refresh();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload) => plansApi.review(id, payload),
    onSuccess: (updated) => {
      toast.success(updated.status === "APPROVED" ? "Plan approved — sessions can now be logged" : "Changes requested from the therapist");
      setReviewOpen(false);
      refresh();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  if (isLoading) return <Loader />;
  if (isError || !plan) return <EmptyState title="Plan not found" description="You may not have access to it" />;

  const isCaseTherapist = user?.id === plan.case?.therapistId;
  const canReview = isAdmin || (isSupervisor && user?.id === plan.case?.supervisorId);
  const editable = plan.status === "DRAFT" || plan.status === "CHANGES_REQUESTED";

  return (
    <div>
      <PageHeader
        back={{ onClick: () => navigate(-1), label: "Back" }}
        title={plan.title || `Therapy plan v${plan.version}`}
        meta={
          <>
            <Link to={`/cases/${plan.caseId}`} className="file-ref">{plan.case?.caseNumber}</Link>
            <span>{plan.case?.patient?.name}</span>
            <span className="font-mono text-xs">v{plan.version}</span>
            <StatusBadge value={plan.status} colorMap={PLAN_STATUS_COLORS} />
          </>
        }
        actions={
          <>
            {isCaseTherapist && editable && (
              <>
                <Button variant="outline" onClick={() => navigate(`/plans/${id}/edit`)}><Pencil className="h-4 w-4" /> Edit</Button>
                <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}><Send className="h-4 w-4" /> Submit for review</Button>
              </>
            )}
            {canReview && plan.status === "SUBMITTED" && (
              <Button variant="accent" onClick={() => setReviewOpen(true)}><Gavel className="h-4 w-4" /> Review plan</Button>
            )}
          </>
        }
      />

      {plan.supervisorRemarks ? (
        <Card className="mb-4 border-warning/30 bg-warning/5 shadow-none">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-warning">Supervisor remarks · {plan.reviewedBy?.name}</p>
            <div className="mt-1"><RichText>{plan.supervisorRemarks}</RichText></div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <LatestAssessment caseId={plan.caseId} />
          {plan.summary ? (
            <Card>
              <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
              <CardContent><RichText>{plan.summary}</RichText></CardContent>
            </Card>
          ) : null}

          {plan.goals.map((goal, i) => (
            <Card key={goal.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted font-mono text-xs text-muted-foreground">G{i + 1}</div>
                  <div>
                    <CardTitle className="text-base">Goal {i + 1}</CardTitle>
                    <p className="mt-1 text-sm text-foreground">{goal.description}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant="secondary">{titleCase(goal.goalType)}</Badge>
                  {goal.targetDate ? <span className="text-xs tabular-nums text-muted-foreground">By {formatDate(goal.targetDate)}</span> : null}
                </div>
              </CardHeader>
              <CardContent>
                {goal.baselinePercent != null || goal.targetPercent != null || goal.measurementMethod ? (
                  <div className="mb-4 rounded-lg border border-border px-3 py-2.5 text-sm">
                    <span className="tabular-nums">
                      <span className="text-muted-foreground">Baseline</span> <span className="font-medium">{goal.baselinePercent ?? "—"}%</span>
                      <span className="mx-2 text-muted-foreground">→</span>
                      <span className="text-muted-foreground">Target</span> <span className="font-medium text-primary">{goal.targetPercent ?? "—"}%</span>
                    </span>
                    {goal.cueLevel ? <span className="text-muted-foreground"> · {titleCase(goal.cueLevel)} cues</span> : null}
                    {goal.measurementMethod ? <p className="mt-0.5 text-xs text-muted-foreground">{goal.measurementMethod}</p> : null}
                  </div>
                ) : null}
                <p className="mb-2 text-xs font-medium text-muted-foreground">Activities</p>
                <ul className="space-y-2">
                  {goal.activities.map((a) => (
                    <li key={a.id} className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{a.title}</span>
                        {a.frequency ? <Badge variant="outline">{a.frequency}</Badge> : null}
                      </div>
                      {a.description ? <p className="mt-0.5 text-xs text-muted-foreground">{a.description}</p> : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="h-fit">
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent>
            <DetailGrid className="sm:grid-cols-1 lg:grid-cols-1">
              <Detail label="Case"><Link to={`/cases/${plan.caseId}`} className="file-ref">{plan.case?.caseNumber}</Link></Detail>
              <Detail label="Written by">{plan.createdBy?.name}</Detail>
              <Detail label="Created">{formatDateTime(plan.createdAt)}</Detail>
              <Detail label="Submitted">{formatDateTime(plan.submittedAt)}</Detail>
              <Detail label="Reviewed">{plan.reviewedAt ? `${formatDateTime(plan.reviewedAt)} by ${plan.reviewedBy?.name}` : null}</Detail>
            </DetailGrid>
          </CardContent>
        </Card>
      </div>

      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        title={`Review plan v${plan.version}`}
        description="Approving lets the therapist begin regular sessions. Requesting changes sends the plan back with your remarks."
        approveValue="APPROVED"
        rejectValue="CHANGES_REQUESTED"
        rejectLabel="Request changes"
        loading={reviewMutation.isPending}
        onSubmit={(payload) => reviewMutation.mutate(payload)}
      />
    </div>
  );
}
