import { usersApi } from "@/api/users.api";
import EntityPicker from "@/components/common/EntityPicker";

// roleCode narrows the list, e.g. "THERAPIST" or "SUPERVISOR".
export default function UserPicker({ value, label, onSelect, roleCode, placeholder = "Select staff member…", allowClear }) {
  return (
    <EntityPicker
      value={value}
      label={label}
      onSelect={onSelect}
      allowClear={allowClear}
      placeholder={placeholder}
      searchPlaceholder="Search staff…"
      queryKey={`users-picker-${roleCode || "all"}`}
      fetcher={(search) => usersApi.list({ search, pageSize: 10, isActive: "true", ...(roleCode ? { roleCode } : {}) })}
      renderItem={(u) => (
        <>
          <span className="font-medium">{u.name}</span>
          <span className="block text-xs text-muted-foreground">{u.qualification || u.role?.name}</span>
        </>
      )}
    />
  );
}
