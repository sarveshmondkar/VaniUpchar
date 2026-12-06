import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { instituteApi } from "@/api/institute.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useInstituteRules } from "@/hooks/useInstituteRules";
import { RATING_CRITERIA } from "@/constants/modules";
import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Admin: how often progress reports are due, and how much each rating criterion counts.
export default function InstituteRulesPage() {
  const { isAdmin } = usePermission();
  const rules = useInstituteRules();
  const queryClient = useQueryClient();
  const [threshold, setThreshold] = useState(rules.reportSessionThreshold);
  const [weights, setWeights] = useState({});

  useEffect(() => {
    setThreshold(rules.reportSessionThreshold);
    setWeights(Object.fromEntries(RATING_CRITERIA.map((c) => [c.key, rules.ratingWeights[c.key] ?? 1])));
  }, [rules]);

  const mutation = useMutation({
    mutationFn: () =>
      instituteApi.updateRules({
        reportSessionThreshold: Number(threshold),
        ratingWeights: Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, Number(v)])),
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["institute-rules"], saved);
      ["case", "cases", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      toast.success("Institute rules saved");
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const totalWeight = Object.values(weights).reduce((sum, w) => sum + Number(w || 0), 0);
  if (!isAdmin) return <EmptyState title="Admins only" description="Only the institute admin can change these rules" />;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Institute rules" description="Settings that apply to every case in your institute" />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Progress reports</CardTitle>
            <CardDescription>A report becomes due after this many completed sessions since the last approved report.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Label htmlFor="threshold">Sessions per report</Label>
            <Input id="threshold" type="number" min={1} max={50} required className="w-32" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Clinical rating weights</CardTitle>
            <CardDescription>
              The overall rating is a weighted average of the five criteria. Weight 1–5; a weight of 2 counts twice as much as 1. Changes apply to ratings saved from now on.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {RATING_CRITERIA.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor={c.key}>{c.label}</Label>
                  <p className="text-xs text-muted-foreground">{c.hint}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-12 text-right text-xs tabular-nums text-muted-foreground" aria-hidden="true">
                    {totalWeight ? Math.round((Number(weights[c.key] || 0) / totalWeight) * 100) : 0}%
                  </span>
                  <Input
                    id={c.key}
                    type="number"
                    min={1}
                    max={5}
                    required
                    className="w-20"
                    value={weights[c.key] ?? 1}
                    onChange={(e) => setWeights((w) => ({ ...w, [c.key]: e.target.value }))}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save rules"}</Button>
      </form>
    </div>
  );
}
