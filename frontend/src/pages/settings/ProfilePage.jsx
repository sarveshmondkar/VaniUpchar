import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { authApi } from "@/api/auth.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import { Detail, DetailGrid } from "@/components/common/Detail";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_COLORS } from "@/constants/modules";
import { formatDate, initials } from "@/lib/utils";

export default function ProfilePage() {
  const { user } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });

  const mutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
    onSuccess: () => {
      toast.success("Password changed. Your other sessions were signed out.");
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (form.newPassword !== form.confirm) return toast.error("The new passwords don't match");
    mutation.mutate();
  }

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="max-w-3xl">
      <PageHeader title="My profile" description="Your account details and password" />

      <Card className="mb-4">
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row">
          <Avatar className="h-16 w-16">
            <AvatarFallback className="text-lg">{initials(user?.name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{user?.name}</h2>
              <StatusBadge value={user?.role?.code} colorMap={ROLE_COLORS} />
            </div>
            <DetailGrid>
              <Detail label="Email">{user?.email}</Detail>
              <Detail label="Phone">{user?.phone}</Detail>
              <Detail label="Institute">{user?.institute?.name}</Detail>
              <Detail label="Qualification">{user?.qualification}</Detail>
              <Detail label="Staff no.">{user?.employeeCode}</Detail>
              <Detail label="Member since">{formatDate(user?.createdAt)}</Detail>
            </DetailGrid>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>Changing your password signs you out of other devices.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid max-w-md gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="currentPassword">Current password</Label>
              <Input id="currentPassword" type="password" required value={form.currentPassword} onChange={update("currentPassword")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New password <span className="font-normal text-muted-foreground">(at least 8 characters)</span></Label>
              <Input id="newPassword" type="password" required minLength={8} maxLength={72} value={form.newPassword} onChange={update("newPassword")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm">Confirm new password</Label>
              <Input id="confirm" type="password" required value={form.confirm} onChange={update("confirm")} />
            </div>
            <Button type="submit" className="w-fit" disabled={mutation.isPending}>
              {mutation.isPending ? "Updating…" : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
