import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

// Page title row. `back` = { to, label } links to the parent list above the title
// ({ onClick, label } goes back in history instead, for pages reached from several places).
// `meta` sits under the title (status, file number, key facts); `actions` align right.
const BACK = "mb-2 inline-flex items-center gap-1 rounded text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden";

export default function PageHeader({ title, description, meta, actions, back, className }) {
  return (
    <div className={cn("mb-6", className)}>
      {back ? (
        back.to ? (
          <Link to={back.to} className={BACK}>
            <ChevronLeft className="h-4 w-4" /> {back.label}
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} className={BACK}>
            <ChevronLeft className="h-4 w-4" /> {back.label}
          </button>
        )
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold leading-tight text-foreground sm:text-2xl">{title}</h1>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
          {meta ? <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">{meta}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
