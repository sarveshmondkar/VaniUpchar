import { casesApi } from "@/api/cases.api";
import EntityPicker from "@/components/common/EntityPicker";

// status is a comma-separated filter, e.g. "ACTIVE" (case list is already role-scoped by the API).
export default function CasePicker({ value, label, onSelect, status, disabled, id }) {
  return (
    <EntityPicker
      value={value}
      label={label}
      onSelect={onSelect}
      disabled={disabled}
      id={id}
      placeholder="Select case…"
      searchPlaceholder="Search by case no. or patient…"
      queryKey={`cases-picker-${status || "all"}`}
      fetcher={(search) => casesApi.list({ search, pageSize: 10, ...(status ? { status } : {}) })}
      renderItem={(c) => (
        <>
          <span className="font-medium">{c.caseNumber}</span>
          <span className="block text-xs text-muted-foreground">{c.patient?.name}</span>
        </>
      )}
    />
  );
}
