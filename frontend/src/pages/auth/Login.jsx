import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AudioLines } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Accounts created by `npm run seed` on the backend (development only).
const DEMO_PASSWORD = "ChangeMe123!";
const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@demo-institute.test" },
  { label: "Coordinator", email: "coordinator@demo-institute.test" },
  { label: "Supervisor", email: "supervisor@demo-institute.test" },
  { label: "Therapist", email: "therapist@demo-institute.test" },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await login(form.email, form.password);
      toast.success("Welcome back!");
      navigate(location.state?.from?.pathname || "/", { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6 hidden items-center gap-2 lg:flex">
        <AudioLines className="h-5 w-5 text-accent" />
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sign in</span>
      </div>
      <h1 className="text-3xl font-extrabold">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to your institute's workspace.</p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" required placeholder="you@institute.org" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" required placeholder="••••••••" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {import.meta.env.DEV ? (
        <div className="mt-6 rounded-xl border border-dashed border-border bg-secondary/40 p-3">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Demo accounts (after `npm run seed`)</p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button key={a.email} type="button" size="sm" variant="outline" onClick={() => setForm({ email: a.email, password: DEMO_PASSWORD })}>
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New institute?{" "}
        <Link to="/register" className="font-semibold text-primary hover:underline">
          Register your institute
        </Link>
      </p>
    </div>
  );
}
