import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Pencil, Sliders, Trash2, Star, RotateCcw } from 'lucide-react';
import { mastersApi } from '@/api/masters.api';
import { extractErrorMessage } from '@/lib/apiClient';
import { usePermission } from '@/hooks/usePermission';
import { MODULES } from '@/constants/modules';
import PageHeader from '@/components/common/PageHeader';
import Loader from '@/components/common/Loader';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const emptyForm = { label: '', systemValue: '', color: '#d18f24' };

export default function MastersPage() {
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const { data: typesResponse, isLoading: typesLoading, isError: typesError } = useQuery({ queryKey: ['master-types'], queryFn: mastersApi.listTypes });
  const types = Array.isArray(typesResponse) ? typesResponse : typesResponse?.data || [];
  const [selectedType, setSelectedType] = useState(null);
  const activeType = types.find((type) => type.code === selectedType)?.code || types[0]?.code;
  const { data: valuesResponse, isLoading } = useQuery({
    queryKey: ['master-values', activeType],
    queryFn: () => mastersApi.listValues(activeType),
    enabled: !!activeType,
  });
  const typeData = valuesResponse?.data ?? valuesResponse ?? {};
  const values = typeData?.values || [];
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['master-values', activeType] });
    queryClient.invalidateQueries({ queryKey: ['master-options'] }); // forms pick up changes immediately
  };
  const patchMutation = useMutation({
    mutationFn: ({ id, patch }) => mastersApi.updateValue(id, patch),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(extractErrorMessage(error)),
  });
  const saveMutation = useMutation({
    mutationFn: () => editing ? mastersApi.updateValue(editing.id, form) : mastersApi.createValue(activeType, form),
    onSuccess: () => {
      toast.success(editing ? 'Value updated' : 'Value added');
      invalidate();
      setFormOpen(false);
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => mastersApi.deleteValue(id),
    onSuccess: () => {
      toast.success('Value deactivated');
      invalidate();
      setDeleteTarget(null);
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  }

  function openEdit(value) {
    setEditing(value);
    setForm({ label: value.label, systemValue: value.systemValue, color: value.color || '#d18f24' });
    setFormOpen(true);
  }

  if (typesLoading) return <Loader />;
  if (typesError) return <EmptyState title="Couldn't load master types" description="Refresh the page or try again later" />;

  return (
    <div className="space-y-5">
      <PageHeader title="Masters" description="Customize the labels your team sees while keeping each value mapped to the clinical system value" />
      <div className="grid gap-4 lg:grid-cols-4">
        <aside className="lg:col-span-1">
          <div className="rounded-xl border border-border bg-card shadow-card">
            <div className="border-b border-border px-4 py-3 text-xs text-muted-foreground">Master types</div>
            <div className="max-h-[70vh] overflow-y-auto p-1">
              {types.map((type) => (
                <button key={type.code} type="button" aria-current={activeType === type.code ? 'true' : undefined} onClick={() => setSelectedType(type.code)} className={cn('flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', activeType === type.code ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground')}>
                  <Sliders className={cn('h-3.5 w-3.5 shrink-0', activeType === type.code && 'text-primary')} />{type.name}
                </button>
              ))}
            </div>
          </div>
        </aside>
        <section className="lg:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Values for <span className="font-medium text-foreground">{types.find((type) => type.code === activeType)?.name}</span></p>
            {can(MODULES.MASTERS, 'create') && <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add value</Button>}
          </div>
          {isLoading ? <Loader /> : !values.length ? (
            <EmptyState title="No values yet" description="Add a label your team prefers and map it to a system value" />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
              <Table>
                <TableHeader><TableRow><TableHead>Label</TableHead><TableHead>Maps to</TableHead><TableHead>Color</TableHead><TableHead>Default</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {values.map((value) => (
                    <TableRow key={value.id} className={cn(!value.isActive && 'opacity-60')}>
                      <TableCell className="font-medium"><span className="block max-w-[220px] truncate" title={value.label}>{value.label}</span></TableCell>
                      <TableCell><span className="file-ref max-w-[220px] truncate">{value.systemValue}</span></TableCell>
                      <TableCell><span className="inline-block h-4 w-4 rounded-full border border-border" style={{ backgroundColor: value.color }} /></TableCell>
                      <TableCell>{!value.isActive ? <Badge variant="outline">Inactive</Badge> : value.isDefault ? <Badge variant="secondary">Default</Badge> : '—'}</TableCell>
                      <TableCell className="text-right">
                        {can(MODULES.MASTERS, 'edit') && value.isActive && !value.isDefault && <Button variant="ghost" size="icon" title="Make default" aria-label="Make default" onClick={() => patchMutation.mutate({ id: value.id, patch: { isDefault: true } })} aria-label={`Make ${value.label} the default`}><Star className="h-4 w-4" /></Button>}
                        {can(MODULES.MASTERS, 'edit') && !value.isActive && <Button variant="ghost" size="icon" title="Restore" aria-label="Restore" onClick={() => patchMutation.mutate({ id: value.id, patch: { isActive: true } })} aria-label={`Restore ${value.label}`}><RotateCcw className="h-4 w-4" /></Button>}
                        {can(MODULES.MASTERS, 'edit') && <Button variant="ghost" size="icon" onClick={() => openEdit(value)} aria-label={`Edit ${value.label}`}><Pencil className="h-4 w-4" /></Button>}
                        {can(MODULES.MASTERS, 'delete') && value.isActive && <Button variant="dangerGhost" size="icon" onClick={() => setDeleteTarget(value)} aria-label={`Deactivate ${value.label}`}><Trash2 className="h-4 w-4" /></Button>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit value' : 'Add value'}</DialogTitle><DialogDescription>The label is shown to your team. The system value stays stable for clinical workflows and reporting.</DialogDescription></DialogHeader>
          <form onSubmit={(event) => { event.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="master-label">Label <span className="text-destructive">*</span></Label><Input id="master-label" required maxLength={100} value={form.label} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} placeholder="e.g. Speech and language" /></div>
            <div className="space-y-1.5"><Label htmlFor="master-system-value">System value <span className="text-destructive">*</span></Label><Select value={form.systemValue} onValueChange={(systemValue) => setForm((current) => ({ ...current, systemValue }))}><SelectTrigger id="master-system-value"><SelectValue placeholder="Select canonical value" /></SelectTrigger><SelectContent>{typeData?.type?.systemValues?.map((value) => <SelectItem key={value.value} value={value.value}>{value.label} ({value.value})</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label htmlFor="master-color">Color</Label><Input id="master-color" type="color" value={form.color} onChange={(event) => setForm((current) => ({ ...current, color: event.target.value }))} className="h-10 w-20 p-1" /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" disabled={saveMutation.isPending || !form.systemValue}>{saveMutation.isPending ? 'Saving…' : 'Save'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} title="Deactivate this value?" description={`“${deleteTarget?.label}” will be removed from future selections. Existing records retain their saved values.`} confirmLabel="Deactivate" loading={deleteMutation.isPending} onConfirm={() => deleteMutation.mutate(deleteTarget.id)} />
    </div>
  );
}