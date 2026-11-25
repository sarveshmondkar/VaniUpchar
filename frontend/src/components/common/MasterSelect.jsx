import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMasterOptions } from "@/hooks/useMasterOptions";
import { titleCase } from "@/lib/utils";

// Dropdown fed by a master type. A stored value that is no longer offered
// (renamed or deactivated) is still shown so editing old records never blanks the field.
// `allLabel` adds an "all" entry (value "all") for list filters.
export default function MasterSelect({ code, value, onChange, placeholder = "Select…", disabled, allLabel, className, id }) {
  const { options } = useMasterOptions(code);
  const known = options.some((o) => o.value === value);
  return (
    <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allLabel ? <SelectItem value="all">{allLabel}</SelectItem> : null}
        {options.map((o) => (
          <SelectItem key={o.id} value={o.value}>
            <span className="inline-flex items-center gap-2">
              {o.color ? <span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.color }} /> : null}
              {o.label}
            </span>
          </SelectItem>
        ))}
        {value && value !== "all" && !known ? <SelectItem value={value}>{titleCase(value)}</SelectItem> : null}
      </SelectContent>
    </Select>
  );
} 