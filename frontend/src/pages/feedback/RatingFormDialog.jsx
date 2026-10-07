import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ratingsApi } from "@/api/ratings.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { formatScore } from "@/lib/utils";
import CasePicker from "@/components/common/CasePicker";
import ScoreInput from "@/components/common/ScoreInput";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const CRITERIA = [
  { key: "planningScore", label: "Therapy planning", hint: "Quality of goals and activities" },
  { key: "sessionHandlingScore", label: "Session handling", hint: "Delivery and management of sessions" },
  { key: "documentationScore", label: "Documentation", hint: "Timeliness and quality of notes and reports" },
  { key: "patientRapportScore", label: "Patient rapport", hint: "Engagement with patient and caregivers" },
  { key: "professionalismScore", label: "Professionalism", hint: "Punctuality, receptiveness to feedback" },
];
const emptyScores = Object.fromEntries(CRITERIA.map((c) => [c.key, 0]));

// Supervisor's overall clinical rating of the therapist on a case. Re-rating updates the existing rating.
export default function RatingFormDialog({ open, onOpenChange, caseId, caseLabel }) {
  const queryClient = useQueryClient();
  const [selectedCase, setSelectedCase] = useState({ id: "", label: "" });
  const [scores, setScores] = useState(emptyScores);
  const [remarks, setRemarks] = useState("");

  const { data: existing } = useQuery({
    queryKey: ["ratings", { caseId: selectedCase.id, pageSize: 5 }],
    queryFn: () => ratingsApi.list({ caseId: selectedCase.id, pageSize: 5 }),
    enabled: open && !!selectedCase.id,
  });

  useEffect(() => {
    if (open) {
      setSelectedCase({ id: caseId || "", label: caseLabel || "" });
      setScores(emptyScores);
      setRemarks("");
    }
  }, [open, caseId, caseLabel]);

  // Pre-fill with the current rating of this case, if there is one.
  useEffect(() => {
    const current = existing?.data?.[0];
    if (open && current) {
      setScores(Object.fromEntries(CRITERIA.map((c) => [c.key, current[c.key]])));
      setRemarks(current.remarks || "");
    }
  }, [existing, open]);

  const mutation = useMutation({
    mutationFn: (payload) => ratingsApi.rate(payload),
    onSuccess: (rating) => {
      toast.success(`Clinical rating saved (${formatScore(rating.overallScore)} / 5)`);
      ["ratings", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const filled = CRITERIA.every((c) => scores[c.key] > 0);
  const overall = filled ? CRITERIA.reduce((s, c) => s + scores[c.key], 0) / CRITERIA.length : null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!selectedCase.id) return toast.error("Please select a case");
    if (!filled) return toast.error("Score every criterion from 1 to 5");
    mutation.mutate({ caseId: selectedCase.id, ...scores, ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Clinical rating</DialogTitle>
          <DialogDescription>Rate the therapist's overall handling of this case (1 = needs improvement, 5 = excellent).</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Case *</Label>
            <CasePicker
              value={selectedCase.id}
              label={selectedCase.label}
              disabled={!!caseId}
              onSelect={(c) => setSelectedCase({ id: c?.id || "", label: c ? `${c.caseNumber} · ${c.patient?.name || ""}` : "" })}
            />
          </div>
          <div className="space-y-3">
            {CRITERIA.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-4 rounded-lg border border-border px-3 py-2.5">
                <div>
                  <p className="text-sm font-semibold">{c.label}</p>
                  <p className="text-xs text-muted-foreground">{c.hint}</p>
                </div>
                <ScoreInput value={scores[c.key]} onChange={(n) => setScores((s) => ({ ...s, [c.key]: n }))} />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between rounded-lg bg-primary/10 px-4 py-2.5">
            <span className="text-sm font-semibold text-primary">Overall</span>
            <span className="text-lg font-extrabold text-primary">{overall ? `${formatScore(overall)} / 5` : "—"}</span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea id="remarks" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save rating"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
