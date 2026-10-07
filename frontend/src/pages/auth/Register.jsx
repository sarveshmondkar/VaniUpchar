import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await registerInstitute(cleanPayload(form));
      toast.success("Institute created — you're signed in as its admin");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Register your institute</h1>
      <p className="mt-1 text-sm text-muted-foreground">Creates the institute and its administrator account.</p>

      <form className="mt-6 grid grid-cols-2 gap-4" onSubmit={handleSubmit}>
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="instituteName">Institute name *</Label>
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
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="adminName">Your name *</Label>
          <Input id="adminName" required minLength={2} value={form.adminName} onChange={update("adminName")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Your email *</Label>
          <Input id="email" type="email" required value={form.email} onChange={update("email")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Your phone</Label>
          <Input id="phone" value={form.phone} onChange={update("phone")} />
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="password">Password * (min 8 characters)</Label>
          <Input id="password" type="password" required minLength={8} maxLength={72} value={form.password} onChange={update("password")} />
        </div>
        <Button type="submit" className="col-span-2 w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating…" : "Create institute"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
