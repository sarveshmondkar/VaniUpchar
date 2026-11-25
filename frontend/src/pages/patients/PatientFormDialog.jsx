import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { patientsApi } from "@/api/patients.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cleanPayload, toDateInputValue, titleCase } from "@/lib/utils";
import { GENDERS } from "@/constants/modules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import MasterDatalist from "@/components/common/MasterDatalist";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const FIELDS = ["name", "dateOfBirth", "gender", "phone", "guardianName", "guardianPhone", "addressLine", "city", "preferredLanguage", "referredBy", "notes"];
const emptyForm = Object.fromEntries(FIELDS.map((f) => [f, ""]));

export default function PatientFormDialog({ open, onOpenChange, patient, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const queryClient = useQueryClient();
  const isEdit = !!patient;

  useEffect(() => {
    if (!open) return;
    if (patient) {
      setForm({ ...emptyForm, ...Object.fromEntries(FIELDS.map((f) => [f, patient[f] ?? ""])), dateOfBirth: toDateInputValue(patient.dateOfBirth) });
    } else {
      setForm(emptyForm);
    }
  }, [patient, open]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (payload) => (isEdit ? patientsApi.update(patient.id, payload) : patientsApi.create(payload)),
    onSuccess: (saved) => {
      toast.success(isEdit ? "Patient updated" : `Patient registered (${saved.patientCode})`);
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["patient"] });
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    mutation.mutate(cleanPayload(form));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit patient" : "Register patient"}</DialogTitle>
          <DialogDescription>{isEdit ? "Update this patient's details." : "A patient code (PT-0001…) is generated automatically."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="name">Full name *</Label>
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
          <div className="col-span-2 space-y-1.5">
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
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={3} value={form.notes} onChange={(e) => update("notes", e.target.value)} />
          </div>
          <DialogFooter className="col-span-2 mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Register patient"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}