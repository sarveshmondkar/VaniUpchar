import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FolderHeart, Pencil, Plus, ShieldAlert, UserX } from "lucide-react";
import { patientsApi } from "@/api/patients.api";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { Detail, RichText } from "@/components/common/Detail";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PatientFormDialog from "@/pages/patients/PatientFormDialog";
import CaseFormDialog from "@/pages/cases/CaseFormDialog";
import { CASE_STATUS_COLORS, MODULES } from "@/constants/modules";
import { calcAge, formatDate, titleCase } from "@/lib/utils";

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = usePermission();
  const [editOpen, setEditOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);

  const { data: patient, isLoading, isError } = useQuery({ queryKey: ["patient", id], queryFn: () => patientsApi.get(id) });

  if (isLoading) return <Loader />;
  if (isError || !patient) return <EmptyState icon={UserX} title="Patient not found" description="It may have been deleted" action={<Button variant="outline" asChild><Link to="/patients">Back to patients</Link></Button>} />;

  const age = calcAge(patient.dateOfBirth);
  const consent = patient.consentRecordedAt;

  return (
    <div>
      <PageHeader
        back={{ to: "/patients", label: "Patients" }}
        title={patient.name}
        meta={
          <>
            <span className="file-ref">{patient.patientCode}</span>
            {age ? <span>{age}</span> : null}
            {patient.gender ? <span>{titleCase(patient.gender)}</span> : null}
            <span className="inline-flex items-center gap-1.5">
              <span className={consent ? "h-2 w-2 rounded-full bg-success" : "h-2 w-2 rounded-full bg-destructive"} aria-hidden="true" />
              {consent ? "Consent recorded" : "No consent recorded"}
            </span>
          </>
        }
        actions={
          <>
            {can(MODULES.PATIENTS, "edit") && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil /> Edit
              </Button>
            )}
            {can(MODULES.CASES, "create") && (
              <Button onClick={() => setCaseOpen(true)}>
                <Plus /> Register case
              </Button>
            )}
          </>
        }
      />

      {patient.precautions ? (
        <div role="note" className="mb-4 flex gap-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-medium text-warning">Precautions</p>
            <RichText>{patient.precautions}</RichText>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
              <CardTitle>Therapy cases</CardTitle>
              {patient.cases?.length ? <span className="text-sm tabular-nums text-muted-foreground">{patient.cases.length}</span> : null}
            </CardHeader>
            {!patient.cases?.length ? (
              <CardContent>
                <EmptyState icon={FolderHeart} title="No cases yet" description="Register a case to start therapy" className="border-0 bg-muted/40 py-8" />
              </CardContent>
            ) : (
              <div className="border-t border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Case</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden sm:table-cell">Opened</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.cases.map((c) => (
                      <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate(`/cases/${c.id}`)}>
                        <TableCell>
                          <Link to={`/cases/${c.id}`} className="file-ref" onClick={(e) => e.stopPropagation()}>
                            {c.caseNumber}
                          </Link>
                        </TableCell>
                        <TableCell>{c.caseType ? titleCase(c.caseType) : "—"}</TableCell>
                        <TableCell><StatusBadge value={c.status} colorMap={CASE_STATUS_COLORS} /></TableCell>
                        <TableCell className="hidden whitespace-nowrap tabular-nums sm:table-cell">{formatDate(c.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader><CardTitle>Clinical background</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Detail label="Hearing">{patient.hearingStatus ? titleCase(patient.hearingStatus) : null}</Detail>
                <Detail label="Referred by">{patient.referredBy}</Detail>
              </div>
              <Detail label="Medical history">{patient.medicalHistory ? <RichText>{patient.medicalHistory}</RichText> : null}</Detail>
              <Detail label="Developmental history">{patient.developmentalHistory ? <RichText>{patient.developmentalHistory}</RichText> : null}</Detail>
              <Detail label="Notes">{patient.notes ? <RichText>{patient.notes}</RichText> : null}</Detail>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Contact</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Detail label="Guardian">{patient.guardianName}</Detail>
              <Detail label="Guardian phone">{patient.guardianPhone ? <a href={`tel:${patient.guardianPhone}`} className="tabular-nums hover:text-primary">{patient.guardianPhone}</a> : null}</Detail>
              <Detail label="Patient phone">{patient.phone ? <a href={`tel:${patient.phone}`} className="tabular-nums hover:text-primary">{patient.phone}</a> : null}</Detail>
              <Detail label="Preferred language">{patient.preferredLanguage}</Detail>
              <Detail label="Address">{[patient.addressLine, patient.city].filter(Boolean).join(", ")}</Detail>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Record</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Detail label="Date of birth">{patient.dateOfBirth ? formatDate(patient.dateOfBirth) : null}</Detail>
              <Detail label="Consent">
                {consent ? `Given by ${patient.consentGivenBy}, recorded ${formatDate(patient.consentRecordedAt)}` : <span className="font-medium text-destructive">Not recorded</span>}
              </Detail>
            </CardContent>
          </Card>
        </div>
      </div>

      <PatientFormDialog open={editOpen} onOpenChange={setEditOpen} patient={patient} />
      <CaseFormDialog open={caseOpen} onOpenChange={setCaseOpen} initialValues={{ patientId: patient.id }} patientLabel={patient.name} lockPatient onSaved={(c) => navigate(`/cases/${c.id}`)} />
    </div>
  );
}
