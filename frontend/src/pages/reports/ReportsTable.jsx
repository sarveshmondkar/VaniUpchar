import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/api/reports.api";
import DataTable from "@/components/common/DataTable";
import StatusBadge from "@/components/common/StatusBadge";
import { REPORT_STATUS_COLORS } from "@/constants/modules";
import { formatDate, titleCase } from "@/lib/utils";

export default function ReportsTable({ params, showCase = true, onPageChange }) {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({ queryKey: ["reports", params], queryFn: () => reportsApi.list(params) });

  const columns = [
    { key: "reportNumber", header: "Report", render: (row) => <span className="font-mono text-sm tabular-nums">#{row.reportNumber}</span> },
    ...(showCase
      ? [
          {
            key: "case",
            header: "Case",
            render: (row) => (
              <div>
                <span className="file-ref">{row.case?.caseNumber}</span>
                <p className="text-xs text-muted-foreground">{row.case?.patient?.name}</p>
              </div>
            ),
          },
        ]
      : []),
    { key: "range", className: "hidden sm:table-cell tabular-nums whitespace-nowrap", header: "Sessions", render: (row) => `${row.fromSession}–${row.toSession}` },
    { key: "recommendation", className: "hidden lg:table-cell", header: "Recommendation", render: (row) => (row.recommendation ? titleCase(row.recommendation) : "—") },
    { key: "status", header: "Status", render: (row) => <StatusBadge value={row.status} colorMap={REPORT_STATUS_COLORS} /> },
    { key: "submittedAt", className: "hidden md:table-cell whitespace-nowrap tabular-nums", header: "Submitted", render: (row) => formatDate(row.submittedAt) },
    { key: "by", className: "hidden lg:table-cell", header: "Therapist", render: (row) => row.createdBy?.name },
  ];

  return (
    <DataTable
      columns={columns}
      rows={data?.data}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.meta?.pagination}
      onPageChange={onPageChange}
      onRowClick={(row) => navigate(`/reports/${row.id}`)}
      emptyTitle="No progress reports"
      emptyDescription="A report becomes due after the institute's number of completed sessions."
    />
  );
}
