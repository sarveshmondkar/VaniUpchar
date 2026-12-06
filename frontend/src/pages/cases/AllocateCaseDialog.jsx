import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { casesApi } from "@/api/cases.api";
import { dashboardApi } from "@/api/dashboard.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Coordinator / admin picks a therapist and a supervisor. The staff lists come from the
// workload endpoint so the number of open cases is visible while choosing.
export default function AllocateCaseDialog({ open, onOpenChange, caseRecord }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ therapistId: "", supervisorId: "", remarks: "" });

  const { data: workload, isLoading } = useQuery({ queryKey: ["dashboard", "workload"], queryFn: dashboardApi.workload, enabled: open });

  useEffect(() => {
    if (open) setForm({ therapistId: caseRecord?.therapistId || "", supervisorId: caseRecord?.supervisorId || "", remarks: "" });
  }, [open, caseRecord]);

  const mutation = useMutation({
    mutationFn: (payload) => casesApi.allocate(caseRecord.id, payload),
    onSuccess: (saved) => {
      toast.success("Case allocated — therapist and supervisor notified");
      // Booked visits move with the case; any that don't fit the new therapist's schedule need rescheduling.
      const clashes = saved.visitClashes || [];
      if (saved.movedVisits || clashes.length) {
        const moved = `${saved.movedVisits} booked visit${saved.movedVisits === 1 ? "" : "s"} moved to the new therapist`;
        if (clashes.length) {
          toast.warning(`${moved}. ${clashes.length} need rescheduling:`, { description: <ul>{clashes.map((c) => <li key={c.id}>{c.label}: {c.problem}</li>)}</ul>, duration: 15000 });
        } else {
          toast.info(`${moved}.`);
        }
      }
      ["cases", "case", "dashboard", "appointments"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.therapistId || !form.supervisorId) return toast.error("Choose both a therapist and a supervisor");
    mutation.mutate({ therapistId: form.therapistId, supervisorId: form.supervisorId, ...(form.remarks.trim() ? { remarks: form.remarks.trim() } : {}) });
  }

  const renderOptions = (rows) =>
    rows?.map((u) => (
      <SelectItem key={u.id} value={u.id}>
        {u.name} · {u.openCases} open
      </SelectItem>
    ));

  const isReallocation = !!caseRecord?.therapistId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isReallocation ? "Re-allocate case" : "Allocate case"}</DialogTitle>
          <DialogDescription>
            {caseRecord?.caseNumber} · {caseRecord?.patient?.name}. Allocation history is kept.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="alloc-therapist">Therapist <span className="text-destructive">*</span></Label>
            <Select value={form.therapistId || undefined} onValueChange={(v) => setForm((f) => ({ ...f, therapistId: v }))}>
              <SelectTrigger id="alloc-therapist">
                <SelectValue placeholder={isLoading ? "Loading…" : "Select therapist"} />
              </SelectTrigger>
              <SelectContent>{renderOptions(workload?.therapists)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="alloc-supervisor">Supervisor <span className="text-destructive">*</span></Label>
            <Select value={form.supervisorId || undefined} onValueChange={(v) => setForm((f) => ({ ...f, supervisorId: v }))}>
              <SelectTrigger id="alloc-supervisor">
                <SelectValue placeholder={isLoading ? "Loading…" : "Select supervisor"} />
              </SelectTrigger>
              <SelectContent>{renderOptions(workload?.supervisors)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea id="remarks" rows={3} value={form.remarks} onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))} placeholder="Optional note for the allocation history" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Allocating…" : isReallocation ? "Re-allocate" : "Allocate"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
