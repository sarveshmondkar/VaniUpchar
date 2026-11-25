import { useQuery } from "@tanstack/react-query";
import { instituteApi } from "@/api/institute.api";

const DEFAULT_RULES = { reportSessionThreshold: 10, ratingWeights: {} };

// The institute's report threshold and rating weights (admin settings). Defaults until loaded.
export function useInstituteRules() {
  const { data } = useQuery({ queryKey: ["institute-rules"], queryFn: instituteApi.rules, staleTime: 5 * 60_000 });
  return data ?? DEFAULT_RULES;
}
