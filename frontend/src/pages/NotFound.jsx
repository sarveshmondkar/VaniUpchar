import { Link } from "react-router-dom";
import { AudioLines } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <AudioLines className="h-7 w-7" />
      </div>
      <h1 className="text-5xl font-extrabold">404</h1>
      <p className="max-w-sm text-muted-foreground">We couldn't find that page. It may have been moved, or the link is incorrect.</p>
      <Button asChild>
        <Link to="/">Back to dashboard</Link>
      </Button>
    </div>
  );
}
