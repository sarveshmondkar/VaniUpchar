import { useListState } from "@/hooks/useListState";
import PageHeader from "@/components/common/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ReportsTable from "@/pages/reports/ReportsTable";
import { titleCase } from "@/lib/utils";

const STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "RETURNED"];

export default function ReportsList() {
  const { setPage, filters, setFilter, queryParams } = useListState({ status: "all" });
  return (
    <div>
      <PageHeader title="Progress reports" description="Written by therapists after at least 10 sessions and evaluated by the supervisor. Start a report from the case page." />
      <div className="mb-4">
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>
      <ReportsTable params={queryParams} onPageChange={setPage} />
    </div>
  );
}
