import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { authApi } from "@/api/auth.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Shown instead of the app while the account still has the temporary password an admin set.
export default function ForcePasswordChange() {
  const { user, refreshUser, logout } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });

  const mutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
    onSuccess: async () => {
      toast.success("Password set. Welcome to VaniUpchar.");
      await refreshUser();
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold">Set your own password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hi {user?.name?.split(" ")[0]}, you signed in with a temporary password from your admin. Choose a new one to continue.
        </p>
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (form.newPassword !== form.confirm) return toast.error("The new passwords don't match");
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="force-current">Temporary password</Label>
            <Input id="force-current" type="password" autoComplete="current-password" required value={form.currentPassword} onChange={update("currentPassword")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="force-new">New password <span className="font-normal text-muted-foreground">(at least 8 characters)</span></Label>
            <Input id="force-new" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={form.newPassword} onChange={update("newPassword")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="force-confirm">Confirm new password</Label>
            <Input id="force-confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={update("confirm")} />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Set password and continue"}</Button>
        </form>
        <button type="button" onClick={logout} className="mt-4 w-full text-center text-sm text-muted-foreground hover:text-foreground">
          Sign out
        </button>
      </div>
    </main>
  );
}
