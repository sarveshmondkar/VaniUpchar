import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, LayoutGrid, List, Plus } from "lucide-react";
import { appointmentsApi } from "@/api/appointments.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import UserPicker from "@/components/common/UserPicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import AppointmentFormDialog from "@/pages/appointments/AppointmentFormDialog";
import WorkingHoursDialog from "@/pages/appointments/WorkingHoursDialog";
import WeekGrid from "@/pages/appointments/WeekGrid";
import SessionFormDialog from "@/pages/sessions/SessionFormDialog";
import { APPOINTMENT_STATUS_COLORS, MODULES } from "@/constants/modules";

const DAY = 864e5;
const startOfWeek = (d) => {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); // Monday
  return date;
};
const fmtDay = (d) => new Date(d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
const fmtTime = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function readView() {
  try {
    return localStorage.getItem("appointments-view") || "grid";
  } catch {
    return "grid";
  }
}

// What the signed-in user may do with one visit; shared by the list cards and the grid's details dialog.
// "Arrived 10:02" once the front desk has checked the patient in.
function ArrivedBadge({ appointment: a }) {
  if (!a.arrivedAt || a.status !== "SCHEDULED") return null;
  return <Badge variant="success" className="tabular-nums">Arrived {fmtTime(a.arrivedAt)}</Badge>;
}

function AppointmentActions({ appointment: a, onLog, onMissed, onReschedule, onCancel, onArrived, missedPending, arrivedPending }) {
  const { can, user } = usePermission();
  if (a.status !== "SCHEDULED") return null;
  const canEdit = can(MODULES.APPOINTMENTS, "edit");
  const started = new Date(a.scheduledAt) <= new Date();
  const today = new Date(a.scheduledAt).toDateString() === new Date().toDateString();
  return (
    <div className="flex flex-wrap gap-2">
      {canEdit && today && !a.arrivedAt && <Button size="sm" variant="secondary" disabled={arrivedPending} onClick={() => onArrived(a)}>Check in</Button>}
      {a.case.therapistId === user?.id && started && <Button size="sm" onClick={() => onLog(a)}>Log session</Button>}
      {canEdit && started && <Button size="sm" variant="outline" disabled={missedPending} onClick={() => onMissed(a)}>Missed</Button>}
      {canEdit && !started && <Button size="sm" variant="outline" onClick={() => onReschedule(a)}>Reschedule</Button>}
      {canEdit && <Button size="sm" variant="ghost" onClick={() => onCancel(a)}>Cancel</Button>}
    </div>
  );
}

// Booked visits as a week grid or list. Attended visits are closed by logging the session from here.
export default function AppointmentsPage() {
  const { can, user, isTherapist } = usePermission();
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [view, setViewState] = useState(readView);
  const [therapist, setTherapist] = useState(null); // filter for coordinators / admins / supervisors
  const [formOpen, setFormOpen] = useState(false);
  const [slotAt, setSlotAt] = useState(null);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [reason, setReason] = useState("");
  const [cancelSeries, setCancelSeries] = useState(false);
  const [logging, setLogging] = useState(null);
  const [hoursOpen, setHoursOpen] = useState(false);

  const setView = (v) => {
    setViewState(v);
    try {
      localStorage.setItem("appointments-view", v);
    } catch {
      /* per-viewer convenience only */
    }
  };

  // Therapists always see their own calendar; others can narrow to one therapist.
  const calendarOwner = isTherapist ? { id: user?.id, name: user?.name } : therapist;
  const weekEnd = new Date(weekStart.getTime() + 7 * DAY);
  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["appointments", weekStart.toISOString(), therapist?.id || "all"],
    queryFn: () => appointmentsApi.list({ from: weekStart.toISOString(), to: weekEnd.toISOString(), ...(therapist ? { therapistId: therapist.id } : {}) }),
  });
  const { data: hours = [] } = useQuery({
    queryKey: ["working-hours", calendarOwner?.id],
    queryFn: () => appointmentsApi.workingHours(calendarOwner.id),
    enabled: !!calendarOwner?.id,
  });

  const refresh = () => ["appointments", "sessions", "cases", "case", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
  const onError = (err) => toast.error(extractErrorMessage(err));
  const cancelMutation = useMutation({
    mutationFn: () => appointmentsApi.cancel(cancelling.id, reason.trim(), cancelSeries),
    onSuccess: (r) => {
      toast.success(r.cancelledCount > 1 ? `${r.cancelledCount} appointments cancelled` : "Appointment cancelled");
      setCancelling(null);
      refresh();
    },
    onError,
  });
  const missedMutation = useMutation({
    mutationFn: (id) => appointmentsApi.missed(id),
    onSuccess: () => {
      toast.success("Marked as missed");
      setSelected(null);
      refresh();
    },
    onError,
  });

  const arrivedMutation = useMutation({
    mutationFn: (id) => appointmentsApi.arrived(id),
    onSuccess: () => {
      toast.success("Checked in. The therapist has been notified.");
      setSelected(null);
      refresh();
    },
    onError,
  });

  const canBook = can(MODULES.APPOINTMENTS, "create");
  const canSetHours = can(MODULES.APPOINTMENTS, "edit") && !!calendarOwner?.id;
  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * DAY));
  const actionHandlers = {
    onLog: (a) => { setSelected(null); setLogging(a); },
    onMissed: (a) => missedMutation.mutate(a.id),
    onReschedule: (a) => { setSelected(null); setEditing(a); },
    onCancel: (a) => { setSelected(null); setReason(""); setCancelSeries(false); setCancelling(a); },
    onArrived: (a) => arrivedMutation.mutate(a.id),
    missedPending: missedMutation.isPending,
    arrivedPending: arrivedMutation.isPending,
  };

  return (
    <div>
      <PageHeader
        title="Appointments"
        description="Shaded hours are the therapist's working hours. Click free time on the grid to book it."
        actions={
          <div className="flex flex-wrap gap-2">
            {canSetHours && <Button variant="outline" onClick={() => setHoursOpen(true)}><Clock className="h-4 w-4" /> Working hours</Button>}
            {canBook && <Button onClick={() => { setSlotAt(null); setFormOpen(true); }}><Plus className="h-4 w-4" /> Book appointment</Button>}
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * DAY))}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="icon" aria-label="Next week" onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * DAY))}><ChevronRight className="h-4 w-4" /></Button>
        <Button variant="ghost" size="sm" onClick={() => setWeekStart(startOfWeek(new Date()))}>This week</Button>
        <span className="ml-1 text-sm font-medium tabular-nums">
          {weekStart.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – {new Date(weekEnd.getTime() - DAY).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!isTherapist && can(MODULES.USERS, "view") && (
            <div className="w-56">
              <UserPicker value={therapist?.id || ""} label={therapist?.name || ""} roleCode="THERAPIST" placeholder="All therapists" allowClear onSelect={(u) => setTherapist(u ? { id: u.id, name: u.name } : null)} />
            </div>
          )}
          <div className="flex h-9 items-center gap-0.5 rounded-md border border-input bg-card p-0.5" role="group" aria-label="View">
            <Button variant={view === "grid" ? "secondary" : "ghost"} size="sm" className="h-7" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid className="h-4 w-4" /> Grid</Button>
            <Button variant={view === "list" ? "secondary" : "ghost"} size="sm" className="h-7" aria-pressed={view === "list"} onClick={() => setView("list")}><List className="h-4 w-4" /> List</Button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <Loader />
      ) : view === "grid" ? (
        <WeekGrid
          days={days}
          appointments={appointments}
          hours={calendarOwner?.id ? hours : []}
          canBook={canBook}
          onSlotClick={(at) => { setSlotAt(at); setFormOpen(true); }}
          onOpen={setSelected}
        />
      ) : !appointments.length ? (
        <EmptyState icon={CalendarDays} title="No appointments this week" description="Booked visits for your cases appear here" />
      ) : (
        <div className="space-y-6">
          {days.map((day) => {
            const items = appointments.filter((a) => new Date(a.scheduledAt).toDateString() === day.toDateString());
            if (!items.length) return null;
            return (
              <section key={day.toISOString()}>
                <h2 className="mb-2 text-sm font-medium text-muted-foreground">{fmtDay(day)}</h2>
                <Card className="divide-y divide-border overflow-hidden">
                  {items.map((a) => (
                    <div key={a.id}>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                        <div className="w-28 shrink-0">
                          <p className="font-medium tabular-nums">{fmtTime(a.scheduledAt)}</p>
                          <p className="text-xs text-muted-foreground">{a.durationMinutes} min{a.seriesId ? " · weekly" : ""}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium">
                            {a.case.patient.name}{" "}
                            <Link to={`/cases/${a.caseId}`} className="file-ref">{a.case.caseNumber}</Link>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {a.therapist?.name}
                            {a.notes ? ` · ${a.notes}` : ""}
                            {a.cancelReason ? ` · Cancelled: ${a.cancelReason}` : ""}
                          </p>
                        </div>
                        <StatusBadge value={a.status} colorMap={APPOINTMENT_STATUS_COLORS} />
                        <ArrivedBadge appointment={a} />
                        <AppointmentActions appointment={a} {...actionHandlers} />
                      </div>
                    </div>
                  ))}
                </Card>
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.case.patient.name}</DialogTitle>
                <DialogDescription>
                  {fmtDay(selected.scheduledAt)}, {fmtTime(selected.scheduledAt)} · {selected.durationMinutes} min{selected.seriesId ? " · weekly series" : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <Link to={`/cases/${selected.caseId}`} className="file-ref">{selected.case.caseNumber}</Link> · {selected.therapist?.name}
                </p>
                {selected.notes ? <p className="text-muted-foreground">{selected.notes}</p> : null}
                {selected.cancelReason ? <p className="text-muted-foreground">Cancelled: {selected.cancelReason}</p> : null}
                <div className="flex flex-wrap gap-2">
                  <StatusBadge value={selected.status} colorMap={APPOINTMENT_STATUS_COLORS} />
                  <ArrivedBadge appointment={selected} />
                </div>
              </div>
              <DialogFooter>
                <AppointmentActions appointment={selected} {...actionHandlers} />
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AppointmentFormDialog
        open={formOpen || !!editing}
        onOpenChange={(o) => { if (!o) { setFormOpen(false); setEditing(null); } }}
        appointment={editing}
        initialAt={slotAt}
      />

      <WorkingHoursDialog open={hoursOpen} onOpenChange={setHoursOpen} therapist={calendarOwner} />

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
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="cancelReason">Reason <span className="text-destructive">*</span></Label>
              <Textarea id="cancelReason" required minLength={3} maxLength={300} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            {cancelling?.seriesId && (
              <div className="flex items-center gap-2">
                <Checkbox id="cancelSeries" checked={cancelSeries} onCheckedChange={setCancelSeries} />
                <Label htmlFor="cancelSeries" className="font-normal">Also cancel the later visits in this weekly series</Label>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCancelling(null)}>Keep it</Button>
              <Button type="submit" variant="destructive" disabled={cancelMutation.isPending}>{cancelSeries ? "Cancel visits" : "Cancel appointment"}</Button>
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
