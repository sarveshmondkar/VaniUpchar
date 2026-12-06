import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { feedbackApi } from "@/api/feedback.api";
import { plansApi } from "@/api/plans.api";
import { reportsApi } from "@/api/reports.api";
import { sessionsApi } from "@/api/sessions.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { formatDate, titleCase } from "@/lib/utils";
import { FEEDBACK_ENTITY_TYPES } from "@/constants/modules";
import CasePicker from "@/components/common/CasePicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// What the feedback is about: the case in general, or one plan / report / session of it.
const ENTITY_SOURCES = {
  PLAN: { fetch: (caseId) => plansApi.list({ caseId, pageSize: 50 }), label: (p) => `Plan v${p.version} · ${titleCase(p.status)}` },
  REPORT: { fetch: (caseId) => reportsApi.list({ caseId, pageSize: 50 }), label: (r) => `Report #${r.reportNumber} · ${titleCase(r.status)}` },
  SESSION: { fetch: (caseId) => sessionsApi.list({ caseId, pageSize: 50 }), label: (s) => `Session #${s.sessionNumber} · ${formatDate(s.sessionDate)}` },
};

export default function FeedbackFormDialog({ open, onOpenChange, caseId, caseLabel }) {
  const queryClient = useQueryClient();
  const [selectedCase, setSelectedCase] = useState({ id: "", label: "" });
  const [entityType, setEntityType] = useState("GENERAL");
  const [entityId, setEntityId] = useState("");
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (open) {
      setSelectedCase({ id: caseId || "", label: caseLabel || "" });
      setEntityType("GENERAL");
      setEntityId("");
      setComment("");
    }
  }, [open, caseId, caseLabel]);

  const source = ENTITY_SOURCES[entityType];
  const { data: entities } = useQuery({
    queryKey: ["feedback-entities", entityType, selectedCase.id],
    queryFn: () => source.fetch(selectedCase.id),
    enabled: open && !!source && !!selectedCase.id,
  });

  const mutation = useMutation({
    mutationFn: (payload) => feedbackApi.create(payload),
    onSuccess: () => {
      toast.success("Feedback sent to the therapist");
      queryClient.invalidateQueries({ queryKey: ["feedback"] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!selectedCase.id) return toast.error("Please select a case");
    if (entityType !== "GENERAL" && !entityId) return toast.error(`Please choose the ${entityType.toLowerCase()} this feedback is about`);
    mutation.mutate({ caseId: selectedCase.id, entityType, ...(entityType !== "GENERAL" ? { entityId } : {}), comment: comment.trim() });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Give feedback</DialogTitle>
          <DialogDescription>Goes to the therapist currently allocated to the case.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="case-picker">Case <span className="text-destructive">*</span></Label>
            <CasePicker id="case-picker"
              value={selectedCase.id}
              label={selectedCase.label}
              disabled={!!caseId}
              onSelect={(c) => {
                setSelectedCase({ id: c?.id || "", label: c ? `${c.caseNumber} · ${c.patient?.name || ""}` : "" });
                setEntityId("");
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="feedback-about">About</Label>
            <Select value={entityType} onValueChange={(v) => { setEntityType(v); setEntityId(""); }}>
              <SelectTrigger id="feedback-about"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FEEDBACK_ENTITY_TYPES.map((t) => (<SelectItem key={t} value={t}>{t === "GENERAL" ? "The case in general" : titleCase(t)}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          {source ? (
            <div className="space-y-1.5">
              <Label htmlFor="feedback-entity">{titleCase(entityType)} <span className="text-destructive">*</span></Label>
              <Select value={entityId || undefined} onValueChange={setEntityId}>
                <SelectTrigger id="feedback-entity"><SelectValue placeholder={selectedCase.id ? `Select ${entityType.toLowerCase()}` : "Select a case first"} /></SelectTrigger>
                <SelectContent>
                  {entities?.data?.map((item) => (<SelectItem key={item.id} value={item.id}>{source.label(item)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="comment">Feedback <span className="text-destructive">*</span></Label>
            <Textarea id="comment" required minLength={2} rows={5} value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Sending…" : "Send feedback"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
