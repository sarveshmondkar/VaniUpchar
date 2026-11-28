import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { casesApi } from "@/api/cases.api";
import { RichText } from "@/components/common/Detail";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { HEARING_SCREEN_LABELS } from "@/pages/cases/AssessmentFormDialog";

export const assessmentTitle = (a) => `${a.kind === "REASSESSMENT" ? "Re-assessment" : "Initial assessment"}, ${formatDate(a.assessedAt)}`;

export function TestsTable({ tests }) {
  if (!tests?.length) return null;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Test</TableHead>
          <TableHead>Score</TableHead>
          <TableHead>Interpretation</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tests.map((t, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">{t.name}</TableCell>
            <TableCell className="tabular-nums">{t.score || "—"}</TableCell>
            <TableCell>{t.interpretation || "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// One assessment in full.
export function AssessmentDetails({ assessment: a }) {
  const section = (label, value) =>
    value ? (
      <div>
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <RichText>{value}</RichText>
      </div>
    ) : null;
  return (
    <div className="space-y-3 text-sm">
      {section("Clinical impression", a.impressions)}
      <TestsTable tests={a.tests} />
      {section("Hearing screen", a.hearingScreen ? HEARING_SCREEN_LABELS[a.hearingScreen] : null)}
      {section("Case history", a.caseHistory)}
      {section("Oral-motor and structural examination", a.oralMotor)}
      {section("Recommendations", a.recommendations)}
    </div>
  );
}

// The most recent assessment, shown while writing or reviewing a plan so baselines can be checked against it.
export function LatestAssessment({ caseId }) {
  const { data, isLoading } = useQuery({ queryKey: ["assessments", caseId], queryFn: () => casesApi.assessments(caseId), enabled: !!caseId });
  if (!caseId || isLoading) return null;
  const latest = data?.[0];
  if (!latest) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <p>
          No assessment recorded for this case yet, so these baselines have no documented source.{" "}
          <Link to={`/cases/${caseId}`} className="font-medium text-primary hover:underline">Record one on the case page</Link>.
        </p>
      </div>
    );
  }
  return (
    <details className="rounded-lg border border-border bg-secondary/40 p-3 text-sm" open>
      <summary className="cursor-pointer font-semibold">
        {assessmentTitle(latest)} <span className="font-normal text-muted-foreground">by {latest.assessedBy?.name}</span>
      </summary>
      <div className="mt-3">
        <AssessmentDetails assessment={latest} />
      </div>
    </details>
  );
}
