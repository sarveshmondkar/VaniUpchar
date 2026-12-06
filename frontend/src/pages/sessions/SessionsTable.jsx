import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { sessionsApi } from "@/api/sessions.api";
import DataTable from "@/components/common/DataTable";
import StatusBadge from "@/components/common/StatusBadge";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import { usePermission } from "@/hooks/usePermission";
import { SESSION_STATUS_COLORS } from "@/constants/modules";
import { formatDate } from "@/lib/utils";

export default function SessionsTable({ params, showCase = true, onPageChange }) {
  const { isTherapist } = usePermission();
  const [selected, setSelected] = useState(null);
  const { data, isLoading, isError } = useQuery({ queryKey: ["sessions", params], queryFn: () => sessionsApi.list(params) });

  const columns = [
    { key: "sessionNumber", header: "#", render: (row) => <span className="font-mono text-sm tabular-nums">#{row.sessionNumber}</span> },
    ...(showCase
      ? [
          {
            key: "case",
            header: "Patient",
            render: (row) => (
              <div>
                <p className="font-medium">{row.case?.patient?.name}</p>
                <span className="file-ref">{row.case?.caseNumber}</span>
              </div>
            ),
          },
        ]
      : []),
    { key: "sessionDate", className: "whitespace-nowrap tabular-nums", header: "Date", render: (row) => formatDate(row.sessionDate) },
    { key: "status", header: "Outcome", render: (row) => <StatusBadge value={row.status} colorMap={SESSION_STATUS_COLORS} /> },
    { key: "duration", className: "hidden md:table-cell tabular-nums whitespace-nowrap", header: "Duration", render: (row) => (row.durationMinutes ? `${row.durationMinutes} min` : "—") },
    { key: "activitiesDone", className: "hidden lg:table-cell", header: "Activities", render: (row) => <span className="line-clamp-1 max-w-xs text-muted-foreground">{row.activitiesDone}</span> },
    { key: "by", className: "hidden xl:table-cell", header: "Logged by", render: (row) => row.createdBy?.name },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        rows={data?.data}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.meta?.pagination}
        onPageChange={onPageChange}
        onRowClick={setSelected}
        emptyTitle="No sessions logged"
        emptyDescription="Sessions appear here once therapy begins."
      />
      {/* Therapists edit their own sessions (the API rejects anyone else); everyone else gets a read-only view. */}
      <SessionFormDialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)} session={selected} readOnly={!isTherapist} />
    </>
  );
}
