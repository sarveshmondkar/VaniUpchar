import { Link } from "react-router-dom";
import { Hourglass } from "lucide-react";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { MODULES } from "@/constants/modules";
import PageHeader from "@/components/common/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ReportsTable from "@/pages/reports/ReportsTable";
import { titleCase } from "@/lib/utils";

const STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "RETURNED"];

export default function ReportsList() {
  const { setPage, filters, setFilter, queryParams } = useListState({ status: "all" });
  const { can, isTherapist } = usePermission();
  return (
    <div>
      <PageHeader title="Progress reports" description="Written by therapists after a set number of sessions and evaluated by the supervisor. Start a report from the case page."
        actions={isTherapist && can(MODULES.PROGRESS_REPORTS, "create") && (
          <Button asChild variant="outline">
            <Link to="/cases?reportDue=true"><Hourglass className="h-4 w-4" /> Cases with a report due</Link>
          </Button>
        )}
      />
      <div className="mb-4">
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All statuses" /></SelectTrigger>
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