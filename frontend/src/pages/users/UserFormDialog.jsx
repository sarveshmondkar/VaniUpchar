import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { usersApi } from "@/api/users.api";
import { rolesApi } from "@/api/roles.api";
import { useAuth } from "@/context/AuthContext";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const emptyForm = { name: "", email: "", password: "", roleId: "", phone: "", employeeCode: "", qualification: "" };

export default function UserFormDialog({ open, onOpenChange, user }) {
  const [form, setForm] = useState(emptyForm);
  const queryClient = useQueryClient();
  const isEdit = !!user;

  const { data: roles } = useQuery({ queryKey: ["roles"], queryFn: rolesApi.list, enabled: open });
  const { user: me } = useAuth();
  // Only roles ranked below your own can be assigned (Admin, rank 0, can assign any).
  const assignableRoles = roles?.filter((r) => me?.role?.rank === 0 || r.rank > me?.role?.rank);

  useEffect(() => {
    if (!open) return;
    if (user) {
      setForm({
        ...emptyForm,
        name: user.name || "",
        phone: user.phone || "",
        employeeCode: user.employeeCode || "",
        qualification: user.qualification || "",
        roleId: user.role?.id || "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [user, open]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (payload) => (isEdit ? usersApi.update(user.id, payload) : usersApi.create(payload)),
    onSuccess: () => {
      toast.success(isEdit ? "Staff member updated" : "Staff member created");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.roleId) return toast.error("Please choose a role");
    const { email, password, ...rest } = form;
    mutation.mutate(cleanPayload(isEdit ? rest : { ...rest, email, password }));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit staff member" : "Add staff member"}</DialogTitle>
          <DialogDescription>{isEdit ? "Update role and profile details." : "Create a login for a coordinator, supervisor or therapist."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="name">Full name <span className="text-destructive">*</span></Label>
            <Input id="name" required minLength={2} value={form.name} onChange={(e) => update("name", e.target.value)} />
          </div>
          {!isEdit && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
                <Input id="email" type="email" required value={form.email} onChange={(e) => update("email", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Temporary password <span className="text-destructive">*</span></Label>
                <Input id="password" type="password" required minLength={8} maxLength={72} value={form.password} onChange={(e) => update("password", e.target.value)} />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="user-role">Role <span className="text-destructive">*</span></Label>
            <Select value={form.roleId || undefined} onValueChange={(v) => update("roleId", v)}>
              <SelectTrigger id="user-role">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {assignableRoles?.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="employeeCode">Staff / enrolment no.</Label>
            <Input id="employeeCode" maxLength={50} value={form.employeeCode} onChange={(e) => update("employeeCode", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qualification">Qualification</Label>
            <Input id="qualification" maxLength={150} placeholder="e.g. B.ASLP Intern" value={form.qualification} onChange={(e) => update("qualification", e.target.value)} />
          </div>
          <DialogFooter className="sm:col-span-2 mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Create staff member"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
