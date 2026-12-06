import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { casesApi } from "@/api/cases.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { toDateInputValue } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const HEARING_SCREEN_LABELS = { PASS: "Pass", REFER: "Refer (needs audiology)", NOT_DONE: "Not done" };
const blankTest = () => ({ name: "", score: "", interpretation: "" });
const empty = () => ({ assessedAt: toDateInputValue(new Date()), kind: "INITIAL", caseHistory: "", oralMotor: "", hearingScreen: "", tests: [], impressions: "", recommendations: "" });

// Record (or correct) an initial assessment or re-assessment for a case.
export default function AssessmentFormDialog({ open, onOpenChange, caseId, assessment, hasAssessments }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const isEdit = !!assessment;

  useEffect(() => {
    if (!open) return;
    setForm(
      assessment
        ? { ...empty(), ...assessment, assessedAt: toDateInputValue(assessment.assessedAt), hearingScreen: assessment.hearingScreen || "", tests: assessment.tests || [] }
        : { ...empty(), kind: hasAssessments ? "REASSESSMENT" : "INITIAL" },
    );
  }, [open, assessment, hasAssessments]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const updateTest = (i, patch) => setForm((f) => ({ ...f, tests: f.tests.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));

  const mutation = useMutation({
    mutationFn: () => {
      const optional = (v) => (v?.trim() ? v.trim() : undefined);
      const payload = {
        assessedAt: form.assessedAt,
        kind: form.kind,
        impressions: form.impressions.trim(),
        caseHistory: optional(form.caseHistory),
        oralMotor: optional(form.oralMotor),
        recommendations: optional(form.recommendations),
        ...(form.hearingScreen ? { hearingScreen: form.hearingScreen } : {}),
        tests: form.tests.filter((t) => t.name.trim()).map((t) => ({ name: t.name.trim(), score: optional(t.score), interpretation: optional(t.interpretation) })),
      };
      return isEdit ? casesApi.updateAssessment(caseId, assessment.id, payload) : casesApi.createAssessment(caseId, payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? "Assessment updated" : "Assessment recorded");
      queryClient.invalidateQueries({ queryKey: ["assessments", caseId] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit assessment" : "Record assessment"}</DialogTitle>
          <DialogDescription>The findings that the diagnosis and the goal baselines in the therapy plan are based on.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="assessedAt">Assessment date <span className="text-destructive">*</span></Label>
            <Input id="assessedAt" type="date" required max={toDateInputValue(new Date())} value={form.assessedAt} onChange={(e) => update("assessedAt", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="assessmentKind">Type</Label>
            <Select value={form.kind} onValueChange={(v) => update("kind", v)}>
              <SelectTrigger id="assessmentKind"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="INITIAL">Initial assessment</SelectItem>
                <SelectItem value="REASSESSMENT">Re-assessment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="caseHistory">Case history</Label>
            <Textarea id="caseHistory" rows={3} maxLength={5000} placeholder="Presenting concerns in the family's words, onset, previous therapy" value={form.caseHistory} onChange={(e) => update("caseHistory", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="oralMotor">Oral-motor and structural examination</Label>
            <Textarea id="oralMotor" rows={2} maxLength={3000} value={form.oralMotor} onChange={(e) => update("oralMotor", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hearingScreen">Hearing screen</Label>
            <Select value={form.hearingScreen || undefined} onValueChange={(v) => update("hearingScreen", v)}>
              <SelectTrigger id="hearingScreen"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {Object.entries(HEARING_SCREEN_LABELS).map(([value, label]) => (<SelectItem key={value} value={value}>{label}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>

          <fieldset className="sm:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-medium">Standardised tests</legend>
              <Button type="button" variant="outline" size="sm" disabled={form.tests.length >= 20} onClick={() => update("tests", [...form.tests, blankTest()])}>
                <Plus className="h-4 w-4" /> Add test
              </Button>
            </div>
            {form.tests.length === 0 ? <p className="text-sm text-muted-foreground">No tests added.</p> : null}
            {form.tests.map((t, i) => (
              <div key={i} className="grid grid-cols-[1fr_7rem_1fr_auto] items-center gap-2">
                <Input aria-label={`Test ${i + 1} name`} placeholder="Test, e.g. REEL-3" required maxLength={150} value={t.name} onChange={(e) => updateTest(i, { name: e.target.value })} />
                <Input aria-label={`Test ${i + 1} score`} placeholder="Score" maxLength={100} value={t.score || ""} onChange={(e) => updateTest(i, { score: e.target.value })} />
                <Input aria-label={`Test ${i + 1} interpretation`} placeholder="Interpretation" maxLength={500} value={t.interpretation || ""} onChange={(e) => updateTest(i, { interpretation: e.target.value })} />
                <Button type="button" variant="dangerGhost" size="icon" aria-label={`Remove test ${i + 1}`} onClick={() => update("tests", form.tests.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </fieldset>

          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="impressions">Clinical impression <span className="text-destructive">*</span></Label>
            <Textarea id="impressions" rows={3} required minLength={3} maxLength={5000} placeholder="Working diagnosis and severity" value={form.impressions} onChange={(e) => update("impressions", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="recommendations">Recommendations</Label>
            <Textarea id="recommendations" rows={2} maxLength={3000} placeholder="Therapy frequency, referrals (audiology, ENT, psychology)" value={form.recommendations} onChange={(e) => update("recommendations", e.target.value)} />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Record assessment"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
