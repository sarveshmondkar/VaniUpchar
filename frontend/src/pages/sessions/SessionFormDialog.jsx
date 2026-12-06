import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sessionsApi } from "@/api/sessions.api";
import { casesApi } from "@/api/cases.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload, toDateInputValue, titleCase } from "@/lib/utils";
import { SESSION_STATUSES, CUE_LEVELS } from "@/constants/modules";
import CasePicker from "@/components/common/CasePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const today = () => toDateInputValue(new Date());
const emptyForm = () => ({ caseId: "", sessionDate: today(), durationMinutes: "", status: "COMPLETED", activitiesDone: "", observations: "", patientResponse: "", homeAssignment: "" });

// Create (case fixed via `caseId` or chosen from the therapist's active cases), edit, or read-only view.
// Local calendar date (the visit's day where the clinic is), not the UTC date.
const localDate = (d) => {
  const date = new Date(d);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// `appointment`: log the session for a booked visit; the visit closes with the session's outcome.
export default function SessionFormDialog({ open, onOpenChange, session, caseId, caseLabel, appointment, readOnly = false }) {
  const [form, setForm] = useState(emptyForm());
  const [caseName, setCaseName] = useState("");
  const [measures, setMeasures] = useState({}); // goalId -> { trials, correct, cueLevel }
  const queryClient = useQueryClient();
  const isEdit = !!session;

  useEffect(() => {
    if (!open) return;
    if (session) {
      setForm({
        caseId: session.caseId,
        sessionDate: toDateInputValue(session.sessionDate),
        durationMinutes: session.durationMinutes ?? "",
        status: session.status,
        activitiesDone: session.activitiesDone || "",
        observations: session.observations || "",
        patientResponse: session.patientResponse || "",
        homeAssignment: session.homeAssignment || "",
      });
      setCaseName(session.case?.caseNumber || "");
      setMeasures(Object.fromEntries((session.measures || []).map((m) => [m.goalId, { trials: m.trials, correct: m.correct, cueLevel: m.cueLevel || "" }])));
    } else {
      setForm({
        ...emptyForm(),
        caseId: caseId || "",
        ...(appointment ? { sessionDate: localDate(appointment.scheduledAt), durationMinutes: appointment.durationMinutes } : {}),
      });
      setCaseName(caseLabel || "");
      setMeasures({});
    }
  }, [open, session, caseId, caseLabel, appointment]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const updateMeasure = (goalId, patch) => setMeasures((m) => ({ ...m, [goalId]: { trials: "", correct: "", cueLevel: "", ...m[goalId], ...patch } }));

  // Goals of the plan this session belongs to (the current approved plan for a new session).
  const { data: progress = [] } = useQuery({
    queryKey: ["case-progress", form.caseId],
    queryFn: () => casesApi.progress(form.caseId),
    enabled: open && !!form.caseId,
  });
  const goals = progress.filter((g) => (session ? g.planId === session.planId : g.isCurrentPlan));
  const showMeasures = goals.length > 0 && (isEdit || form.status === "COMPLETED");

  const buildMeasures = () =>
    goals
      .filter((g) => measures[g.id]?.trials !== "" && measures[g.id]?.trials !== undefined)
      .map((g) => {
        const m = measures[g.id];
        return cleanPayload({ goalId: g.id, trials: Number(m.trials), correct: Number(m.correct || 0), cueLevel: m.cueLevel });
      });

  const mutation = useMutation({
    mutationFn: (payload) => {
      if (isEdit) {
        const { caseId: _c, status: _s, ...editable } = payload; // fixed once logged
        return sessionsApi.update(session.id, editable);
      }
      return sessionsApi.create(payload);
    },
    onSuccess: (saved) => {
      toast.success(isEdit ? "Session updated" : `Session #${saved.sessionNumber} logged`);
      if (saved.reportDue) toast.info("Session threshold reached — a progress report is now due.");
      ["sessions", "session", "cases", "case", "dashboard", "case-progress", "appointments"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.caseId) return toast.error("Please select a case");
    const payload = cleanPayload({ ...form, durationMinutes: form.durationMinutes === "" ? "" : Number(form.durationMinutes) });
    if (showMeasures) payload.measures = buildMeasures(); // on edit this replaces the saved measures
    if (appointment && !isEdit) payload.appointmentId = appointment.id;
    mutation.mutate(payload);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{readOnly ? `Session #${session?.sessionNumber}` : isEdit ? `Edit session #${session.sessionNumber}` : "Log therapy session"}</DialogTitle>
          <DialogDescription>
            {readOnly ? "Session record." : "Sessions can be logged once the supervisor has approved the therapy plan. Only completed sessions count towards the next progress report."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="case-picker">Case <span className="text-destructive">*</span></Label>
            <CasePicker id="case-picker"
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
            <Label htmlFor="sessionDate">Session date <span className="text-destructive">*</span></Label>
            <Input id="sessionDate" type="date" required max={today()} disabled={readOnly} value={form.sessionDate} onChange={(e) => update("sessionDate", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="durationMinutes">Duration (minutes)</Label>
            <Input id="durationMinutes" type="number" min={5} max={240} disabled={readOnly} value={form.durationMinutes} onChange={(e) => update("durationMinutes", e.target.value)} />
          </div>
          {!isEdit && (
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="session-status">Outcome</Label>
              <Select value={form.status} onValueChange={(v) => update("status", v)}>
                <SelectTrigger id="session-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SESSION_STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          )}
          {showMeasures && (
            <div className="sm:col-span-2 space-y-2 rounded-lg border border-border p-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Goal data</p>
                <p className="text-xs text-muted-foreground">Leave trials empty for goals not worked on in this session.</p>
              </div>
              {goals.map((g, i) => {
                const m = measures[g.id] || {};
                const accuracy = m.trials > 0 && m.correct !== "" ? Math.round((Number(m.correct) / Number(m.trials)) * 100) : null;
                return (
                  <div key={g.id} className="grid grid-cols-2 items-end gap-2 rounded-lg bg-muted/50 p-2 sm:grid-cols-12">
                    <p className="col-span-2 text-sm sm:col-span-12">
                      <span className="font-medium">Goal {i + 1}:</span> {g.description}
                      {g.targetPercent != null ? <span className="text-muted-foreground"> (target {g.targetPercent}%)</span> : null}
                    </p>
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor={`trials-${g.id}`} className="text-xs">Trials</Label>
                      <Input id={`trials-${g.id}`} type="number" min={1} max={500} disabled={readOnly} value={m.trials ?? ""} onChange={(e) => updateMeasure(g.id, { trials: e.target.value })} />
                    </div>
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor={`correct-${g.id}`} className="text-xs">Correct</Label>
                      <Input id={`correct-${g.id}`} type="number" min={0} max={m.trials || 500} required={m.trials !== "" && m.trials !== undefined} disabled={readOnly} value={m.correct ?? ""} onChange={(e) => updateMeasure(g.id, { correct: e.target.value })} />
                    </div>
                    <div className="space-y-1 sm:col-span-4">
                      <Label className="text-xs">Cue level</Label>
                      <Select disabled={readOnly} value={m.cueLevel || "NONE"} onValueChange={(v) => updateMeasure(g.id, { cueLevel: v === "NONE" ? "" : v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">Not recorded</SelectItem>
                          {CUE_LEVELS.map((c) => (<SelectItem key={c} value={c}>{titleCase(c)}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-right text-sm font-semibold tabular-nums sm:col-span-2" aria-live="polite">{accuracy !== null ? `${accuracy}%` : "—"}</p>
                  </div>
                );
              })}
            </div>
          )}
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="activitiesDone">Activities done <span className="text-destructive">*</span></Label>
            <Textarea id="activitiesDone" required minLength={3} rows={3} disabled={readOnly} value={form.activitiesDone} onChange={(e) => update("activitiesDone", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="observations">Observations</Label>
            <Textarea id="observations" rows={2} disabled={readOnly} value={form.observations} onChange={(e) => update("observations", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="patientResponse">Patient response</Label>
            <Textarea id="patientResponse" rows={2} disabled={readOnly} value={form.patientResponse} onChange={(e) => update("patientResponse", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="homeAssignment">Home assignment</Label>
            <Textarea id="homeAssignment" rows={2} disabled={readOnly} value={form.homeAssignment} onChange={(e) => update("homeAssignment", e.target.value)} />
          </div>
          <DialogFooter className="sm:col-span-2 mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{readOnly ? "Close" : "Cancel"}</Button>
            {!readOnly && <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Log session"}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
