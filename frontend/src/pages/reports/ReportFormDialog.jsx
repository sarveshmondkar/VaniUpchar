import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText } from "lucide-react";
import { reportsApi } from "@/api/reports.api";
import { getReportTemplates, renderReportTemplate } from "@/api/reportTemplates.api";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload, titleCase } from "@/lib/utils";
import { REPORT_RECOMMENDATIONS } from "@/constants/modules";
import { useInstituteRules } from "@/hooks/useInstituteRules";
import CasePicker from "@/components/common/CasePicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const emptyForm = { caseId: "", summary: "", goalsProgress: "", recommendation: "" };

// `reportTemplate` (optional): a template chosen on the Report Templates page; it is applied as soon as a case is selected.
export default function ReportFormDialog({ open, onOpenChange, report, caseId, caseLabel, onSaved, reportTemplate }) {
  const [form, setForm] = useState(emptyForm);
  const [caseName, setCaseName] = useState("");
  const queryClient = useQueryClient();
  const isEdit = !!report;
  const { can } = usePermission();
  const { reportSessionThreshold } = useInstituteRules();
  const [templateId, setTemplateId] = useState("");
  const canUseTemplates = !isEdit && can(MODULES.REPORT_TEMPLATES, "view");

  const { data: templatesResponse } = useQuery({
    queryKey: ["report-templates", "PROGRESS"],
    queryFn: () => getReportTemplates({ reportType: "PROGRESS" }),
    enabled: open && canUseTemplates,
  });
  const templates = templatesResponse?.data?.items || [];

  const applyMutation = useMutation({
    mutationFn: ({ id, forCaseId }) => renderReportTemplate(id, forCaseId),
    onSuccess: (r) => {
      setForm((f) => ({ ...f, summary: r.summary || f.summary, goalsProgress: r.goalsProgress || f.goalsProgress }));
      toast.success("Template applied — review and edit the text");
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function applyTemplate(id, forCaseId = form.caseId) {
    setTemplateId(id);
    if (!forCaseId) return toast.message("Select a case — the template is filled in from it");
    applyMutation.mutate({ id, forCaseId });
  }

  useEffect(() => {
    if (!open) return;
    setTemplateId(reportTemplate?.id || "");
    if (report) {
      setForm({ caseId: report.caseId, summary: report.summary || "", goalsProgress: report.goalsProgress || "", recommendation: report.recommendation || "" });
      setCaseName(report.case?.caseNumber || "");
    } else {
      setForm({ ...emptyForm, caseId: caseId || "" });
      setCaseName(caseLabel || "");
    }
  }, [open, report, caseId, caseLabel, reportTemplate]);

  // Template picked on the templates page: apply once the case is known.
  useEffect(() => {
    if (open && reportTemplate && form.caseId && !isEdit) applyMutation.mutate({ id: reportTemplate.id, forCaseId: form.caseId });
  }, [open, reportTemplate?.id, form.caseId]); // eslint-disable-line react-hooks/exhaustive-deps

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
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit progress report #${report.reportNumber}` : "New progress report"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Edit the report, then submit it for the supervisor's evaluation." : `Needs at least ${reportSessionThreshold} completed sessions since the last report. The session range is filled in automatically.`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="case-picker">Case <span className="text-destructive">*</span></Label>
            <CasePicker id="case-picker"
              value={form.caseId}
              label={caseName}
              status="ACTIVE"
              disabled={isEdit || !!caseId}
              onSelect={(c) => {
                update("caseId", c?.id || "");
                setCaseName(c ? `${c.caseNumber} · ${c.patient?.name || ""}` : "");
                if (c && templateId && !reportTemplate) applyMutation.mutate({ id: templateId, forCaseId: c.id });
              }}
            />
          </div>
          {canUseTemplates && templates.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-dashed border-border bg-muted/50 p-3">
              <Label className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" /> Start from a template</Label>
              <Select value={templateId || undefined} onValueChange={(id) => applyTemplate(id)} disabled={applyMutation.isPending}>
                <SelectTrigger><SelectValue placeholder="Choose a template (optional)" /></SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (<SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Fills the fields below from the case and replaces text already typed.</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="summary">Progress summary <span className="text-destructive">*</span></Label>
            <Textarea id="summary" required minLength={10} rows={5} value={form.summary} onChange={(e) => update("summary", e.target.value)} placeholder="Overall progress, patient response, challenges…" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goalsProgress">Progress against goals</Label>
            <Textarea id="goalsProgress" rows={4} value={form.goalsProgress} onChange={(e) => update("goalsProgress", e.target.value)} placeholder={isEdit ? "Goal-by-goal status" : "Leave blank to start from the recorded goal data"} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-recommendation">Recommendation</Label>
            <Select value={form.recommendation || undefined} onValueChange={(v) => update("recommendation", v)}>
              <SelectTrigger id="report-recommendation"><SelectValue placeholder="Select recommendation" /></SelectTrigger>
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