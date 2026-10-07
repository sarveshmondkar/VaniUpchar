import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { plansApi } from "@/api/plans.api";
import DataTable from "@/components/common/DataTable";
import StatusBadge from "@/components/common/StatusBadge";
import { PLAN_STATUS_COLORS } from "@/constants/modules";
import { formatDate } from "@/lib/utils";

export default function PlansTable({ params, showCase = true, onPageChange }) {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({ queryKey: ["plans", params], queryFn: () => plansApi.list(params) });

  const columns = [
    { key: "version", header: "Version", render: (row) => <span className="font-semibold text-primary">v{row.version}</span> },
    ...(showCase
      ? [
          {
            key: "case",
            header: "Case",
            render: (row) => (
              <div>
                <p className="font-mono text-xs">{row.case?.caseNumber}</p>
                <p className="text-xs text-muted-foreground">{row.case?.patient?.name}</p>
              </div>
            ),
          },
        ]
      : []),
    { key: "title", header: "Plan", render: (row) => row.title || <span className="text-muted-foreground">Untitled plan</span> },
    { key: "goals", header: "Goals", render: (row) => row._count?.goals ?? 0 },
    { key: "status", header: "Status", render: (row) => <StatusBadge value={row.status} colorMap={PLAN_STATUS_COLORS} /> },
    { key: "submittedAt", header: "Submitted", render: (row) => formatDate(row.submittedAt) },
    { key: "by", header: "Therapist", render: (row) => row.createdBy?.name },
  ];

  return (
    <DataTable
      columns={columns}
      rows={data?.data}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.meta?.pagination}
      onPageChange={onPageChange}
      onRowClick={(row) => navigate(`/plans/${row.id}`)}
      emptyTitle="No therapy plans"
      emptyDescription="Plans are written by the allocated therapist and reviewed by the supervisor."
    />
  );
}
