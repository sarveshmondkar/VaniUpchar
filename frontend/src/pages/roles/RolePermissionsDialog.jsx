import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { rolesApi } from "@/api/roles.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { usePermission } from "@/hooks/usePermission";
import { MODULE_LIST, MODULE_LABELS, ROLE_CODES } from "@/constants/modules";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ACTIONS = [
  { key: "canView", label: "View", action: "view" },
  { key: "canCreate", label: "Create", action: "create" },
  { key: "canEdit", label: "Edit", action: "edit" },
  { key: "canDelete", label: "Delete", action: "delete" },
];

const emptyRow = { canView: false, canCreate: false, canEdit: false, canDelete: false };

export default function RolePermissionsDialog({ open, onOpenChange, role, readOnly = false }) {
  const [matrix, setMatrix] = useState({});
  const queryClient = useQueryClient();
  const { can } = usePermission();

  useEffect(() => {
    if (!role) return;
    const map = {};
    MODULE_LIST.forEach((module) => {
      const existing = role.permissions?.find((p) => p.module === module);
      map[module] = existing
        ? { canView: !!existing.canView, canCreate: !!existing.canCreate, canEdit: !!existing.canEdit, canDelete: !!existing.canDelete }
        : { ...emptyRow };
    });
    setMatrix(map);
  }, [role, open]);

  const mutation = useMutation({
    mutationFn: () => rolesApi.updatePermissions(role.id, MODULE_LIST.map((module) => ({ module, ...matrix[module] }))),
    onSuccess: () => {
      toast.success("Permissions updated — they apply on the member's next request");
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  // You can only grant what you hold yourself (the API enforces the same rule).
  const selectable = (module, action) => (action ? can(module, action) : ACTIONS.every((a) => can(module, a.action)));

  // Create / edit / delete imply view; removing view clears the rest.
  function toggle(module, key) {
    setMatrix((prev) => {
      const row = { ...prev[module], [key]: !prev[module]?.[key] };
      if (key === "canView" && !row.canView) Object.assign(row, { canCreate: false, canEdit: false, canDelete: false });
      if (key !== "canView" && row[key]) row.canView = true;
      return { ...prev, [module]: row };
    });
  }

  function setAll(value) {
    setMatrix((prev) =>
      Object.fromEntries(MODULE_LIST.map((m) => [m, selectable(m) ? { canView: value, canCreate: value, canEdit: value, canDelete: value } : prev[m]]))
    );
  }

  if (!role) return null;
  const isAdminRole = role.code === ROLE_CODES.ADMIN;
  const locked = isAdminRole || readOnly;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Permissions — {role.name}</DialogTitle>
          <DialogDescription>
            {isAdminRole
              ? "The Admin role always has full access and cannot be restricted."
              : readOnly
              ? "You can view this role's permissions but not change them."
              : "Choose what this role can view, create, edit or delete in each module. You can only grant permissions you have yourself."}
          </DialogDescription>
        </DialogHeader>

        {!locked && (
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setAll(true)}>Select all</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setAll(false)}>Clear all</Button>
          </div>
        )}

        <div className="max-h-[55vh] overflow-y-auto rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Module</TableHead>
                {ACTIONS.map((a) => (<TableHead key={a.key} className="text-center">{a.label}</TableHead>))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {MODULE_LIST.map((module) => (
                <TableRow key={module}>
                  <TableCell className="font-medium">{MODULE_LABELS[module] || module}</TableCell>
                  {ACTIONS.map((a) => (
                    <TableCell key={a.key} className="text-center">
                      <Checkbox
                        aria-label={`${a.label} ${MODULE_LABELS[module] || module}`}
                        checked={isAdminRole || !!matrix[module]?.[a.key]}
                        disabled={locked || !selectable(module, a.action)}
                        onCheckedChange={() => toggle(module, a.key)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{locked ? "Close" : "Cancel"}</Button>
          {!locked && (
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save permissions"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}