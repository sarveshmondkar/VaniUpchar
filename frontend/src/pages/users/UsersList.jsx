import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, UserX, UserCheck, KeyRound } from "lucide-react";
import { usersApi } from "@/api/users.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useListState } from "@/hooks/useListState";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import DataTable from "@/components/common/DataTable";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import UserFormDialog from "@/pages/users/UserFormDialog";
import { MODULES, ROLE_CODES, ROLE_COLORS } from "@/constants/modules";
import { formatDateTime, initials, titleCase } from "@/lib/utils";

// Admin sets a new temporary password for someone who is locked out; they are signed out everywhere.
function ResetPasswordDialog({ target, onOpenChange }) {
  const [password, setPassword] = useState("");
  const mutation = useMutation({
    mutationFn: () => usersApi.resetPassword(target.id, password),
    onSuccess: () => {
      toast.success(`Password reset for ${target.name}. Share the new password with them privately.`);
      setPassword("");
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });
  return (
    <Dialog open={!!target} onOpenChange={(open) => { if (!open) setPassword(""); onOpenChange(open); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription>Set a temporary password for {target?.name}. They'll be signed out on every device and asked to choose their own password at next sign-in.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">New temporary password (min 8 characters)</Label>
            <Input id="reset-password" type="text" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Resetting…" : "Reset password"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function UsersList() {
  const { can, user: me } = usePermission();
  const queryClient = useQueryClient();
  const { setPage, search, setSearch, filters, setFilter, queryParams } = useListState({ roleCode: "all", isActive: "all" });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  // Staff ranked at or above you are read-only to you (the API enforces the same rule).
  const canManage = (row) => me?.role?.rank === 0 || row.role?.rank > me?.role?.rank;

  const { data, isLoading, isError } = useQuery({ queryKey: ["users", queryParams], queryFn: () => usersApi.list(queryParams) });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["users"] });

  const deactivateMutation = useMutation({
    mutationFn: (id) => usersApi.deactivate(id),
    onSuccess: () => {
      toast.success("Staff member deactivated");
      invalidate();
      setDeactivateTarget(null);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const reactivateMutation = useMutation({
    mutationFn: (id) => usersApi.update(id, { isActive: true }),
    onSuccess: () => {
      toast.success("Staff member reactivated");
      invalidate();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const columns = [
    {
      key: "name",
      header: "Staff member",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback>{initials(row.name)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium text-foreground">{row.name}</p>
            <p className="text-xs text-muted-foreground">{row.email}</p>
          </div>
        </div>
      ),
    },
    { key: "role", header: "Role", render: (row) => <StatusBadge value={row.role?.code} colorMap={ROLE_COLORS} /> },
    { key: "qualification", header: "Qualification", render: (row) => row.qualification || "—" },
    { key: "employeeCode", header: "Staff no.", render: (row) => row.employeeCode || "—" },
    { key: "lastLogin", header: "Last login", render: (row) => formatDateTime(row.lastLogin) },
    {
      key: "isActive",
      header: "Status",
      render: (row) => <Badge variant={row.isActive ? "success" : "secondary"}>{row.isActive ? "Active" : "Inactive"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (row) =>
        row.id === me?.id || !canManage(row) ? null : (
          <div className="flex justify-end gap-1">
            {can(MODULES.USERS, "edit") && (
              <Button variant="ghost" size="icon" aria-label={`Edit ${row.name}`} onClick={() => { setEditing(row); setFormOpen(true); }}>
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {can(MODULES.USERS, "edit") && row.isActive && (
              <Button variant="ghost" size="icon" aria-label={`Reset password for ${row.name}`} title="Reset password" onClick={() => setResetTarget(row)}>
                <KeyRound className="h-4 w-4" />
              </Button>
            )}
            {can(MODULES.USERS, "delete") &&
              (row.isActive ? (
                <Button variant="ghost" size="icon" title="Deactivate" onClick={() => setDeactivateTarget(row)}>
                  <UserX className="h-4 w-4 text-destructive" />
                </Button>
              ) : (
                <Button variant="ghost" size="icon" title="Reactivate" onClick={() => reactivateMutation.mutate(row.id)}>
                  <UserCheck className="h-4 w-4 text-success" />
                </Button>
              ))}
          </div>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Staff"
        description="Coordinators, supervisors and student therapists of your institute."
        actions={
          can(MODULES.USERS, "create") && (
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="h-4 w-4" /> Add staff member
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, staff no…" />
        <Select value={filters.roleCode} onValueChange={(v) => setFilter("roleCode", v)}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {Object.values(ROLE_CODES).map((c) => (
              <SelectItem key={c} value={c}>{titleCase(c)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.isActive} onValueChange={(v) => setFilter("isActive", v)}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Any status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable columns={columns} rows={data?.data} isLoading={isLoading} isError={isError} pagination={data?.meta?.pagination} onPageChange={setPage} emptyTitle="No staff found" />

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} />
      <ResetPasswordDialog target={resetTarget} onOpenChange={(open) => !open && setResetTarget(null)} />
      <ConfirmDialog
        open={!!deactivateTarget}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
        title="Deactivate staff member?"
        description={`"${deactivateTarget?.name}" will be signed out and will no longer be able to log in. Their history is kept.`}
        confirmLabel="Deactivate"
        loading={deactivateMutation.isPending}
        onConfirm={() => deactivateMutation.mutate(deactivateTarget.id)}
      />
    </div>
  );
}
