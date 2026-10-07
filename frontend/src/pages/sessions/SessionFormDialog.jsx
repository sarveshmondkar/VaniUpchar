import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sessionsApi } from "@/api/sessions.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload, toDateInputValue, titleCase } from "@/lib/utils";
import { SESSION_STATUSES } from "@/constants/modules";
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
export default function SessionFormDialog({ open, onOpenChange, session, caseId, caseLabel, readOnly = false }) {
  const [form, setForm] = useState(emptyForm());
  const [caseName, setCaseName] = useState("");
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
    } else {
      setForm({ ...emptyForm(), caseId: caseId || "" });
      setCaseName(caseLabel || "");
    }
  }, [open, session, caseId, caseLabel]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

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
      if (saved.reportDue) toast.info("10 sessions reached — a progress report is now due.");
      ["sessions", "session", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.caseId) return toast.error("Please select a case");
    const payload = cleanPayload({ ...form, durationMinutes: form.durationMinutes === "" ? "" : Number(form.durationMinutes) });
    mutation.mutate(payload);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{readOnly ? `Session #${session?.sessionNumber}` : isEdit ? `Edit session #${session.sessionNumber}` : "Log therapy session"}</DialogTitle>
          <DialogDescription>
            {readOnly ? "Session record." : "Sessions can be logged once the supervisor has approved the therapy plan. Only completed sessions count towards the 10-session progress report."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5">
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
            <Label htmlFor="sessionDate">Session date *</Label>
            <Input id="sessionDate" type="date" required max={today()} disabled={readOnly} value={form.sessionDate} onChange={(e) => update("sessionDate", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="durationMinutes">Duration (minutes)</Label>
            <Input id="durationMinutes" type="number" min={5} max={240} disabled={readOnly} value={form.durationMinutes} onChange={(e) => update("durationMinutes", e.target.value)} />
          </div>
          {!isEdit && (
            <div className="col-span-2 space-y-1.5">
              <Label>Outcome</Label>
              <Select value={form.status} onValueChange={(v) => update("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SESSION_STATUSES.map((s) => (<SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="activitiesDone">Activities done *</Label>
            <Textarea id="activitiesDone" required minLength={3} rows={3} disabled={readOnly} value={form.activitiesDone} onChange={(e) => update("activitiesDone", e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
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
          <DialogFooter className="col-span-2 mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{readOnly ? "Close" : "Cancel"}</Button>
            {!readOnly && <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Log session"}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
