import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, MailCheck, XCircle } from "lucide-react";
import { authApi } from "@/api/auth.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Loader from "@/components/common/Loader";

// Asks for a fresh confirmation link. The API answers the same whether or not the account exists.
export function ResendVerification({ email, variant = "outline" }) {
  const mutation = useMutation({
    mutationFn: () => authApi.resendVerification(email),
    onSuccess: () => toast.success(`If ${email} is waiting to be confirmed, a new link is on its way.`),
    onError: (err) => toast.error(extractErrorMessage(err)),
  });
  return (
    <Button type="button" variant={variant} disabled={!email || mutation.isPending} onClick={() => mutation.mutate()}>
      {mutation.isPending ? "Sending…" : "Send a new link"}
    </Button>
  );
}

// Shown after registering an institute while its admin's email is unconfirmed.
export function CheckEmail({ email, emailSent }) {
  return (
    <div>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <MailCheck className="h-5 w-5" />
      </span>
      <h1 className="mt-4 text-2xl font-semibold">Check your email</h1>
      {emailSent ? (
        <p className="mt-2 text-sm text-muted-foreground">
          We sent a confirmation link to <span className="font-semibold text-foreground">{email}</span>. Open it to finish setting up your institute, then sign in. The link works for 24 hours.
        </p>
      ) : (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Your institute was created, but we couldn't send the confirmation email to {email}. Try sending a new link.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <ResendVerification email={email} variant={emailSent ? "outline" : "default"} />
        <Button asChild variant="ghost">
          <Link to="/login">Go to sign in</Link>
        </Button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">Can't find it? Check your spam folder.</p>
    </div>
  );
}

// The page the email link opens: /verify-email?token=…
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [email, setEmail] = useState("");
  const verify = useMutation({ mutationFn: () => authApi.verifyEmail(token) });
  const checked = useRef(""); // token already sent, so React's double effect in development doesn't repeat it

  useEffect(() => {
    if (!token || checked.current === token) return;
    checked.current = token;
    verify.reset();
    verify.mutate();
  }, [token, verify]);

  if (token && (verify.isIdle || verify.isPending)) return <Loader label="Confirming your email…" />;

  if (verify.isSuccess) {
    return (
      <div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10 text-success"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /></span>
        <h1 className="mt-4 text-2xl font-semibold">Email confirmed</h1>
        <p className="mt-2 text-sm text-muted-foreground">{verify.data.email} is confirmed. You can sign in now.</p>
        <Button asChild className="mt-6">
          <Link to="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive"><XCircle className="h-5 w-5" aria-hidden="true" /></span>
      <h1 className="mt-4 text-2xl font-semibold">This link doesn't work</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {token ? extractErrorMessage(verify.error) : "The confirmation link is missing its code."} Enter your email to get a new link.
      </p>
      <div className="mt-6 space-y-1.5">
        <Label htmlFor="resend-email">Work email</Label>
        <Input id="resend-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@institute.org" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <ResendVerification email={email.trim()} variant="default" />
        <Button asChild variant="ghost">
          <Link to="/login">Back to sign in</Link>
        </Button>
      </div>
    </div>
  );
}
