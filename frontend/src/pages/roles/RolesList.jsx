import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, ShieldCheck, Trash2, Users as UsersIcon } from "lucide-react";
import { rolesApi } from "@/api/roles.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import RolePermissionsDialog from "@/pages/roles/RolePermissionsDialog";

const emptyRole = { name: "", code: "" };

export default function RolesList() {
  const { can, user } = usePermission();
  const queryClient = useQueryClient();
  const myRank = user?.role?.rank;
  const isAdmin = myRank === 0;
  // Lower rank = higher privilege. Only roles strictly below your own can be managed (same rule as the API).
  const canManageRole = (role) => isAdmin || role.rank > myRank;

  const [createOpen, setCreateOpen] = useState(false);
  const [permRoleId, setPermRoleId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [newRole, setNewRole] = useState(emptyRole);

  const { data: roles, isLoading, isError } = useQuery({ queryKey: ["roles"], queryFn: rolesApi.list });
  const permRole = roles?.find((r) => r.id === permRoleId) || null;

  const createMutation = useMutation({
    mutationFn: () => rolesApi.create(newRole),
    onSuccess: async (created) => {
      toast.success("Role created — now choose its permissions");
      await queryClient.invalidateQueries({ queryKey: ["roles"] });
      setNewRole(emptyRole);
      setCreateOpen(false);
      setPermRoleId(created.id);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => rolesApi.remove(id),
    onSuccess: () => {
      toast.success("Role deleted");
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  if (isLoading) return <Loader />;
  if (isError) return <EmptyState title="Couldn't load roles" description="Refresh the page or try again later" />;

  return (
    <div>
      <PageHeader
        title="Roles & permissions"
        description="Configure exactly what each role can view, create, edit or delete. Changes apply on the member's next request."
        actions={
          can(MODULES.ROLES, "create") && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> New role
            </Button>
          )
        }
      />

      {!roles?.length ? (
        <EmptyState title="No roles found" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((role) => {
            const granted = role.permissions?.filter((p) => p.canView).length ?? 0;
            const editable = can(MODULES.ROLES, "edit") && canManageRole(role) && role.rank !== 0;
            return (
              <Card key={role.id}>
                <CardContent className="p-5">
                  <div className="flex items-center gap-2">
                    <p className="text-base font-semibold">{role.name}</p>
                    {role.isSystem && <Badge variant="outline">System</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Rank {role.rank} · <span className="font-mono">{role.code}</span></p>
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <UsersIcon className="h-3.5 w-3.5" /> {role._count?.users ?? 0} {(role._count?.users ?? 0) === 1 ? "member" : "members"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{role.rank === 0 ? "Full access to every module" : `Access to ${granted} ${granted === 1 ? "module" : "modules"}`}</p>
                  <div className="mt-4 flex gap-2 border-t border-border pt-4">
                    <Button size="sm" variant="outline" onClick={() => setPermRoleId(role.id)}>
                      <ShieldCheck className="h-3.5 w-3.5" /> {editable ? "Permissions" : "View permissions"}
                    </Button>
                    {can(MODULES.ROLES, "delete") && !role.isSystem && canManageRole(role) && (
                      <Button size="sm" variant="dangerGhost" aria-label={`Delete ${role.name}`} onClick={() => setDeleteTarget(role)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <RolePermissionsDialog
        open={!!permRole}
        onOpenChange={(open) => !open && setPermRoleId(null)}
        role={permRole}
        readOnly={permRole ? !(can(MODULES.ROLES, "edit") && canManageRole(permRole)) : false}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New role</DialogTitle>
            <DialogDescription>Custom roles start with view-only access (staff, roles and audit excluded). You choose the permissions next.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="roleName">Role name <span className="text-destructive">*</span></Label>
              <Input id="roleName" required minLength={2} maxLength={100} value={newRole.name} onChange={(e) => setNewRole((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Clinical Intern" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="roleCode">Code <span className="text-destructive">*</span> <span className="font-normal text-muted-foreground">(UPPER_SNAKE_CASE)</span></Label>
              <Input
                id="roleCode"
                required
                minLength={2}
                maxLength={50}
                value={newRole.code}
                onChange={(e) => setNewRole((f) => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "_") }))}
                placeholder="e.g. CLINICAL_INTERN"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? "Creating…" : "Create role"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete role?"
        description={`"${deleteTarget?.name}" must have no members before it can be deleted.`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}