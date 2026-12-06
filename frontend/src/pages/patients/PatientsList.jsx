import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { patientsApi } from "@/api/patients.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import DataTable from "@/components/common/DataTable";
import SearchInput from "@/components/common/SearchInput";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PatientFormDialog from "@/pages/patients/PatientFormDialog";
import { GENDERS, MODULES } from "@/constants/modules";
import { calcAge, formatDate, titleCase } from "@/lib/utils";

export default function PatientsList() {
  const navigate = useNavigate();
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const { setPage, search, setSearch, filters, setFilter, queryParams } = useListState({ gender: "all" });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["patients", queryParams],
    queryFn: () => patientsApi.list(queryParams),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => patientsApi.remove(id),
    onSuccess: () => {
      toast.success("Patient deleted");
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const columns = [
    { key: "patientCode", header: "Code", render: (row) => <span className="file-ref">{row.patientCode}</span> },
    {
      key: "name",
      header: "Patient",
      render: (row) => (
        <div>
          <p className="whitespace-nowrap font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground">
            {[calcAge(row.dateOfBirth), row.gender ? titleCase(row.gender) : null].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "guardian",
      className: "hidden md:table-cell",
      header: "Guardian / contact",
      render: (row) => (
        <div>
          <p>{row.guardianName || "—"}</p>
          <p className="text-xs text-muted-foreground">{row.guardianPhone || row.phone || ""}</p>
        </div>
      ),
    },
    { key: "city", className: "hidden lg:table-cell", header: "City", render: (row) => row.city || "—" },
    { key: "cases", className: "hidden sm:table-cell tabular-nums", header: "Cases", render: (row) => row._count?.cases ?? 0 },
    { key: "createdAt", className: "hidden lg:table-cell whitespace-nowrap tabular-nums", header: "Registered", render: (row) => formatDate(row.createdAt) },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (row) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {can(MODULES.PATIENTS, "edit") && (
            <Button variant="ghost" size="icon" aria-label={`Edit ${row.name}`} onClick={() => { setEditing(row); setFormOpen(true); }}>
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {can(MODULES.PATIENTS, "delete") && (
            <Button variant="dangerGhost" size="icon" aria-label={`Delete ${row.name}`} onClick={() => setDeleteTarget(row)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Patients"
        description="Registry of patients attending speech-language therapy"
        actions={
          can(MODULES.PATIENTS, "create") && (
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="h-4 w-4" /> Register patient
            </Button>
          )
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, code, phone…" className="col-span-2" />
        <Select value={filters.gender} onValueChange={(v) => setFilter("gender", v)}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="All genders" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All genders</SelectItem>
            {GENDERS.map((g) => (
              <SelectItem key={g} value={g}>{titleCase(g)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={data?.data}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.meta?.pagination}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/patients/${row.id}`)}
        emptyTitle="No patients yet"
        emptyDescription="Register the first patient to get started."
      />

      <PatientFormDialog open={formOpen} onOpenChange={setFormOpen} patient={editing} />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete patient?"
        description={`This removes "${deleteTarget?.name}" from the registry. Patients with open cases cannot be deleted.`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
