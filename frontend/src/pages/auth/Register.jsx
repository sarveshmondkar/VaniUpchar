import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckEmail } from "@/pages/auth/EmailVerification";

export default function Register() {
  const { registerInstitute } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    instituteName: "",
    instituteEmail: "",
    institutePhone: "",
    adminName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pending, setPending] = useState(null); // { email, emailSent } while the admin's email is unconfirmed

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const result = await registerInstitute(cleanPayload(form));
      if (result.verificationRequired) return setPending(result);
      toast.success("Institute created. You are signed in as its admin");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (pending) return <CheckEmail email={pending.email} emailSent={pending.emailSent} />;

  return (
    <div>
      <h1 className="text-2xl font-semibold">Register your institute</h1>
      <p className="mt-1 text-sm text-muted-foreground">Creates the institute and your administrator account. Fields marked * are required.</p>

      <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        <p className="text-xs text-muted-foreground sm:col-span-2">Institute</p>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="instituteName">Institute name <span className="text-destructive">*</span></Label>
          <Input id="instituteName" required minLength={2} value={form.instituteName} onChange={update("instituteName")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="instituteEmail">Institute email</Label>
          <Input id="instituteEmail" type="email" value={form.instituteEmail} onChange={update("instituteEmail")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="institutePhone">Institute phone</Label>
          <Input id="institutePhone" value={form.institutePhone} onChange={update("institutePhone")} />
        </div>
        <p className="mt-2 border-t border-border pt-4 text-xs text-muted-foreground sm:col-span-2">Administrator</p>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="adminName">Your name <span className="text-destructive">*</span></Label>
          <Input id="adminName" required minLength={2} value={form.adminName} onChange={update("adminName")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Your email <span className="text-destructive">*</span></Label>
          <Input id="email" type="email" required value={form.email} onChange={update("email")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Your phone</Label>
          <Input id="phone" value={form.phone} onChange={update("phone")} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="password">Password <span className="text-destructive">*</span></Label>
          <Input id="password" type="password" autoComplete="new-password" aria-describedby="password-hint" required minLength={8} maxLength={72} value={form.password} onChange={update("password")} />
          <p id="password-hint" className="text-xs text-muted-foreground">At least 8 characters</p>
        </div>
        <Button type="submit" size="lg" className="mt-2 w-full sm:col-span-2" disabled={isSubmitting}>
          {isSubmitting ? "Creating…" : "Create institute"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
