import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { appointmentsApi } from "@/api/appointments.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Monday first; weekday numbers match the API (0 = Sunday).
const DAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
];
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMinute = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

// Weekly working hours of one therapist. Visits can only be booked inside them; no hours = no restriction.
export default function WorkingHoursDialog({ open, onOpenChange, therapist }) {
  const queryClient = useQueryClient();
  const [slots, setSlots] = useState([]); // [{ weekday, start: "09:00", end: "17:00" }]

  const { data } = useQuery({
    queryKey: ["working-hours", therapist?.id],
    queryFn: () => appointmentsApi.workingHours(therapist.id),
    enabled: open && !!therapist?.id,
  });
  useEffect(() => {
    if (open && data) setSlots(data.map((h) => ({ weekday: h.weekday, start: toTime(h.startMinute), end: toTime(h.endMinute) })));
  }, [open, data]);

  const mutation = useMutation({
    mutationFn: () =>
      appointmentsApi.setWorkingHours(
        therapist.id,
        slots.map((s) => ({ weekday: s.weekday, startMinute: toMinute(s.start), endMinute: s.end === "00:00" ? 1440 : toMinute(s.end) })),
      ),
    onSuccess: () => {
      toast.success("Working hours saved");
      queryClient.invalidateQueries({ queryKey: ["working-hours"] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const update = (i, patch) => setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const copyMondayToWeekdays = () => {
    const monday = slots.filter((s) => s.weekday === 1);
    setSlots([...slots.filter((s) => s.weekday === 0 || s.weekday === 1 || s.weekday === 6), ...[2, 3, 4, 5].flatMap((weekday) => monday.map((s) => ({ ...s, weekday })))]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Working hours{therapist?.name ? ` — ${therapist.name}` : ""}</DialogTitle>
          <DialogDescription>Visits can only be booked inside these hours. Leave every day empty to allow any time. Existing bookings are kept.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          {DAYS.map(([weekday, label]) => {
            const daySlots = slots.map((s, i) => ({ ...s, i })).filter((s) => s.weekday === weekday);
            return (
              <div key={weekday} className="flex flex-wrap items-start gap-3 border-b border-border pb-3 last:border-0">
                <p className="w-24 pt-2 text-sm font-medium">{label}</p>
                <div className="flex-1 space-y-2">
                  {daySlots.length ? (
                    daySlots.map((s) => (
                      <div key={s.i} className="flex items-center gap-2">
                        <Input type="time" required aria-label={`${label} start`} className="w-32" value={s.start} onChange={(e) => update(s.i, { start: e.target.value })} />
                        <span className="text-muted-foreground">–</span>
                        <Input type="time" required aria-label={`${label} end`} className="w-32" value={s.end} onChange={(e) => update(s.i, { end: e.target.value })} />
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label} slot`} onClick={() => setSlots((all) => all.filter((_, j) => j !== s.i))}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))
                  ) : (
                    <p className="pt-2 text-sm text-muted-foreground">Not working</p>
                  )}
                </div>
                <Button type="button" variant="outline" size="sm" className="mt-1" onClick={() => setSlots((all) => [...all, { weekday, start: "09:00", end: "17:00" }])}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            );
          })}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button type="button" variant="ghost" size="sm" disabled={!slots.some((s) => s.weekday === 1)} onClick={copyMondayToWeekdays}>
              Copy Monday to Tue–Fri
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={mutation.isPending || !therapist?.id}>{mutation.isPending ? "Saving…" : "Save hours"}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
