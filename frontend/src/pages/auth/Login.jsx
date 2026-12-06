import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResendVerification } from "@/pages/auth/EmailVerification";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unverified, setUnverified] = useState(""); // email that still needs confirming

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await login(form.email, form.password);
      toast.success("Signed in");
      navigate(location.state?.from?.pathname || "/", { replace: true });
    } catch (err) {
      if (err?.response?.data?.details?.code === "EMAIL_NOT_VERIFIED") setUnverified(form.email.trim());
      else toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">Use the work email your institute registered you with</p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" autoComplete="email" required placeholder="you@institute.org" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-sm text-primary hover:underline">Forgot password?</Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </div>
        {unverified ? (
          <div role="alert" className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
            <p>Confirm your email first. We sent a link to <span className="font-semibold">{unverified}</span> when the institute was registered.</p>
            <div className="mt-2">
              <ResendVerification email={unverified} />
            </div>
          </div>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-8 border-t border-border pt-6 text-center text-sm text-muted-foreground">
        New institute?{" "}
        <Link to="/register" className="font-medium text-primary hover:underline">
          Register your institute
        </Link>
      </p>
    </div>
  );
}
