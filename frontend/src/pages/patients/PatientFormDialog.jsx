import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { patientsApi } from "@/api/patients.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload, formatDate, toDateInputValue, titleCase } from "@/lib/utils";
import { GENDERS, HEARING_STATUSES } from "@/constants/modules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import MasterDatalist from "@/components/common/MasterDatalist";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const FIELDS = [
  "name", "dateOfBirth", "gender", "phone", "guardianName", "guardianPhone", "addressLine", "city", "preferredLanguage", "referredBy", "notes",
  "medicalHistory", "developmentalHistory", "hearingStatus", "precautions", "consentGivenBy",
];
const emptyForm = Object.fromEntries(FIELDS.map((f) => [f, ""]));

export default function PatientFormDialog({ open, onOpenChange, patient, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  // Existing patients the server thinks this might be; registering then needs an explicit "Register anyway".
  const [duplicates, setDuplicates] = useState(null);
  const queryClient = useQueryClient();
  const isEdit = !!patient;

  useEffect(() => {
    if (!open) return;
    setDuplicates(null);
    if (patient) {
      setForm({ ...emptyForm, ...Object.fromEntries(FIELDS.map((f) => [f, patient[f] ?? ""])), dateOfBirth: toDateInputValue(patient.dateOfBirth) });
    } else {
      setForm(emptyForm);
    }
  }, [patient, open]);

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDuplicates(null);
  };

  const mutation = useMutation({
    mutationFn: (payload) => (isEdit ? patientsApi.update(patient.id, payload) : patientsApi.create(payload)),
    onSuccess: (saved) => {
      toast.success(isEdit ? "Patient updated" : `Patient registered (${saved.patientCode})`);
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["patient"] });
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (err) => {
      const found = err?.response?.data?.details?.duplicates;
      if (found?.length) return setDuplicates(found);
      toast.error(extractErrorMessage(err));
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    // Clearing "Consent given by" on an existing patient withdraws the recorded consent.
    const withdrawConsent = isEdit && patient.consentGivenBy && !form.consentGivenBy.trim();
    mutation.mutate({ ...cleanPayload(form), ...(withdrawConsent ? { consentGivenBy: null } : {}), ...(duplicates ? { confirmDuplicate: true } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit patient" : "Register patient"}</DialogTitle>
          <DialogDescription>{isEdit ? "Update this patient's details." : "A patient code (PT-0001…) is generated automatically."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="name">Full name <span className="text-destructive">*</span></Label>
            <Input id="name" required minLength={2} value={form.name} onChange={(e) => update("name", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dateOfBirth">Date of birth</Label>
            <Input id="dateOfBirth" type="date" max={toDateInputValue(new Date())} value={form.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="patient-gender">Gender</Label>
            <Select value={form.gender || undefined} onValueChange={(v) => update("gender", v)}>
              <SelectTrigger id="patient-gender">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {GENDERS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {titleCase(g)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guardianName">Guardian name</Label>
            <Input id="guardianName" value={form.guardianName} onChange={(e) => update("guardianName", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guardianPhone">Guardian phone</Label>
            <Input id="guardianPhone" minLength={7} maxLength={20} value={form.guardianPhone} onChange={(e) => update("guardianPhone", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Patient phone</Label>
            <Input id="phone" minLength={7} maxLength={20} value={form.phone} onChange={(e) => update("phone", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <MasterDatalist id="dl-language" code="LANGUAGE" />
            <MasterDatalist id="dl-referral" code="REFERRAL_SOURCE" />
            <Label htmlFor="preferredLanguage">Preferred language</Label>
            <Input id="preferredLanguage" list="dl-language" placeholder="e.g. Marathi" value={form.preferredLanguage} onChange={(e) => update("preferredLanguage", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="addressLine">Address</Label>
            <Input id="addressLine" value={form.addressLine} onChange={(e) => update("addressLine", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <Input id="city" value={form.city} onChange={(e) => update("city", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="referredBy">Referred by</Label>
            <Input id="referredBy" list="dl-referral" value={form.referredBy} onChange={(e) => update("referredBy", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={3} value={form.notes} onChange={(e) => update("notes", e.target.value)} />
          </div>
          <p className="sm:col-span-2 mt-2 border-t border-border pt-4 text-sm font-semibold">Clinical background</p>
          <div className="space-y-1.5">
            <Label htmlFor="hearingStatus">Hearing</Label>
            <Select value={form.hearingStatus || undefined} onValueChange={(v) => update("hearingStatus", v)}>
              <SelectTrigger id="hearingStatus"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {HEARING_STATUSES.map((h) => (<SelectItem key={h} value={h}>{titleCase(h)}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="precautions">Precautions</Label>
            <Textarea id="precautions" rows={2} maxLength={2000} placeholder="Allergies, seizures, swallowing risk, behaviour support…" value={form.precautions} onChange={(e) => update("precautions", e.target.value)} />
            <p className="text-xs text-muted-foreground">Shown at the top of every case for this patient.</p>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="medicalHistory">Medical history</Label>
            <Textarea id="medicalHistory" rows={2} maxLength={5000} placeholder="Conditions, surgeries, medication, ENT or neurology findings" value={form.medicalHistory} onChange={(e) => update("medicalHistory", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="developmentalHistory">Developmental history</Label>
            <Textarea id="developmentalHistory" rows={2} maxLength={5000} placeholder="Birth history, milestones, speech and language onset" value={form.developmentalHistory} onChange={(e) => update("developmentalHistory", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="consentGivenBy">Consent given by</Label>
            <Input id="consentGivenBy" maxLength={150} placeholder="Name of the patient or guardian who consented" value={form.consentGivenBy} onChange={(e) => update("consentGivenBy", e.target.value)} />
            <p className="text-xs text-muted-foreground">Fill in once consent to therapy and to keeping these records has been given. The date is recorded automatically; clear it if consent is withdrawn.</p>
          </div>
          {duplicates ? (
            <div role="alert" className="sm:col-span-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-warning" /> This patient may already be registered
              </p>
              <ul className="mt-2 space-y-1">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <Link to={`/patients/${d.id}`} onClick={() => onOpenChange(false)} className="font-medium text-primary hover:underline">
                      {d.patientCode} · {d.name}
                    </Link>
                    <span className="text-muted-foreground">
                      {[d.dateOfBirth && `born ${formatDate(d.dateOfBirth)}`, d.phone, d.guardianName && `guardian ${d.guardianName}`].filter(Boolean).map((x) => ` · ${x}`).join("")}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-muted-foreground">Open the existing record instead, or register anyway if this is a different person.</p>
            </div>
          ) : null}
          <DialogFooter className="sm:col-span-2 mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : isEdit ? "Save changes" : duplicates ? "Register anyway" : "Register patient"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}