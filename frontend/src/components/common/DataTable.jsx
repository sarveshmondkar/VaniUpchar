import { AlertCircle } from "lucide-react";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import PaginationBar from "@/components/common/PaginationBar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

function handleRowClick(event, row, onRowClick) {
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.toString()) return;
  onRowClick?.(row);
} 

// Generic list renderer used by every module's list screen:
// columns = [{ key, header, className, render(row) }]
export default function DataTable({
  columns,
  rows,
  isLoading,
  isError,
  errorMessage = "Check your connection and refresh the page.",
  pagination,
  onPageChange,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or create a new record.",
  emptyAction,
  onRowClick,
  rowClassName,
}) {
  if (isLoading) return <Loader className="rounded-xl border border-border bg-card" />;
  if (isError) return <EmptyState icon={AlertCircle} title="Couldn't load this list" description={errorMessage} />;
  if (!rows?.length) return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col) => (
              <TableHead key={col.key} className={col.className}>
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              className={cn(onRowClick && "cursor-pointer focus-visible:bg-muted/60 focus-visible:outline-none", rowClassName?.(row))}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={onRowClick ? (e) => e.key === "Enter" && e.target === e.currentTarget && onRowClick(row) : undefined}
              onClick={(event) => handleRowClick(event, row, onRowClick)}
            >
              {columns.map((col) => (
                <TableCell key={col.key} className={col.className}>
                  {col.render ? col.render(row) : row[col.key]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pagination ? <PaginationBar pagination={pagination} onPageChange={onPageChange} /> : null}
    </div>
  );
}
