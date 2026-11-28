import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2, Pencil, RotateCcw, FileText, Play } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { usePermission } from '@/hooks/usePermission';
import { MODULES } from '@/constants/modules';
import { extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getReportTemplates, createReportTemplate, updateReportTemplate, deleteReportTemplate, resetReportTemplate } from '@/api/reportTemplates.api';
import ReportFormDialog from '@/pages/reports/ReportFormDialog';

const emptyForm = () => ({
  name: '', reportType: 'PROGRESS', description: '',
  sections: [
    { key: 'summary', title: 'Progress summary', defaultContent: '' },
    { key: 'goals_progress', title: 'Progress against goals', defaultContent: '' },
    { key: 'recommendations', title: 'Recommendations', defaultContent: '' },
  ],
});

export default function ReportTemplatesPage() {
  const { can, isTherapist } = usePermission();
  const queryClient = useQueryClient();
  const { data: response, isLoading, isError, error } = useQuery({ queryKey: ['report-templates'], queryFn: () => getReportTemplates() });
  const templates = response?.data?.items || [];
  const reportTypes = response?.data?.reportTypes || {};
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [useTemplate, setUseTemplate] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const onError = (err) => toast.error(extractErrorMessage(err));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['report-templates'] });

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? updateReportTemplate(editing.id, payload) : createReportTemplate(payload),
    onSuccess: () => { toast.success('Report template saved'); refresh(); setDialogOpen(false); },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => deleteReportTemplate(id),
    onSuccess: () => { toast.success('Template deactivated'); setDeleteTarget(null); refresh(); },
    onError,
  });
  const resetMutation = useMutation({
    mutationFn: (id) => resetReportTemplate(id),
    onSuccess: () => { toast.success('Restored the standard template'); refresh(); },
    onError,
  });

  const openCreate = () => { setEditing(null); setForm(emptyForm()); setDialogOpen(true); };
  const openEdit = (template) => {
    setEditing(template);
    setForm({ name: template.name, reportType: template.reportType, description: template.description || '', sections: (template.sections || []).map((section) => ({ ...section, defaultContent: section.defaultContent || '' })) });
    setDialogOpen(true);
  };
  const addSection = () => setForm((current) => ({ ...current, sections: [...current.sections, { key: `section_${crypto.randomUUID()}`, title: '', defaultContent: '' }] }));
  const updateSection = (index, field, value) => setForm((current) => ({ ...current, sections: current.sections.map((section, i) => i === index ? { ...section, [field]: value } : section) }));
  const removeSection = (index) => setForm((current) => ({ ...current, sections: current.sections.filter((_, i) => i !== index) }));

  if (isLoading) return <Loader />;
  if (isError) return <EmptyState icon={FileText} title="Couldn't load report templates" description={extractErrorMessage(error)} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Report templates" description="Start a report from a standard structure, or create templates that fit your clinic's workflow." actions={can(MODULES.REPORT_TEMPLATES, 'create') && <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> New template</Button>} />
      {!templates.length ? <EmptyState icon={FileText} title="No report templates" description="Standard templates are created automatically for each institute." action={can(MODULES.REPORT_TEMPLATES, 'create') && <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Create template</Button>} /> : (
        Object.keys(reportTypes).map((typeCode) => {
          const group = templates.filter((template) => template.reportType === typeCode);
          if (!group.length) return null;
          return <section key={typeCode} className="space-y-2"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{reportTypes[typeCode]}</h2><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {group.map((template) => <Card key={template.id} className="flex flex-col">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2"><div className="min-w-0"><CardTitle className="truncate text-base" title={template.name}>{template.name}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{reportTypes[template.reportType] || template.reportType}</p></div><Badge variant={template.isSystem ? 'secondary' : 'outline'}>{template.isSystem ? 'Standard' : 'Custom'}</Badge></CardHeader>
              <CardContent className="flex flex-1 flex-col"><p className="min-h-10 text-sm text-muted-foreground">{template.description || 'No description'}</p><div className="mt-3 flex-1 space-y-1"><p className="text-xs font-semibold">Sections ({template.sections?.length || 0})</p><ul className="list-inside list-disc text-xs text-muted-foreground">{(template.sections || []).map((section) => <li key={section.key}>{section.title}</li>)}</ul></div>
                <div className="mt-4 flex items-center gap-1 border-t pt-3">
                  {template.reportType === 'PROGRESS' && isTherapist && can(MODULES.PROGRESS_REPORTS, 'create') && <Button size="sm" onClick={() => setUseTemplate(template)}><Play className="h-4 w-4" /> Use</Button>}
                  {template.reportType === 'DISCHARGE' && <span className="text-xs text-muted-foreground">Pre-fills the summary when a case is closed</span>}
                  {can(MODULES.REPORT_TEMPLATES, 'edit') && <Button size="sm" variant="ghost" onClick={() => openEdit(template)}><Pencil className="h-4 w-4" /> Edit</Button>}
                  <div className="flex-1" />
                  {template.isSystem && can(MODULES.REPORT_TEMPLATES, 'edit') && <Button size="icon" variant="ghost" title="Restore standard wording" aria-label="Restore standard wording" onClick={() => resetMutation.mutate(template.id)} disabled={resetMutation.isPending}><RotateCcw className="h-4 w-4" /></Button>}
                  {!template.isSystem && can(MODULES.REPORT_TEMPLATES, 'delete') && <Button size="icon" variant="ghost" aria-label="Deactivate template" onClick={() => setDeleteTarget(template)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                </div>
              </CardContent>
            </Card>)}
          </div></section>;
        })
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader><DialogTitle>{editing ? `Edit “${editing.name}”` : 'New report template'}</DialogTitle><DialogDescription>Arrange the report sections and add default wording. Placeholders such as {'{{patient_name}}'}, {'{{session_count}}'} and {'{{goals_list}}'} are filled from the case when a therapist uses the template. Standard templates can be restored at any time.</DialogDescription></DialogHeader>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor="template-name">Template name</Label><Input id="template-name" value={form.name} disabled={!!editing?.isSystem} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></div>
                <div className="space-y-1.5"><Label htmlFor="template-type">Report type</Label><Select value={form.reportType} disabled={!!editing?.isSystem} onValueChange={(reportType) => setForm((current) => ({ ...current, reportType }))}><SelectTrigger id="template-type"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(reportTypes).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="template-description">When to use it</Label><Input id="template-description" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></div>
              <div className="space-y-3"><div className="flex items-center justify-between"><Label>Report sections</Label><Button type="button" variant="outline" size="sm" onClick={addSection}><Plus className="h-4 w-4" /> Add section</Button></div>
                {form.sections.map((section, index) => <div key={section.key} className="space-y-2 rounded-md border bg-muted/30 p-3"><div className="flex gap-2"><Input placeholder="Section title" value={section.title} onChange={(event) => updateSection(index, 'title', event.target.value)} required /><Button type="button" variant="ghost" size="icon" aria-label="Remove section" onClick={() => removeSection(index)} disabled={form.sections.length === 1}><Trash2 className="h-4 w-4 text-destructive" /></Button></div><Textarea rows={3} placeholder="Default text for this section" value={section.defaultContent} onChange={(event) => updateSection(index, 'defaultContent', event.target.value)} /></div>)}
              </div>
            </div>
            <div className="flex min-h-[360px] flex-col overflow-hidden rounded-xl border border-border"><p className="border-b bg-secondary/40 px-4 py-2 text-xs text-muted-foreground">Report preview</p><div className="flex-1 space-y-4 overflow-y-auto bg-card p-5 text-foreground">{form.sections.map((section) => <div key={section.key}><h3 className="font-semibold">{section.title || 'Untitled section'}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{section.defaultContent || 'Default text will appear here.'}</p></div>)}</div></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button><Button onClick={() => saveMutation.mutate(form)} disabled={saveMutation.isPending || !form.name.trim() || form.sections.some((section) => !section.title.trim())}>{saveMutation.isPending ? 'Saving…' : 'Save template'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} title={`Deactivate “${deleteTarget?.name}”?`} description="The template will disappear from active template lists. Reports already created from it are unchanged." confirmLabel="Deactivate" onConfirm={() => deleteMutation.mutate(deleteTarget.id)} loading={deleteMutation.isPending} />
      <ReportFormDialog open={!!useTemplate} onOpenChange={(open) => !open && setUseTemplate(null)} reportTemplate={useTemplate} />
    </div>
  );
}