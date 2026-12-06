import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, Undo2 } from "lucide-react";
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
          <div role="radiogroup" aria-label="Decision" className="grid grid-cols-2 gap-2">
            {[
              { value: approveValue, label: "Approve", icon: Check, tone: "border-success bg-success/5 text-success" },
              { value: rejectValue, label: rejectLabel, icon: Undo2, tone: "border-warning bg-warning/5 text-warning" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={decision === opt.value}
                onClick={() => setDecision(opt.value)}
                className={cn(
                  "flex h-10 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  decision === opt.value ? opt.tone : "border-input text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <opt.icon className="h-4 w-4" />
                {opt.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks {remarksRequired ? <span className="text-destructive">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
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
