import { useListState } from "@/hooks/useListState";
import PageHeader from "@/components/common/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PlansTable from "@/pages/plans/PlansTable";
import { titleCase } from "@/lib/utils";

const STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "CHANGES_REQUESTED"];

export default function PlansList() {
  const { setPage, filters, setFilter, queryParams } = useListState({ status: "all" });
  return (
    <div>
      <PageHeader title="Therapy plans" description="Goals and activities written by therapists and approved by supervisors. Start a plan from the case page." />
      <div className="mb-4">
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-52"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>
      <PlansTable params={queryParams} onPageChange={setPage} />
    </div>
  );
}
