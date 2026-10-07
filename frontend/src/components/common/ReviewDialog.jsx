import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Supervisor decision form. `approveValue` / `rejectValue` are the API decision codes
// (APPROVED + CHANGES_REQUESTED for plans, APPROVED + RETURNED for reports).
export default function ReviewDialog({
  open,
  onOpenChange,
  title,
  description,
  approveValue = "APPROVED",
  rejectValue,
  rejectLabel,
  loading,
  onSubmit,
}) {
  const [decision, setDecision] = useState(approveValue);
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (open) {
      setDecision(approveValue);
      setRemarks("");
    }
  }, [open, approveValue]);

  const remarksRequired = decision === rejectValue;

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({ decision, ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: approveValue, label: "Approve", tone: "border-success bg-success/10 text-success" },
              { value: rejectValue, label: rejectLabel, tone: "border-warning bg-warning/15 text-warning-foreground" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDecision(opt.value)}
                className={cn(
                  "rounded-lg border-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                  decision === opt.value ? opt.tone : "border-input text-muted-foreground hover:bg-secondary"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks {remarksRequired ? "*" : "(optional)"}</Label>
            <Textarea
              id="remarks"
              rows={4}
              required={remarksRequired}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={remarksRequired ? "Tell the therapist what needs to change…" : "Add feedback for the therapist…"}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : "Submit decision"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
