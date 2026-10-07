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
  errorMessage = "Failed to load data.",
  pagination,
  onPageChange,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or create a new record.",
  emptyAction,
  onRowClick,
  rowClassName,
}) {
  if (isLoading) return <Loader />;
  if (isError) return <EmptyState title="Something went wrong" description={errorMessage} />;
  if (!rows?.length) return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;

  return (
    <div className="rounded-xl border border-border bg-card shadow-card">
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
              className={cn(onRowClick && "cursor-pointer", rowClassName?.(row))}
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
