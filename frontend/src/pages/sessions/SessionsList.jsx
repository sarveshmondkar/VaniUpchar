import { useState } from "react";
import { Plus } from "lucide-react";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SessionsTable from "@/pages/sessions/SessionsTable";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import { MODULES, SESSION_STATUSES } from "@/constants/modules";
import { titleCase } from "@/lib/utils";

export default function SessionsList() {
  const { can } = usePermission();
  const { setPage, search, setSearch, filters, setFilter, queryParams } = useListState({ status: "all", from: "", to: "" });
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div>
      <PageHeader
        title="Sessions"
        description="Therapy sessions logged across your cases"
        actions={
          can(MODULES.SESSIONS, "create") && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" /> Log session
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search patient, code or case no…" />
        <div className="space-y-1">
          <Label htmlFor="sessions-from" className="text-xs text-muted-foreground">From</Label>
          <Input id="sessions-from" type="date" className="w-40" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter("from", e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sessions-to" className="text-xs text-muted-foreground">To</Label>
          <Input id="sessions-to" type="date" className="w-40" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter("to", e.target.value)} />
        </div>
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All outcomes" /></SelectTrigger>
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
