import { useQuery } from "@tanstack/react-query";
import { mastersApi } from "@/api/masters.api";
import { CASE_TYPES, PRIORITIES } from "@/constants/modules";
import { titleCase } from "@/lib/utils";

// Static fallbacks keep forms usable if the options call fails or a master is empty.
const FALLBACK = {
  DISORDER_TYPE: CASE_TYPES.map((v) => ({ id: v, label: titleCase(v), value: v, systemValue: v })),
  PRIORITY: PRIORITIES.map((v) => ({ id: v, label: titleCase(v), value: v, systemValue: v })),
};

// Active dropdown options of one master type, e.g. useMasterOptions("LANGUAGE").
// `value` is what a form should store (system value or label, per the type).
export function useMasterOptions(code) {
  const query = useQuery({
    queryKey: ["master-options"],
    queryFn: () => mastersApi.options(),
    staleTime: 5 * 60 * 1000,
  });
  const fromApi = query.data?.[code];
  const options = fromApi?.length ? fromApi : FALLBACK[code] || [];
  return { options, isLoading: query.isLoading };
}