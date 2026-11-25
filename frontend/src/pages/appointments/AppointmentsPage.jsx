import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { appointmentsApi } from "@/api/appointments.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import AppointmentFormDialog from "@/pages/appointments/AppointmentFormDialog";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import { APPOINTMENT_STATUS_COLORS, MODULES } from "@/constants/modules";

const DAY = 864e5;
const startOfWeek = (d) => {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); // Monday
  return date;
};
const dayKey = (d) => new Date(d).toDateString();
const fmtDay = (d) => new Date(d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
const fmtTime = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

// Week agenda of booked visits. Attended visits are closed by logging the session from here.
export default function AppointmentsPage() {
  const { can, user } = usePermission();
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [reason, setReason] = useState("");
  const [logging, setLogging] = useState(null);

  const weekEnd = new Date(weekStart.getTime() + 7 * DAY);
  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["appointments", weekStart.toISOString()],
    queryFn: () => appointmentsApi.list({ from: weekStart.toISOString(), to: weekEnd.toISOString() }),
  });

  const refresh = () => ["appointments", "sessions", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
  const onError = (err) => toast.error(extractErrorMessage(err));
  const cancelMutation = useMutation({
    mutationFn: () => appointmentsApi.cancel(cancelling.id, reason.trim()),
    onSuccess: () => {
      toast.success("Appointment cancelled");
      setCancelling(null);
      refresh();
    },
    onError,
  });
  const missedMutation = useMutation({
    mutationFn: (id) => appointmentsApi.missed(id),
    onSuccess: () => {
      toast.success("Marked as missed");
      refresh();
    },
    onError,
  });

  const canEdit = can(MODULES.APPOINTMENTS, "edit");
  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * DAY));
  const now = new Date();

  return (
    <div>
      <PageHeader
        title="Appointments"
        description="Booked therapy visits. Log the session from an attended visit; mark no-shows as missed."
        actions={can(MODULES.APPOINTMENTS, "create") ? <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" /> Book appointment</Button> : null}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * DAY))}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="icon" aria-label="Next week" onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * DAY))}><ChevronRight className="h-4 w-4" /></Button>
        <Button variant="ghost" size="sm" onClick={() => setWeekStart(startOfWeek(new Date()))}>This week</Button>
        <span className="text-sm font-medium">
          {weekStart.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – {new Date(weekEnd.getTime() - DAY).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        </span>
      </div>

      {isLoading ? (
        <Loader />
      ) : !appointments.length ? (
        <EmptyState icon={CalendarDays} title="No appointments this week" description="Booked visits for your cases appear here." />
      ) : (
        <div className="space-y-4">
          {days.map((day) => {
            const items = appointments.filter((a) => dayKey(a.scheduledAt) === dayKey(day));
            if (!items.length) return null;
            return (
              <section key={day.toISOString()}>
                <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{fmtDay(day)}</h2>
                <div className="space-y-2">
                  {items.map((a) => {
                    const scheduled = a.status === "SCHEDULED";
                    const started = new Date(a.scheduledAt) <= now;
                    const isCaseTherapist = a.case.therapistId === user?.id;
                    return (
                      <Card key={a.id}>
                        <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                          <div className="w-28 shrink-0">
                            <p className="font-semibold tabular-nums">{fmtTime(a.scheduledAt)}</p>
                            <p className="text-xs text-muted-foreground">{a.durationMinutes} min</p>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">
                              {a.case.patient.name}{" "}
                              <Link to={`/cases/${a.caseId}`} className="font-mono text-xs text-primary hover:underline">{a.case.caseNumber}</Link>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {a.therapist?.name}
                              {a.notes ? ` · ${a.notes}` : ""}
                              {a.cancelReason ? ` · Cancelled: ${a.cancelReason}` : ""}
                            </p>
                          </div>
                          <StatusBadge value={a.status} colorMap={APPOINTMENT_STATUS_COLORS} />
                          {scheduled && (
                            <div className="flex flex-wrap gap-2">
                              {isCaseTherapist && started && <Button size="sm" onClick={() => setLogging(a)}>Log session</Button>}
                              {canEdit && started && (
                                <Button size="sm" variant="outline" disabled={missedMutation.isPending} onClick={() => missedMutation.mutate(a.id)}>Missed</Button>
                              )}
                              {canEdit && !started && <Button size="sm" variant="outline" onClick={() => setEditing(a)}>Reschedule</Button>}
                              {canEdit && (
                                <Button size="sm" variant="ghost" onClick={() => { setReason(""); setCancelling(a); }}>Cancel</Button>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <AppointmentFormDialog open={formOpen || !!editing} onOpenChange={(o) => { if (!o) { setFormOpen(false); setEditing(null); } }} appointment={editing} />

      <Dialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel appointment</DialogTitle>
            <DialogDescription>{cancelling ? `${cancelling.case.patient.name} · ${fmtDay(cancelling.scheduledAt)}, ${fmtTime(cancelling.scheduledAt)}` : ""}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              cancelMutation.mutate();
            }}
            className="space-y-2"
          >
            <Label htmlFor="cancelReason">Reason *</Label>
            <Textarea id="cancelReason" required minLength={3} maxLength={300} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCancelling(null)}>Keep it</Button>
              <Button type="submit" variant="destructive" disabled={cancelMutation.isPending}>Cancel appointment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <SessionFormDialog
        open={!!logging}
        onOpenChange={(o) => { if (!o) { setLogging(null); refresh(); } }}
        appointment={logging}
        caseId={logging?.caseId}
        caseLabel={logging ? `${logging.case.caseNumber} · ${logging.case.patient.name}` : ""}
      />
    </div>
  );
}
