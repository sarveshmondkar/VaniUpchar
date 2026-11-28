import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { patientsApi } from "@/api/patients.api";
import { usePermission } from "@/hooks/usePermission";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { Detail, DetailGrid, RichText } from "@/components/common/Detail";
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
  if (isError || !patient) return <EmptyState title="Patient not found" description="It may have been deleted." />;

  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" onClick={() => navigate("/patients")}>
        <ArrowLeft className="h-4 w-4" /> Patients
      </Button>
      <PageHeader
        title={patient.name}
        description={`${patient.patientCode} · ${[calcAge(patient.dateOfBirth), patient.gender ? titleCase(patient.gender) : null].filter(Boolean).join(" · ") || "Details pending"}`}
        actions={
          <>
            {can(MODULES.PATIENTS, "edit") && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            )}
            {can(MODULES.CASES, "create") && (
              <Button onClick={() => setCaseOpen(true)}>
                <Plus className="h-4 w-4" /> Register case
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailGrid className="sm:grid-cols-1 lg:grid-cols-1">
              <Detail label="Date of birth">{patient.dateOfBirth ? formatDate(patient.dateOfBirth) : null}</Detail>
              <Detail label="Guardian">{patient.guardianName}</Detail>
              <Detail label="Guardian phone">{patient.guardianPhone}</Detail>
              <Detail label="Patient phone">{patient.phone}</Detail>
              <Detail label="Preferred language">{patient.preferredLanguage}</Detail>
              <Detail label="Address">{[patient.addressLine, patient.city].filter(Boolean).join(", ")}</Detail>
              <Detail label="Referred by">{patient.referredBy}</Detail>
              <Detail label="Notes">{patient.notes ? <RichText>{patient.notes}</RichText> : null}</Detail>
              <Detail label="Consent">
                {patient.consentRecordedAt ? `Given by ${patient.consentGivenBy}, recorded ${formatDate(patient.consentRecordedAt)}` : <span className="font-medium text-destructive">Not recorded</span>}
              </Detail>
              <Detail label="Hearing">{patient.hearingStatus ? titleCase(patient.hearingStatus) : null}</Detail>
              <Detail label="Precautions">{patient.precautions ? <RichText>{patient.precautions}</RichText> : null}</Detail>
              <Detail label="Medical history">{patient.medicalHistory ? <RichText>{patient.medicalHistory}</RichText> : null}</Detail>
              <Detail label="Developmental history">{patient.developmentalHistory ? <RichText>{patient.developmentalHistory}</RichText> : null}</Detail>
            </DetailGrid>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Therapy cases</CardTitle>
          </CardHeader>
          <CardContent>
            {!patient.cases?.length ? (
              <EmptyState title="No cases yet" description="Register a case to start therapy." className="py-8" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Case</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Opened</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patient.cases.map((c) => (
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate(`/cases/${c.id}`)}>
                      <TableCell>
                        <Link to={`/cases/${c.id}`} className="font-mono text-xs font-semibold text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
                          {c.caseNumber}
                        </Link>
                      </TableCell>
                      <TableCell>{c.caseType ? titleCase(c.caseType) : "—"}</TableCell>
                      <TableCell><StatusBadge value={c.status} colorMap={CASE_STATUS_COLORS} /></TableCell>
                      <TableCell>{formatDate(c.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <PatientFormDialog open={editOpen} onOpenChange={setEditOpen} patient={patient} />
      <CaseFormDialog open={caseOpen} onOpenChange={setCaseOpen} initialValues={{ patientId: patient.id }} patientLabel={patient.name} lockPatient onSaved={(c) => navigate(`/cases/${c.id}`)} />
    </div>
  );
}
