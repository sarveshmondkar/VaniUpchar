import { useState } from "react";
import { Plus } from "lucide-react";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SessionsTable from "@/pages/sessions/SessionsTable";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import { MODULES, SESSION_STATUSES } from "@/constants/modules";
import { titleCase } from "@/lib/utils";

export default function SessionsList() {
  const { can } = usePermission();
  const { setPage, filters, setFilter, queryParams } = useListState({ status: "all" });
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div>
      <PageHeader
        title="Sessions"
        description="Therapy sessions logged across your cases."
        actions={
          can(MODULES.SESSIONS, "create") && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" /> Log session
            </Button>
          )
        }
      />
      <div className="mb-4">
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All outcomes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All outcomes</SelectItem>
            {SESSION_STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>
      <SessionsTable params={queryParams} onPageChange={setPage} />
      <SessionFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
