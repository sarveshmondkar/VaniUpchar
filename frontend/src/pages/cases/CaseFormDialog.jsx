import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { casesApi } from "@/api/cases.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload } from "@/lib/utils";
import MasterSelect from "@/components/common/MasterSelect";
import PatientPicker from "@/components/common/PatientPicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const emptyForm = { patientId: "", chiefComplaint: "", diagnosis: "", caseType: "", priority: "MEDIUM" };

export default function CaseFormDialog({ open, onOpenChange, caseRecord, initialValues = {}, patientLabel, lockPatient = false, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [patientName, setPatientName] = useState("");
  const queryClient = useQueryClient();
  const isEdit = !!caseRecord;

  useEffect(() => {
    if (!open) return;
    if (caseRecord) {
      setForm({
        ...emptyForm,
        patientId: caseRecord.patientId || caseRecord.patient?.id || "",
        chiefComplaint: caseRecord.chiefComplaint || "",
        diagnosis: caseRecord.diagnosis || "",
        caseType: caseRecord.caseType || "",
        priority: caseRecord.priority || "MEDIUM",
      });
      setPatientName(caseRecord.patient?.name || "");
    } else {
      setForm({ ...emptyForm, ...initialValues });
      setPatientName(patientLabel || "");
    }
  }, [caseRecord, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (payload) => {
      if (isEdit) {
        const { patientId, ...editable } = payload; // patient can't change after registration
        return casesApi.update(caseRecord.id, editable);
      }
      return casesApi.create(payload);
    },
    onSuccess: (saved) => {
      toast.success(isEdit ? "Case updated" : `Case registered (${saved.caseNumber})`);
      ["cases", "case", "patient", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.patientId) return toast.error("Please select a patient");
    mutation.mutate(cleanPayload(form));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit case" : "Register case"}</DialogTitle>
          <DialogDescription>{isEdit ? "Update the clinical details of this case." : "A case number (CS-2026-0001…) is generated automatically. Allocate it to a therapist afterwards."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="patient-picker">Patient <span className="text-destructive">*</span></Label>
            <PatientPicker id="patient-picker"
              value={form.patientId}
              label={patientName}
              disabled={isEdit || lockPatient}
              onSelect={(p) => {
                update("patientId", p?.id || "");
                setPatientName(p?.name || "");
              }}
            />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="chiefComplaint">Chief complaint <span className="text-destructive">*</span></Label>
            <Textarea id="chiefComplaint" required minLength={3} rows={3} value={form.chiefComplaint} onChange={(e) => update("chiefComplaint", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="diagnosis">Provisional diagnosis</Label>
            <Textarea id="diagnosis" rows={2} value={form.diagnosis} onChange={(e) => update("diagnosis", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="case-type">Case type</Label>
            <MasterSelect id="case-type" code="DISORDER_TYPE" value={form.caseType} onChange={(v) => update("caseType", v)} placeholder="Select type" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="case-priority">Priority</Label>
            <MasterSelect id="case-priority" code="PRIORITY" value={form.priority} onChange={(v) => update("priority", v)} />
          </div>
          <DialogFooter className="sm:col-span-2 mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Register case"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}