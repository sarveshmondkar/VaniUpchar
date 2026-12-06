import { useQuery } from "@tanstack/react-query";
import { auditApi } from "@/api/audit.api";
import { useListState } from "@/hooks/useListState";
import PageHeader from "@/components/common/PageHeader";
import DataTable from "@/components/common/DataTable";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateTime, titleCase } from "@/lib/utils";

const MODULE_OPTIONS = ["auth", "users", "patients", "cases", "therapy_plans", "sessions", "progress_reports", "feedback", "ratings"];
const ACTION_OPTIONS = ["CREATE", "UPDATE", "DELETE", "VIEW", "LOGIN", "LOGIN_FAILED", "ALLOCATE", "SUBMIT", "APPROVE", "RETURN", "RATE"];

export default function AuditLogsList() {
  const { setPage, filters, setFilter, queryParams } = useListState({ module: "all", action: "all" });
  const { data, isLoading, isError } = useQuery({ queryKey: ["audit", queryParams], queryFn: () => auditApi.list(queryParams) });

  const columns = [
    { key: "createdAt", header: "When", render: (row) => <span className="whitespace-nowrap">{formatDateTime(row.createdAt)}</span> },
    {
      key: "user",
      header: "User",
      render: (row) =>
        row.user ? (
          <div>
            <p className="font-medium">{row.user.name}</p>
            <p className="text-xs text-muted-foreground">{row.user.email}</p>
          </div>
        ) : (
          "System"
        ),
    },
    { key: "action", header: "Action", render: (row) => <Badge variant="secondary">{row.action}</Badge> },
    { key: "module", className: "hidden md:table-cell", header: "Module", render: (row) => titleCase(row.module) },
    {
      key: "entity",
      header: "Entity",
      render: (row) => (
        <div>
          <p>{row.entityType || "—"}</p>
          {row.entityId ? <p className="font-mono text-[11px] text-muted-foreground">{row.entityId.slice(0, 8)}…</p> : null}
        </div>
      ),
    },
    { key: "ip", className: "hidden xl:table-cell", header: "IP", render: (row) => <span className="text-xs text-muted-foreground">{row.ipAddress || "—"}</span> },
  ];

  return (
    <div>
      <PageHeader title="Audit log" description="Every create, review, allocation and login across the institute" />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <Select value={filters.module} onValueChange={(v) => setFilter("module", v)}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="All modules" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All modules</SelectItem>
            {MODULE_OPTIONS.map((m) => (
              <SelectItem key={m} value={m}>{titleCase(m)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.action} onValueChange={(v) => setFilter("action", v)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            {ACTION_OPTIONS.map((a) => (
              <SelectItem key={a} value={a}>{titleCase(a)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DataTable columns={columns} rows={data?.data} isLoading={isLoading} isError={isError} pagination={data?.meta?.pagination} onPageChange={setPage} emptyTitle="No audit entries" />
    </div>
  );
}
