import { patientsApi } from "@/api/patients.api";
import EntityPicker from "@/components/common/EntityPicker";

export default function PatientPicker({ value, label, onSelect, disabled, id }) {
  return (
    <EntityPicker
      value={value}
      label={label}
      onSelect={onSelect}
      disabled={disabled}
      id={id}
      placeholder="Select patient…"
      searchPlaceholder="Search by name or code…"
      queryKey="patients-picker"
      fetcher={(search) => patientsApi.list({ search, pageSize: 10 })}
      renderItem={(p) => (
        <>
          <span className="font-medium">{p.name}</span>
          <span className="block text-xs text-muted-foreground">{p.patientCode}</span>
        </>
      )}
    />
  );
}
