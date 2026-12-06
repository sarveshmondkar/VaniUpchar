import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { plansApi } from "@/api/plans.api";
import { casesApi } from "@/api/cases.api";
import { extractErrorMessage } from "@/lib/apiClient";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import CasePicker from "@/components/common/CasePicker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cleanPayload, titleCase, toDateInputValue } from "@/lib/utils";
import { CUE_LEVELS } from "@/constants/modules";
import { LatestAssessment } from "@/pages/cases/AssessmentView";

const GOAL_TYPES = ["SHORT_TERM", "LONG_TERM"];
const newActivity = () => ({ title: "", description: "", frequency: "" });
const newGoal = () => ({ goalType: "SHORT_TERM", description: "", targetDate: "", baselinePercent: "", targetPercent: "", measurementMethod: "", cueLevel: "", activities: [newActivity()] });
const toPercent = (v) => (v === "" || v === null || v === undefined ? "" : Number(v));

export default function PlanEditor({ open, onOpenChange, initialCaseId }) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isModal = typeof onOpenChange === "function";
  // The dialog only creates plans; on a case page the route `:id` is the case, not a plan.
  const isEdit = !isModal && !!id;

  const [caseId, setCaseId] = useState(initialCaseId || searchParams.get("caseId") || "");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [goals, setGoals] = useState([newGoal()]);
  // Page mode only (the dialog version is guarded by DialogContent): warn before leaving with unsaved edits.
  // shortcut: sidebar links inside the app aren't intercepted (HashRouter has no navigation blocker); only Back and closing the tab are.
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (isModal || !dirty) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isModal, dirty]);

  useEffect(() => {
    if (!isModal || !open) return;
    setCaseId(initialCaseId || "");
    setTitle("");
    setSummary("");
    setGoals([newGoal()]);
  }, [initialCaseId, isModal, open]);

  const { data: existing, isLoading } = useQuery({ queryKey: ["plan", id], queryFn: () => plansApi.get(id), enabled: isEdit });
  const { data: caseRecord } = useQuery({ queryKey: ["case", caseId], queryFn: () => casesApi.get(caseId), enabled: !!caseId && !isEdit });

  useEffect(() => {
    if (!existing) return;
    setCaseId(existing.caseId);
    setTitle(existing.title || "");
    setSummary(existing.summary || "");
    setGoals(
      existing.goals.map((g) => ({
        goalType: g.goalType,
        description: g.description,
        targetDate: toDateInputValue(g.targetDate),
        baselinePercent: g.baselinePercent ?? "",
        targetPercent: g.targetPercent ?? "",
        measurementMethod: g.measurementMethod || "",
        cueLevel: g.cueLevel || "",
        activities: g.activities.map((a) => ({ title: a.title, description: a.description || "", frequency: a.frequency || "" })),
      }))
    );
  }, [existing]);

  const updateGoal = (gi, patch) => setGoals((gs) => gs.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const updateActivity = (gi, ai, patch) =>
    setGoals((gs) => gs.map((g, i) => (i === gi ? { ...g, activities: g.activities.map((a, j) => (j === ai ? { ...a, ...patch } : a)) } : g)));

  const buildGoals = () =>
    goals.map((g) => ({
      ...cleanPayload({ ...g, baselinePercent: toPercent(g.baselinePercent), targetPercent: toPercent(g.targetPercent), activities: undefined }),
      activities: g.activities.map((a) => cleanPayload(a)),
    }));

  const refresh = () => ["plans", "plan", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));

  const saveMutation = useMutation({
    mutationFn: async ({ submit }) => {
      const base = { ...(title.trim() ? { title: title.trim() } : {}), ...(summary.trim() ? { summary: summary.trim() } : {}), goals: buildGoals() };
      const saved = isEdit ? await plansApi.update(id, base) : await plansApi.create({ caseId, ...base });
      if (submit) {
        try {
          await plansApi.submit(saved.id);
        } catch (err) {
          err.savedPlanId = saved.id; // the draft exists — don't lose it
          throw err;
        }
      }
      return { saved, submit };
    },
    onSuccess: ({ saved, submit }) => {
      setDirty(false);
      toast.success(submit ? "Plan submitted for supervisor review" : "Plan saved as draft");
      refresh();
      if (isModal) onOpenChange(false);
      navigate(`/plans/${saved.id}`, { replace: true });
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err));
      if (err.savedPlanId) {
        refresh();
        if (isModal) onOpenChange(false);
        navigate(`/plans/${err.savedPlanId}`, { replace: true });
      }
    },
  });

  function handleSubmit(e, submit) {
    e.preventDefault();
    if (!caseId) return toast.error("Please select a case");
    saveMutation.mutate({ submit });
  }

  if (isEdit && isLoading) return <Loader />;

  const form = (
    <form className={isModal ? "space-y-4" : "max-w-4xl"} onSubmit={(e) => handleSubmit(e, false)} onInput={() => setDirty(true)}>
      {!isModal && (
        <>
          <PageHeader
            back={{ label: "Back", onClick: () => (!dirty || window.confirm("Discard your unsaved changes to this plan?")) && navigate(-1) }}
            title={`Edit plan v${existing?.version ?? ""}`}
            description="Define goals and the activities that will be used to reach them"
          />
        </>
      )}

      <Card className="mb-4">
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="case-picker">Case <span className="text-destructive">*</span></Label>
            <CasePicker id="case-picker"
              value={caseId}
              label={isEdit ? existing?.case?.caseNumber : caseRecord ? `${caseRecord.caseNumber} · ${caseRecord.patient?.name}` : ""}
              status="ALLOCATED,ACTIVE"
              disabled={isEdit || !!(initialCaseId || searchParams.get("caseId"))}
              onSelect={(c) => setCaseId(c?.id || "")}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="title">Plan title</Label>
            <Input id="title" maxLength={200} placeholder="e.g. Articulation therapy — /r/ and /s/ sounds" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="summary">Summary</Label>
            <Textarea id="summary" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Baseline findings and overall approach" />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <LatestAssessment caseId={caseId} />
        {goals.map((goal, gi) => (
          <Card key={gi}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded bg-muted font-mono text-[11px] font-normal text-muted-foreground">G{gi + 1}</span> Goal {gi + 1}</CardTitle>
              {goals.length > 1 && (
                <Button type="button" variant="dangerGhost" size="sm" onClick={() => setGoals((gs) => gs.filter((_, i) => i !== gi))}>
                  <Trash2 className="h-4 w-4" /> Remove goal
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`goal-${gi}-type`}>Type</Label>
                  <Select value={goal.goalType} onValueChange={(v) => updateGoal(gi, { goalType: v })}>
                    <SelectTrigger id={`goal-${gi}-type`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GOAL_TYPES.map((t) => (<SelectItem key={t} value={t}>{titleCase(t)}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`goal-${gi}-date`}>Target date</Label>
                  <Input id={`goal-${gi}-date`} type="date" value={goal.targetDate} onChange={(e) => updateGoal(gi, { targetDate: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`goal-${gi}-description`}>Goal description <span className="text-destructive">*</span></Label>
                <Textarea id={`goal-${gi}-description`} required minLength={3} rows={2} value={goal.description} onChange={(e) => updateGoal(gi, { description: e.target.value })} placeholder="What should the patient be able to do?" />
              </div>

              <div className="grid gap-4 rounded-xl border border-border p-3 sm:grid-cols-4">
                <p className="text-xs font-medium text-muted-foreground sm:col-span-4">How progress is measured (optional)</p>
                <div className="space-y-1.5">
                  <Label htmlFor={`baseline-${gi}`}>Baseline %</Label>
                  <Input id={`baseline-${gi}`} type="number" min={0} max={100} placeholder="e.g. 30" value={goal.baselinePercent} onChange={(e) => updateGoal(gi, { baselinePercent: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`target-${gi}`}>Target %</Label>
                  <Input id={`target-${gi}`} type="number" min={0} max={100} placeholder="e.g. 80" value={goal.targetPercent} onChange={(e) => updateGoal(gi, { targetPercent: e.target.value })} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`goal-${gi}-cue`}>Cue level for target</Label>
                  <Select value={goal.cueLevel || "NONE"} onValueChange={(v) => updateGoal(gi, { cueLevel: v === "NONE" ? "" : v })}>
                    <SelectTrigger id={`goal-${gi}-cue`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Not specified</SelectItem>
                      {CUE_LEVELS.map((c) => (<SelectItem key={c} value={c}>{titleCase(c)}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-4">
                  <Label htmlFor={`method-${gi}`}>Measurement method</Label>
                  <Input id={`method-${gi}`} maxLength={300} placeholder="e.g. % correct /s/ productions in 10 word-level trials" value={goal.measurementMethod} onChange={(e) => updateGoal(gi, { measurementMethod: e.target.value })} />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
                <p className="text-xs font-medium text-muted-foreground">Activities</p>
                {goal.activities.map((a, ai) => (
                  <div key={ai} className="grid gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-6">
                    <Input required minLength={2} className="sm:col-span-3" placeholder="Activity title *" value={a.title} onChange={(e) => updateActivity(gi, ai, { title: e.target.value })} />
                    <Input className="sm:col-span-2" placeholder="Frequency (e.g. 3x/week)" value={a.frequency} onChange={(e) => updateActivity(gi, ai, { frequency: e.target.value })} />
                    <div className="flex justify-end">
                      {goal.activities.length > 1 && (
                        <Button type="button" variant="dangerGhost" size="icon" aria-label="Remove activity" onClick={() => updateGoal(gi, { activities: goal.activities.filter((_, j) => j !== ai) })}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <Textarea rows={2} className="sm:col-span-6" placeholder="How the activity is carried out (optional)" value={a.description} onChange={(e) => updateActivity(gi, ai, { description: e.target.value })} />
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => updateGoal(gi, { activities: [...goal.activities, newActivity()] })}>
                  <Plus className="h-4 w-4" /> Add activity
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={() => setGoals((gs) => [...gs, newGoal()])}>
          <Plus className="h-4 w-4" /> Add goal
        </Button>
        <div className="flex gap-2">
          <Button type="submit" variant="outline" disabled={saveMutation.isPending}>Save draft</Button>
          <Button type="button" disabled={saveMutation.isPending} onClick={(e) => e.currentTarget.form.reportValidity() && handleSubmit(e, true)}>
            Save &amp; submit for review
          </Button>
        </div>
      </div>
    </form>
  );

  if (isModal) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>New therapy plan</DialogTitle>
            <DialogDescription>Define goals and the activities that will be used to reach them.</DialogDescription>
          </DialogHeader>
          {form}
        </DialogContent>
      </Dialog>
    );
  }

  return form;
}
