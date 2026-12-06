import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus, Star } from "lucide-react";
import { feedbackApi } from "@/api/feedback.api";
import { ratingsApi } from "@/api/ratings.api";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import DataTable from "@/components/common/DataTable";
import KpiCard from "@/components/common/KpiCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FeedbackFormDialog from "@/pages/feedback/FeedbackFormDialog";
import RatingFormDialog from "@/pages/feedback/RatingFormDialog";
import { FEEDBACK_ENTITY_TYPES } from "@/constants/modules";
import { formatDate, formatScore, titleCase } from "@/lib/utils";

function FeedbackTable() {
  const { setPage, filters, setFilter, queryParams } = useListState({ entityType: "all" });
  const { data, isLoading, isError } = useQuery({ queryKey: ["feedback", queryParams], queryFn: () => feedbackApi.list(queryParams) });

  const columns = [
    { key: "createdAt", className: "whitespace-nowrap tabular-nums", header: "Date", render: (row) => formatDate(row.createdAt) },
    {
      key: "case",
      header: "Case",
      render: (row) => (
        <Link to={`/cases/${row.caseId}`} className="file-ref">{row.case?.caseNumber}</Link>
      ),
    },
    { key: "about", className: "hidden md:table-cell", header: "About", render: (row) => <Badge variant="secondary">{titleCase(row.entityType)}</Badge> },
    { key: "comment", header: "Feedback", render: (row) => <span className="line-clamp-2 max-w-md">{row.comment}</span> },
    { key: "supervisor", className: "hidden lg:table-cell", header: "From", render: (row) => row.supervisor?.name },
    { key: "therapist", className: "hidden lg:table-cell", header: "To", render: (row) => row.therapist?.name },
  ];

  return (
    <>
      <div className="mb-4">
        <Select value={filters.entityType} onValueChange={(v) => setFilter("entityType", v)}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All topics" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All topics</SelectItem>
            {FEEDBACK_ENTITY_TYPES.map((t) => (<SelectItem key={t} value={t}>{titleCase(t)}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>
      <DataTable columns={columns} rows={data?.data} isLoading={isLoading} isError={isError} pagination={data?.meta?.pagination} onPageChange={setPage} emptyTitle="No feedback yet" emptyDescription="Supervisor remarks on plans and reports also appear here." />
    </>
  );
}

function ScoreCell({ value }) {
  return <span className="tabular-nums">{value}</span>;
}

function RatingsTable() {
  const { setPage, queryParams } = useListState({});
  const { data, isLoading, isError } = useQuery({ queryKey: ["ratings", queryParams], queryFn: () => ratingsApi.list(queryParams) });

  const columns = [
    { key: "case", header: "Case", render: (row) => <Link to={`/cases/${row.caseId}`} className="file-ref">{row.case?.caseNumber}</Link> },
    { key: "therapist", className: "hidden lg:table-cell", header: "Therapist", render: (row) => row.therapist?.name },
    { key: "planning", className: "hidden md:table-cell", header: "Planning", render: (row) => <ScoreCell value={row.planningScore} /> },
    { key: "sessions", className: "hidden md:table-cell", header: "Sessions", render: (row) => <ScoreCell value={row.sessionHandlingScore} /> },
    { key: "docs", className: "hidden md:table-cell", header: "Docs", render: (row) => <ScoreCell value={row.documentationScore} /> },
    { key: "rapport", className: "hidden md:table-cell", header: "Rapport", render: (row) => <ScoreCell value={row.patientRapportScore} /> },
    { key: "prof", className: "hidden md:table-cell", header: "Prof.", render: (row) => <ScoreCell value={row.professionalismScore} /> },
    { key: "overall", header: "Overall", render: (row) => <span className="whitespace-nowrap"><span className="font-semibold tabular-nums">{formatScore(row.overallScore)}</span><span className="text-muted-foreground"> / 5</span></span> },
    { key: "supervisor", className: "hidden lg:table-cell", header: "Rated by", render: (row) => row.supervisor?.name },
    { key: "updatedAt", className: "hidden lg:table-cell whitespace-nowrap tabular-nums", header: "Updated", render: (row) => formatDate(row.updatedAt) },
  ];

  return <DataTable columns={columns} rows={data?.data} isLoading={isLoading} isError={isError} pagination={data?.meta?.pagination} onPageChange={setPage} emptyTitle="No ratings yet" emptyDescription="Supervisors rate a therapist from the case page." />;
}

function MyRatingSummary({ userId }) {
  const { data } = useQuery({ queryKey: ["ratings", "summary", userId], queryFn: () => ratingsApi.therapistSummary(userId) });
  if (!data) return null;
  const a = data.averages || {};
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <KpiCard icon={Star} tone="success" label="Overall average" value={formatScore(a.overallScore)} sub={`${data.ratedCases} rated case${data.ratedCases === 1 ? "" : "s"}`} />
      <KpiCard label="Planning" value={formatScore(a.planningScore)} />
      <KpiCard label="Session handling" value={formatScore(a.sessionHandlingScore)} />
      <KpiCard label="Documentation" value={formatScore(a.documentationScore)} />
    </div>
  );
}

export default function FeedbackPage() {
  const { user, isAdmin, isSupervisor, isTherapist } = usePermission();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const canGive = isAdmin || isSupervisor;

  return (
    <div>
      <PageHeader
        title="Feedback & ratings"
        description="Supervisor feedback and clinical ratings of therapists"
        actions={
          canGive && (
            <>
              <Button variant="outline" onClick={() => setRatingOpen(true)}><Star className="h-4 w-4" /> Rate therapist</Button>
              <Button onClick={() => setFeedbackOpen(true)}><MessageSquarePlus className="h-4 w-4" /> Give feedback</Button>
            </>
          )
        }
      />
      {isTherapist ? <MyRatingSummary userId={user.id} /> : null}
      <Tabs defaultValue="feedback">
        <TabsList>
          <TabsTrigger value="feedback">Feedback</TabsTrigger>
          <TabsTrigger value="ratings">Clinical ratings</TabsTrigger>
        </TabsList>
        <TabsContent value="feedback"><FeedbackTable /></TabsContent>
        <TabsContent value="ratings"><RatingsTable /></TabsContent>
      </Tabs>
      <FeedbackFormDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
      <RatingFormDialog open={ratingOpen} onOpenChange={setRatingOpen} />
    </div>
  );
}
