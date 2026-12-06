import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, MailCheck } from "lucide-react";
import { authApi } from "@/api/auth.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// /forgot-password: ask for a reset link by email.
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const mutation = useMutation({ mutationFn: () => authApi.forgotPassword(email.trim()) });

  if (mutation.isSuccess) {
    return (
      <div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <MailCheck className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold">Check your email</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          If an account uses <span className="font-semibold text-foreground">{email.trim()}</span>, we've sent a link to choose a new password. It works for 1 hour. Check your spam folder if it doesn't arrive.
        </p>
        <Button asChild variant="ghost" className="mt-6">
          <Link to="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Forgot your password?</h1>
      <p className="mt-1 text-sm text-muted-foreground">Enter your work email and we'll send you a link to choose a new one.</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Work email</Label>
          <Input id="forgot-email" type="email" autoComplete="email" required placeholder="you@institute.org" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mutation.isError ? (
          <p role="alert" className="text-sm text-destructive">{extractErrorMessage(mutation.error)}</p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>{mutation.isPending ? "Sending…" : "Send reset link"}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Remembered it? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
      </p>
    </div>
  );
}

// /reset-password?token=…: the page the email links to.
export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ password: "", confirm: "" });
  const mutation = useMutation({ mutationFn: () => authApi.resetPassword(token, form.password) });

  if (mutation.isSuccess) {
    return (
      <div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10 text-success"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /></span>
        <h1 className="mt-4 text-2xl font-semibold">Password changed</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in with your new password. You've been signed out on your other devices.</p>
        <Button asChild className="mt-6">
          <Link to="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      {!token ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          This link is missing its code. <Link to="/forgot-password" className="font-medium text-primary hover:underline">Ask for a new link</Link>.
        </p>
      ) : (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (form.password !== form.confirm) return toast.error("The passwords don't match");
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="reset-new">New password <span className="font-normal text-muted-foreground">(at least 8 characters)</span></Label>
            <Input id="reset-new" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm">Confirm new password</Label>
            <Input id="reset-confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} />
          </div>
          {mutation.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {extractErrorMessage(mutation.error)} <Link to="/forgot-password" className="font-medium text-primary hover:underline">Ask for a new link</Link>.
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save new password"}</Button>
        </form>
      )}
    </div>
  );
}
