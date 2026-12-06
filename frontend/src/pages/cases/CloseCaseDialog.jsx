import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { casesApi } from "@/api/cases.api";
import { getReportTemplates, renderReportTemplate } from "@/api/reportTemplates.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "IMPROVED", label: "Completely improved", hint: "Therapy goals achieved (needs an active case)", tone: "border-success bg-success/5 [&>span:first-child]:text-success" },
  { value: "DISCONTINUED", label: "Discontinued", hint: "Stopped for another reason. A reason is required", tone: "border-destructive bg-destructive/5 [&>span:first-child]:text-destructive" },
];

export default function CloseCaseDialog({ open, onOpenChange, caseRecord }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("IMPROVED");
  const [reason, setReason] = useState("");
  const [summary, setSummary] = useState("");

  // The institute's discharge template, filled in with this case's details, is the starting draft.
  const { data: templates } = useQuery({ queryKey: ["report-templates", "DISCHARGE"], queryFn: () => getReportTemplates({ reportType: "DISCHARGE" }), enabled: open });
  const template = templates?.data?.items?.[0];
  const { data: draft } = useQuery({
    queryKey: ["discharge-draft", template?.id, caseRecord?.id],
    queryFn: () => renderReportTemplate(template.id, caseRecord.id),
    enabled: open && !!template && !!caseRecord,
  });

  useEffect(() => {
    if (open) {
      setStatus(caseRecord?.status === "ACTIVE" ? "IMPROVED" : "DISCONTINUED");
      setReason("");
      setSummary("");
    }
  }, [open, caseRecord]);
  useEffect(() => {
    if (open && draft?.text) setSummary((s) => s || draft.text);
  }, [open, draft]);

  const mutation = useMutation({
    mutationFn: (payload) => casesApi.close(caseRecord.id, payload),
    onSuccess: (updated) => {
      const visits = updated.cancelledVisits ? ` ${updated.cancelledVisits} booked visit${updated.cancelledVisits === 1 ? " was" : "s were"} cancelled.` : "";
      toast.success(`Case marked ${updated.status.toLowerCase()}.${visits}`);
      ["cases", "case", "dashboard", "appointments"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    mutation.mutate({ status, ...(reason.trim() ? { reason: reason.trim() } : {}), ...(summary.trim() ? { dischargeSummary: summary.trim() } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Close case {caseRecord?.caseNumber}</DialogTitle>
          <DialogDescription>Closing ends the therapy cycle and cancels any booked visits. This can't be undone.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div role="radiogroup" aria-label="Outcome" className="grid gap-2">
            {OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={status === opt.value}
                onClick={() => setStatus(opt.value)}
                className={cn("rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", status === opt.value ? opt.tone : "border-input hover:bg-secondary")}
              >
                <span className="block text-sm font-medium">{opt.label}</span>
                <span className="block text-xs text-muted-foreground">{opt.hint}</span>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason {status === "DISCONTINUED" ? <span className="text-destructive">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
            <Textarea id="reason" rows={3} required={status === "DISCONTINUED"} minLength={status === "DISCONTINUED" ? 3 : undefined} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dischargeSummary">Discharge summary</Label>
            <Textarea id="dischargeSummary" rows={9} maxLength={20000} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Outcomes, goals achieved, home programme and follow-up" />
            <p className="text-xs text-muted-foreground">Started from the "{template?.name || "Discharge summary"}" template. It's kept on the case.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant={status === "DISCONTINUED" ? "destructive" : "default"} disabled={mutation.isPending}>
              {mutation.isPending ? "Closing…" : "Close case"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
