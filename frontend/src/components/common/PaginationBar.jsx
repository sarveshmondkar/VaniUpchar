import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// Two modes:
//  - Total known (page/pageSize/totalItems/totalPages): "Showing 1–20 of 143", "Page 1 of 8".
//  - Total unknown (offset-based APIs such as eCourts cause list): pass
//    { page, pageSize, returnedCount, hasNextPage }. The API only says whether
//    a full page came back (returnedCount < limit means last page), so no "of N".
export default function PaginationBar({ pagination, onPageChange, disabled = false }) {
  if (!pagination) return null;
  const { page, totalPages, totalItems, pageSize, hasNextPage, returnedCount } = pagination;

  const totalKnown = totalItems !== undefined && totalItems !== null;

  if (totalKnown && totalItems === 0) return null;
  if (!totalKnown && page <= 1 && !hasNextPage) return null;

  const from = (page - 1) * pageSize + 1;
  const to = totalKnown
    ? Math.min(page * pageSize, totalItems)
    : (page - 1) * pageSize + (returnedCount ?? pageSize);
  const nextDisabled = totalKnown ? page >= totalPages : !hasNextPage;

  return (
    <div className="flex flex-col gap-2 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Showing <span className="font-medium text-foreground">{from}</span>–
        <span className="font-medium text-foreground">{to}</span>
        {totalKnown && (
          <>
            {" "}of <span className="font-medium text-foreground">{totalItems}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <span className="text-sm text-muted-foreground">
          {totalKnown ? `Page ${page} of ${totalPages}` : `Page ${page}`}
        </span>
        <Button variant="outline" size="sm" disabled={disabled || nextDisabled} onClick={() => onPageChange(page + 1)}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}