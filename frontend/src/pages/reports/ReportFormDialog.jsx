import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { reportsApi } from "@/api/reports.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload, titleCase } from "@/lib/utils";
import { REPORT_RECOMMENDATIONS, REPORT_SESSION_THRESHOLD } from "@/constants/modules";
import CasePicker from "@/components/common/CasePicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const emptyForm = { caseId: "", summary: "", goalsProgress: "", recommendation: "" };

export default function ReportFormDialog({ open, onOpenChange, report, caseId, caseLabel, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [caseName, setCaseName] = useState("");
  const queryClient = useQueryClient();
  const isEdit = !!report;

  useEffect(() => {
    if (!open) return;
    if (report) {
      setForm({ caseId: report.caseId, summary: report.summary || "", goalsProgress: report.goalsProgress || "", recommendation: report.recommendation || "" });
      setCaseName(report.case?.caseNumber || "");
    } else {
      setForm({ ...emptyForm, caseId: caseId || "" });
      setCaseName(caseLabel || "");
    }
  }, [open, report, caseId, caseLabel]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (payload) => {
      if (isEdit) {
        const { caseId: _c, ...editable } = payload;
        return reportsApi.update(report.id, editable);
      }
      return reportsApi.create(payload);
    },
    onSuccess: (saved) => {
      toast.success(isEdit ? "Report updated" : `Progress report #${saved.reportNumber} created — review and submit it`);
      ["reports", "report", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.caseId) return toast.error("Please select a case");
    mutation.mutate(cleanPayload(form));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit progress report #${report.reportNumber}` : "New progress report"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Edit the report, then submit it for the supervisor's evaluation." : `Needs at least ${REPORT_SESSION_THRESHOLD} completed sessions since the last report. The session range is filled in automatically.`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Case *</Label>
            <CasePicker
              value={form.caseId}
              label={caseName}
              status="ACTIVE"
              disabled={isEdit || !!caseId}
              onSelect={(c) => {
                update("caseId", c?.id || "");
                setCaseName(c ? `${c.caseNumber} · ${c.patient?.name || ""}` : "");
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="summary">Progress summary *</Label>
            <Textarea id="summary" required minLength={10} rows={5} value={form.summary} onChange={(e) => update("summary", e.target.value)} placeholder="Overall progress, patient response, challenges…" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goalsProgress">Progress against goals</Label>
            <Textarea id="goalsProgress" rows={4} value={form.goalsProgress} onChange={(e) => update("goalsProgress", e.target.value)} placeholder="Goal-by-goal status" />
          </div>
          <div className="space-y-1.5">
            <Label>Recommendation</Label>
            <Select value={form.recommendation || undefined} onValueChange={(v) => update("recommendation", v)}>
              <SelectTrigger><SelectValue placeholder="Select recommendation" /></SelectTrigger>
              <SelectContent>
                {REPORT_RECOMMENDATIONS.map((r) => (<SelectItem key={r} value={r}>{titleCase(r)}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Create report"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
