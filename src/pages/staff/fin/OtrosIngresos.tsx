import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Card, ConfirmFooter, EmptyState, Field, Input, Modal, Select, Table, Textarea } from '@/design-system';
import { useAuth } from '@/lib/auth';
import { useAction, useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { dateShort, money, money0, todayMx } from '@/lib/format';
import { OTROS_INGRESOS } from '@/lib/finanzas';
import { ErrorBox, Loading } from '@/components/common';

interface Otro { id?: string; received_on: string; category: string; concept: string; amount: number | string; method: string; department: string | null; reference: string | null; notes: string | null }
const FORMAS: Record<string, string> = { transferencia: 'Transferencia', deposito: 'Depósito', efectivo: 'Efectivo', tarjeta: 'Tarjeta', cheque: 'Cheque' };

/** Dinero que entra por fuera de cobros y punto de venta: eventos, renta de espacios, patrocinios. */
export function OtrosIngresos({ year, onChanged }: { year: number; onChanged: () => void }) {
  const [edit, setEdit] = useState<Otro | null>(null);
  const { allDepartments } = useAuth();
  const { data, error, reload } = useAsync(async () => (await must(supabase.from('other_income').select('*')
    .gte('received_on', `${year}-01-01`).lte('received_on', `${year}-12-31`).order('received_on', { ascending: false }))) as Otro[], [year]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const total = data.reduce((s, o) => s + Number(o.amount), 0);
  const area = (c: string | null) => (c ? allDepartments.find((d) => d.code === c)?.name ?? c : 'Club en general');

  return (
    <>
      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-base text-fg-muted">Registra aquí lo que entra sin pasar por «Cobros» ni por el punto de venta: boletos de un festival, inscripciones a un torneo, renta de la alberca o de un salón, patrocinios. <b className="text-fg">{year}: {money0(total)}</b></p>
          <Button icon={<Plus className="h-5 w-5" />} onClick={() => setEdit({ received_on: todayMx(), category: 'eventos', concept: '', amount: '', method: 'transferencia', department: null, reference: null, notes: null })}>Registrar ingreso</Button>
        </div>
      </Card>
      <Table rows={data} rowKey={(o) => o.id!} onRowClick={setEdit} empty={<EmptyState title={`Sin otros ingresos en ${year}`} />} columns={[
        { key: 'c', header: 'Concepto', cell: (o) => <div><p className="font-semibold">{o.concept}</p><p className="text-sm text-fg-muted">{OTROS_INGRESOS[o.category]} · {area(o.department)}</p></div> },
        { key: 'f', header: 'Fecha', cell: (o) => dateShort(o.received_on) },
        { key: 'm', header: 'Forma', hideOnMobile: true, cell: (o) => FORMAS[o.method] ?? o.method },
        { key: 'a', header: 'Monto', align: 'right', cell: (o) => <span className="font-semibold">{money(o.amount)}</span> },
      ]} />
      {edit && <EditOtro value={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); onChanged(); }} />}
    </>
  );
}

function EditOtro({ value, onClose, onSaved }: { value: Otro; onClose: () => void; onSaved: () => void }) {
  const [o, setO] = useState(value);
  const [borrar, setBorrar] = useState(false);
  const { allDepartments } = useAuth();
  const { busy, run } = useAction();
  const set = (k: keyof Otro, v: unknown) => setO((x) => ({ ...x, [k]: v }));
  const areas = allDepartments.filter((d) => d.is_area || d.code === 'cafeteria' || d.code === 'tienda');
  async function save() {
    if (!o.concept.trim()) throw new Error('Escribe el concepto.');
    if (!(Number(o.amount) > 0)) throw new Error('Escribe el monto.');
    if (o.received_on > todayMx()) throw new Error('La fecha no puede ser futura: registra el ingreso cuando entre el dinero.');
    const payload = { received_on: o.received_on, category: o.category, concept: o.concept.trim(), amount: Number(o.amount), method: o.method,
      department: o.department || null, reference: o.reference?.trim() || null, notes: o.notes?.trim() || null };
    if (o.id) await must(supabase.from('other_income').update(payload).eq('id', o.id).select());
    else await must(supabase.from('other_income').insert(payload).select());
    return true;
  }
  return (
    <Modal open onClose={onClose} title={o.id ? 'Editar ingreso' : 'Registrar ingreso'} size="lg"
      footer={<div className="flex flex-wrap justify-between gap-2">
        {o.id ? (borrar
          ? <Button variant="danger" loading={busy} onClick={async () => { if (await run(() => must(supabase.from('other_income').delete().eq('id', o.id!).select()), 'Ingreso borrado')) onSaved(); }}>Sí, borrarlo</Button>
          : <Button variant="ghost" onClick={() => setBorrar(true)}>Borrar</Button>) : <span />}
        <ConfirmFooter onCancel={onClose} confirmLabel="Guardar" loading={busy} onConfirm={async () => { if (await run(save, 'Guardado')) onSaved(); }} />
      </div>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Concepto" required className="sm:col-span-2">{(f) => <Input {...f} value={o.concept} onChange={(e) => set('concept', e.target.value)} placeholder="Ej. Boletos del festival de invierno" />}</Field>
        <Field label="Monto" required>{(f) => <Input {...f} type="number" min={0} step="0.01" value={o.amount} onChange={(e) => set('amount', e.target.value)} />}</Field>
        <Field label="Fecha en que entró" required>{(f) => <Input {...f} type="date" max={todayMx()} value={o.received_on} onChange={(e) => set('received_on', e.target.value)} />}</Field>
        <Field label="Tipo">{(f) => <Select {...f} value={o.category} onChange={(e) => set('category', e.target.value)}>{Object.entries(OTROS_INGRESOS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
        <Field label="Área" hint="Para la utilidad por área">{(f) => <Select {...f} value={o.department ?? ''} onChange={(e) => set('department', e.target.value)}>
          <option value="">Club en general</option>{areas.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}</Select>}</Field>
        <Field label="Forma de pago">{(f) => <Select {...f} value={o.method} onChange={(e) => set('method', e.target.value)}>{Object.entries(FORMAS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
        <Field label="Referencia (opcional)">{(f) => <Input {...f} value={o.reference ?? ''} onChange={(e) => set('reference', e.target.value)} />}</Field>
        <Field label="Notas" className="sm:col-span-2">{(f) => <Textarea {...f} rows={2} value={o.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />}</Field>
      </div>
    </Modal>
  );
}
