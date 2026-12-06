import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, UserCog, Hourglass } from "lucide-react";
import { casesApi } from "@/api/cases.api";
import { extractErrorMessage } from "@/lib/apiClient";
import MasterSelect from "@/components/common/MasterSelect";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import DataTable from "@/components/common/DataTable";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CaseFormDialog from "@/pages/cases/CaseFormDialog";
import AllocateCaseDialog from "@/pages/cases/AllocateCaseDialog";
import { CASE_STATUSES, CASE_STATUS_COLORS, MODULES, PRIORITY_COLORS } from "@/constants/modules";
import { formatDate, titleCase } from "@/lib/utils";

export default function CasesList() {
  const navigate = useNavigate();
  const { can, isAdmin, isCoordinator } = usePermission();
  const queryClient = useQueryClient();
  const { setPage, search, setSearch, filters, setFilter, queryParams } = useListState({ status: "all", priority: "all", caseType: "all", reportDue: "all" });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [allocating, setAllocating] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data, isLoading, isError } = useQuery({ queryKey: ["cases", queryParams], queryFn: () => casesApi.list(queryParams) });

  const deleteMutation = useMutation({
    mutationFn: (id) => casesApi.remove(id),
    onSuccess: () => {
      toast.success("Case deleted");
      queryClient.invalidateQueries({ queryKey: ["cases"] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const canAllocate = isAdmin || isCoordinator;

  const columns = [
    { key: "caseNumber", className: "hidden sm:table-cell", header: "Case", render: (row) => <span className="file-ref">{row.caseNumber}</span> },
    {
      key: "patient",
      header: "Patient",
      render: (row) => (
        <div>
          <p className="whitespace-nowrap font-medium text-foreground">{row.patient?.name}</p>
          <p className="whitespace-nowrap text-xs text-muted-foreground"><span className="font-mono sm:hidden">{row.caseNumber} · </span>{row.patient?.patientCode}</p>
        </div>
      ),
    },
    { key: "caseType", className: "hidden lg:table-cell", header: "Type", render: (row) => (row.caseType ? titleCase(row.caseType) : "—") },
    { key: "priority", className: "hidden md:table-cell", header: "Priority", render: (row) => <StatusBadge value={row.priority} colorMap={PRIORITY_COLORS} /> },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge value={row.status} colorMap={CASE_STATUS_COLORS} />
          {row.reportDue ? (
            <Badge variant="accent" className="gap-1">
              <Hourglass className="h-3 w-3" /> Report due
            </Badge>
          ) : null}
        </div>
      ),
    },
    { key: "therapist", className: "hidden md:table-cell", header: "Therapist", render: (row) => row.therapist?.name || <span className="text-muted-foreground">Unallocated</span> },
    { key: "supervisor", className: "hidden xl:table-cell", header: "Supervisor", render: (row) => row.supervisor?.name || "—" },
    { key: "createdAt", className: "hidden lg:table-cell whitespace-nowrap tabular-nums", header: "Opened", render: (row) => formatDate(row.createdAt) },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (row) => {
        const closed = row.status === "IMPROVED" || row.status === "DISCONTINUED";
        return (
          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {canAllocate && !closed && (
              <Button variant="ghost" size="icon" title={row.therapistId ? "Re-allocate" : "Allocate"} aria-label={row.therapistId ? "Re-allocate" : "Allocate"} onClick={() => setAllocating(row)}>
                <UserCog className="h-4 w-4" />
              </Button>
            )}
            {can(MODULES.CASES, "edit") && !closed && (
              <Button variant="ghost" size="icon" aria-label={`Edit case ${row.caseNumber}`} onClick={() => { setEditing(row); setFormOpen(true); }}>
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {can(MODULES.CASES, "delete") && (
              <Button variant="dangerGhost" size="icon" aria-label={`Delete case ${row.caseNumber}`} onClick={() => setDeleteTarget(row)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Cases"
        description="Track every therapy case from allocation to closure"
        actions={
          can(MODULES.CASES, "create") && (
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="h-4 w-4" /> Register case
            </Button>
          )
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search case no. or patient…" className="col-span-2" />
        <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {CASE_STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
          </SelectContent>
        </Select>
        <MasterSelect code="PRIORITY" value={filters.priority} onChange={(v) => setFilter("priority", v)} placeholder="All priorities" allLabel="All priorities" className="w-40" />
        <MasterSelect code="DISORDER_TYPE" value={filters.caseType} onChange={(v) => setFilter("caseType", v)} placeholder="All types" allLabel="All types" className="w-44" />
        <Button
          type="button"
          variant={filters.reportDue === "true" ? "default" : "outline"}
          aria-pressed={filters.reportDue === "true"}
          onClick={() => setFilter("reportDue", filters.reportDue === "true" ? "all" : "true")}
          title="Active cases that have reached the session threshold since the last report"
        >
          <Hourglass className="h-4 w-4" /> Report due
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={data?.data}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.meta?.pagination}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/cases/${row.id}`)}
        emptyTitle="No cases found"
        emptyDescription="Cases you register — or are assigned — appear here."
      />

      <CaseFormDialog open={formOpen} onOpenChange={setFormOpen} caseRecord={editing} onSaved={(c) => !editing && navigate(`/cases/${c.id}`)} />
      <AllocateCaseDialog open={!!allocating} onOpenChange={(o) => !o && setAllocating(null)} caseRecord={allocating} />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete case?"
        description={`Case ${deleteTarget?.caseNumber} will be removed. Cases with logged sessions cannot be deleted.`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}