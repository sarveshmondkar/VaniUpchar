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

// Book a visit, or reschedule / edit one (`appointment`).
export default function AppointmentFormDialog({ open, onOpenChange, appointment }) {
  const isEdit = !!appointment;
  const [caseId, setCaseId] = useState("");
  const [caseName, setCaseName] = useState("");
  const [scheduledAt, setScheduledAt] = useState(nextHour());
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [notes, setNotes] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    setCaseId(appointment?.caseId || "");
    setCaseName(appointment ? `${appointment.case.caseNumber} · ${appointment.case.patient.name}` : "");
    setScheduledAt(appointment ? toLocalInput(appointment.scheduledAt) : nextHour());
    setDurationMinutes(appointment?.durationMinutes ?? 45);
    setNotes(appointment?.notes || "");
  }, [open, appointment]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = { scheduledAt: new Date(scheduledAt).toISOString(), durationMinutes: Number(durationMinutes), ...(notes.trim() ? { notes: notes.trim() } : {}) };
      return isEdit ? appointmentsApi.update(appointment.id, payload) : appointmentsApi.create({ caseId, ...payload });
    },
    onSuccess: () => {
      toast.success(isEdit ? "Appointment updated" : "Appointment booked");
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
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
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5">
            <Label>Case *</Label>
            <CasePicker
              value={caseId}
              label={caseName}
              status="ALLOCATED,ACTIVE"
              disabled={isEdit}
              onSelect={(c) => {
                setCaseId(c?.id || "");
                setCaseName(c ? `${c.caseNumber} · ${c.patient?.name || ""}` : "");
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scheduledAt">Date and time *</Label>
            <Input id="scheduledAt" type="datetime-local" required min={toLocalInput(new Date())} value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="duration">Duration (minutes)</Label>
            <Input id="duration" type="number" min={10} max={240} required value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="apptNotes">Notes</Label>
            <Textarea id="apptNotes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Room, teletherapy link, what to bring" />
          </div>
          <DialogFooter className="col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save" : "Book"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
