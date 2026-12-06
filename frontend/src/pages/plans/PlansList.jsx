import { useState } from "react";
import { Plus } from "lucide-react";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PlansTable from "@/pages/plans/PlansTable";
import PlanEditor from "@/pages/plans/PlanEditor";
import { MODULES } from "@/constants/modules";
import { titleCase } from "@/lib/utils";

const STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "CHANGES_REQUESTED"];

export default function PlansList() {
  const { can, isTherapist } = usePermission();
  // Only the therapist allocated to a case can write its plan (the API enforces it).
  const canCreate = isTherapist && can(MODULES.THERAPY_PLANS, "create");
  const { setPage, filters, setFilter, queryParams } = useListState({ status: "all" });
  const [createOpen, setCreateOpen] = useState(false);
  return (
    <div>
      <PageHeader
        title="Therapy plans"
        description={isTherapist ? "Write goals and activities for your allocated cases. Plans go to the supervisor for approval before sessions can start." : "Goals and activities written by the allocated therapist and approved by supervisors."}
        actions={canCreate && (
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New plan</Button>
        )}
      />
      <div className="mb-4">
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-full sm:w-52"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>
      <PlansTable params={queryParams} onPageChange={setPage} />
      <PlanEditor open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}