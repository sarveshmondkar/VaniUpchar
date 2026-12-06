import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { appointmentsApi } from "@/api/appointments.api";
import { extractErrorMessage } from "@/lib/apiClient";
import CasePicker from "@/components/common/CasePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// <input type="datetime-local"> works in local time: "YYYY-MM-DDTHH:mm".
const toLocalInput = (d) => {
  const date = new Date(d);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const nextHour = () => {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return toLocalInput(d);
};

// Book a visit (optionally weekly), or reschedule / edit one (`appointment`). `initialAt`: start time picked on the grid.
// `caseId` + `caseLabel`: book for this case (from the case page).
export default function AppointmentFormDialog({ open, onOpenChange, appointment, initialAt, caseId: presetCaseId, caseLabel: presetCaseLabel }) {
  const isEdit = !!appointment;
  const [caseId, setCaseId] = useState("");
  const [caseName, setCaseName] = useState("");
  const [scheduledAt, setScheduledAt] = useState(nextHour());
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [notes, setNotes] = useState("");
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    setCaseId(appointment?.caseId || presetCaseId || "");
    setCaseName(appointment ? `${appointment.case.caseNumber} · ${appointment.case.patient.name}` : presetCaseLabel || "");
    setScheduledAt(appointment ? toLocalInput(appointment.scheduledAt) : initialAt ? toLocalInput(initialAt) : nextHour());
    setRepeatWeeks(1);
    setDurationMinutes(appointment?.durationMinutes ?? 45);
    setNotes(appointment?.notes || "");
  }, [open, appointment, initialAt, presetCaseId, presetCaseLabel]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = { scheduledAt: new Date(scheduledAt).toISOString(), durationMinutes: Number(durationMinutes), ...(notes.trim() ? { notes: notes.trim() } : {}) };
      return isEdit
        ? appointmentsApi.update(appointment.id, payload)
        : appointmentsApi.create({ caseId, ...payload, ...(Number(repeatWeeks) > 1 ? { repeatWeeks: Number(repeatWeeks) } : {}) });
    },
    onSuccess: (saved) => {
      toast.success(isEdit ? "Appointment updated" : saved.seriesCount > 1 ? `${saved.seriesCount} weekly appointments booked` : "Appointment booked");
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      onOpenChange(false);
    },
    // A refused weekly series lists the clashing dates.
    onError: (err) => {
      const clashes = err?.response?.data?.details;
      toast.error(extractErrorMessage(err), Array.isArray(clashes) ? { description: <ul>{clashes.map((c) => <li key={c.label}>{c.label}: {c.problem}</li>)}</ul>, duration: 10000 } : undefined);
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!caseId) return toast.error("Please select a case");
    mutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Reschedule appointment" : "Book appointment"}</DialogTitle>
          <DialogDescription>The visit is booked with the case's therapist, who gets a reminder 24 hours before.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="case-picker">Case <span className="text-destructive">*</span></Label>
            <CasePicker id="case-picker"
              value={caseId}
              label={caseName}
              status="ALLOCATED,ACTIVE"
              disabled={isEdit || !!presetCaseId}
              onSelect={(c) => {
                setCaseId(c?.id || "");
                setCaseName(c ? `${c.caseNumber} · ${c.patient?.name || ""}` : "");
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scheduledAt">Date and time <span className="text-destructive">*</span></Label>
            <Input id="scheduledAt" type="datetime-local" required min={toLocalInput(new Date())} value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="duration">Duration (minutes)</Label>
            <Input id="duration" type="number" min={10} max={240} required value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
          </div>
          {!isEdit && (
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="repeatWeeks">Visits (weekly, same time)</Label>
              <Input id="repeatWeeks" type="number" min={1} max={26} required value={repeatWeeks} onChange={(e) => setRepeatWeeks(e.target.value)} />
              <p className="text-xs text-muted-foreground">1 = a single visit. More books the same slot every week; if any week clashes, nothing is booked.</p>
            </div>
          )}
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="apptNotes">Notes</Label>
            <Textarea id="apptNotes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Room, teletherapy link, what to bring" />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save" : "Book"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
