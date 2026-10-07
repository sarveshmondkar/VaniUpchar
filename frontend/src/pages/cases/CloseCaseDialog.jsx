import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { casesApi } from "@/api/cases.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "IMPROVED", label: "Completely improved", hint: "Therapy goals achieved (needs an active case).", tone: "border-success bg-success/10 text-success" },
  { value: "DISCONTINUED", label: "Discontinued", hint: "Stopped for another reason — a reason is required.", tone: "border-destructive bg-destructive/10 text-destructive" },
];

export default function CloseCaseDialog({ open, onOpenChange, caseRecord }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("IMPROVED");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setStatus(caseRecord?.status === "ACTIVE" ? "IMPROVED" : "DISCONTINUED");
      setReason("");
    }
  }, [open, caseRecord]);

  const mutation = useMutation({
    mutationFn: (payload) => casesApi.close(caseRecord.id, payload),
    onSuccess: (updated) => {
      toast.success(`Case marked ${updated.status.toLowerCase()}`);
      ["cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    mutation.mutate({ status, ...(reason.trim() ? { reason: reason.trim() } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Close case {caseRecord?.caseNumber}</DialogTitle>
          <DialogDescription>Closing ends the therapy cycle. This can't be undone.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            {OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatus(opt.value)}
                className={cn("rounded-lg border-2 px-4 py-3 text-left transition-colors", status === opt.value ? opt.tone : "border-input hover:bg-secondary")}
              >
                <span className="block text-sm font-semibold">{opt.label}</span>
                <span className="block text-xs text-muted-foreground">{opt.hint}</span>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason {status === "DISCONTINUED" ? "*" : "(optional)"}</Label>
            <Textarea id="reason" rows={3} required={status === "DISCONTINUED"} minLength={status === "DISCONTINUED" ? 3 : undefined} value={reason} onChange={(e) => setReason(e.target.value)} />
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
