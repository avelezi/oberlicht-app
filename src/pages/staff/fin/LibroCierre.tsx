import { useState } from 'react';
import { CheckCircle2, Download, Lock, LockOpen } from 'lucide-react';
import { Alert, Badge, Button, Card, CardHeader, ConfirmFooter, Field, Input, Modal, Segmented, Table, Textarea } from '@/design-system';
import { useAuth } from '@/lib/auth';
import { useAction, useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { dateShort, dateTime, downloadCsv, money, money0, todayMx } from '@/lib/format';
import { GASTOS, INGRESOS, MESES, mesKey, mesNombre, type Closing } from '@/lib/finanzas';
import { ErrorBox, Loading } from '@/components/common';
import type { FinData } from '../Finanzas';

interface Mov { fecha: string; tipo: 'ingreso' | 'egreso'; rubro: string; area: string | null; concepto: string; tercero: string | null; forma: string | null; referencia: string | null; monto: number; origen: string; ref_id: string }
const FORMAS: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', terminal: 'Terminal', transferencia: 'Transferencia', liga: 'Liga de pago', domiciliacion: 'Domiciliación', cheque: 'Cheque', deposito: 'Depósito' };
const ORIGEN: Record<string, string> = { pago: 'Cobro a familia', venta: 'Punto de venta', otro_ingreso: 'Otro ingreso', cuenta: 'Cuenta pagada', compra: 'Compra de mantenimiento' };
const rubroLabel = (m: Pick<Mov, 'tipo' | 'rubro'>) => (m.tipo === 'ingreso' ? INGRESOS[m.rubro] : GASTOS[m.rubro]) ?? m.rubro;
const finDeMes = (mes: string) => { const [y, m] = mes.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };

async function movimientos(desde: string, hasta: string): Promise<Mov[]> {
  const out: Mov[] = [];
  for (let from = 0; ; from += 1000) {
    const page = (await must(supabase.rpc('fin_movimientos', { p_desde: desde, p_hasta: hasta }).order('fecha').range(from, from + 999))) as Mov[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

/** Libro de ingresos y egresos del mes (para el contador) y cierre de mes. */
export function LibroCierre({ d, mes, year, areaName, onChanged }: { d: FinData; mes: string; year: number; areaName: (c: string) => string; onChanged: () => void }) {
  const [filtro, setFiltro] = useState('todo');
  const [buscar, setBuscar] = useState('');
  const [cuantos, setCuantos] = useState(60);
  const [cerrar, setCerrar] = useState(false);
  const [reabrir, setReabrir] = useState<Closing | null>(null);
  const { profile } = useAuth();
  const hoy = todayMx();
  const { data, error, reload } = useAsync(async () => (await movimientos(`${mes}-01`, finDeMes(mes))).map((m, i) => ({ ...m, k: i })), [mes]);
  const cierre = d.closings.find((c) => c.month === mes);
  const terminado = finDeMes(mes) < hoy;

  const lista = (data ?? []).filter((m) => (filtro === 'todo' || m.tipo === filtro)
    && (!buscar || `${m.concepto} ${m.tercero ?? ''} ${rubroLabel(m)} ${m.referencia ?? ''}`.toLowerCase().includes(buscar.toLowerCase())));
  const ing = (data ?? []).filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + Number(m.monto), 0);
  const eg = (data ?? []).filter((m) => m.tipo === 'egreso').reduce((s, m) => s + Number(m.monto), 0);

  return (
    <>
      {/* Cierre del mes */}
      <Card className="mb-4">
        <CardHeader title={`Cierre de ${mesNombre(mes)}`}
          description="Al cerrar, comparas el saldo real del banco contra el que calcula la app y el mes queda protegido: ya no se pueden mover sus gastos ni sus otros ingresos." />
        {cierre ? (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="success"><Lock className="mr-1 inline h-3.5 w-3.5" />Cerrado</Badge>
              <span className="text-sm text-fg-muted">el {dateTime(cierre.closed_at)}</span></div>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div><dt className="text-sm text-fg-muted">Entró</dt><dd className="font-semibold ob-num">{money0(cierre.totals.ingresos)}</dd></div>
              <div><dt className="text-sm text-fg-muted">Salió</dt><dd className="font-semibold ob-num">{money0(cierre.totals.gastos)}</dd></div>
              <div><dt className="text-sm text-fg-muted">Saldo según la app</dt><dd className="font-semibold ob-num">{cierre.estimated_balance != null ? money(cierre.estimated_balance) : '—'}</dd></div>
              <div><dt className="text-sm text-fg-muted">Saldo real en banco</dt><dd className="font-semibold ob-num">{cierre.bank_balance != null ? money(cierre.bank_balance) : '—'}</dd></div>
            </dl>
            {cierre.bank_balance != null && cierre.estimated_balance != null && (() => {
              const dif = Number(cierre.bank_balance) - Number(cierre.estimated_balance);
              return Math.abs(dif) < 1
                ? <Alert tone="success" title="El banco cuadra con la app" />
                : <Alert tone="warning" title={`Diferencia de ${money(Math.abs(dif))} (${dif < 0 ? 'hay menos' : 'hay más'} en el banco)`}>{cierre.notes ?? 'Suele ser una comisión, un pago o un cobro sin registrar.'}</Alert>;
            })()}
            {cierre.notes && Math.abs(Number(cierre.bank_balance ?? 0) - Number(cierre.estimated_balance ?? 0)) < 1 && <p className="text-sm text-fg-muted">{cierre.notes}</p>}
            {profile?.role === 'direccion' && <div><Button variant="ghost" size="sm" icon={<LockOpen className="h-4 w-4" />} onClick={() => setReabrir(cierre)}>Reabrir el mes</Button></div>}
          </div>
        ) : terminado ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base">El mes ya terminó y sigue abierto.</p>
            <Button icon={<CheckCircle2 className="h-5 w-5" />} onClick={() => setCerrar(true)}>Cerrar {mesNombre(mes).split(' ')[0]}</Button>
          </div>
        ) : <p className="text-base text-fg-muted">Este mes sigue en curso. Se puede cerrar a partir del día 1 del siguiente.</p>}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3" aria-label="Meses cerrados del año">
          {MESES.map((m, i) => {
            const k = mesKey(year, i + 1), c = d.closings.some((x) => x.month === k);
            return <span key={m} title={c ? 'Cerrado' : 'Abierto'} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c ? 'bg-success-100 text-success-700' : k <= hoy.slice(0, 7) ? 'bg-surface-sunken text-fg-muted' : 'text-fg-subtle'}`}>{c ? '✓ ' : ''}{m}</span>;
          })}
        </div>
      </Card>

      {/* Libro */}
      <Card padded={false} className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h3 className="font-heading text-lg font-bold">Libro de ingresos y egresos</h3>
            <p className="text-sm text-fg-muted">Cada movimiento de dinero del mes con su rubro y área. Descárgalo para el contador.</p>
          </div>
          <Button variant="secondary" icon={<Download className="h-5 w-5" />} disabled={!data?.length} onClick={() => downloadCsv(`libro-${mes}`, (data ?? []).map((m) => ({
            Fecha: m.fecha, Tipo: m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso', Rubro: rubroLabel(m), Area: m.area ? areaName(m.area) : 'General',
            Concepto: m.concepto, 'Cliente o proveedor': m.tercero ?? '', 'Forma de pago': FORMAS[m.forma ?? ''] ?? m.forma ?? '',
            'Factura o referencia': m.referencia ?? '', Origen: ORIGEN[m.origen] ?? m.origen, Monto: m.tipo === 'ingreso' ? Number(m.monto) : -Number(m.monto),
          })))}>Descargar para el contador</Button>
        </div>
        <div className="grid grid-cols-3 gap-3 border-t border-border p-4 sm:p-5">
          <div><p className="text-sm text-fg-muted">Entró</p><p className="font-bold ob-num text-success-700">{money0(ing)}</p></div>
          <div><p className="text-sm text-fg-muted">Salió</p><p className="font-bold ob-num text-danger-700">{money0(eg)}</p></div>
          <div><p className="text-sm text-fg-muted">Diferencia</p><p className={`font-bold ob-num ${ing - eg < 0 ? 'text-danger-700' : ''}`}>{ing - eg < 0 ? '−' : ''}{money0(Math.abs(ing - eg))}</p></div>
        </div>
      </Card>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented value={filtro} onChange={setFiltro} options={[{ id: 'todo', label: 'Todo' }, { id: 'ingreso', label: 'Ingresos' }, { id: 'egreso', label: 'Egresos' }]} />
        <Input aria-label="Buscar" placeholder="Buscar concepto, familia o proveedor" value={buscar} onChange={(e) => setBuscar(e.target.value)} className="max-w-xs" />
      </div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <Loading /> : (
        <>
          <Table rows={lista.slice(0, cuantos)} rowKey={(m) => String(m.k)} dense empty="Sin movimientos." columns={[
            { key: 'c', header: 'Concepto', cell: (m) => <div><p className="font-semibold">{m.concepto}</p><p className="text-sm font-normal text-fg-muted">{rubroLabel(m)}{m.area ? ` · ${areaName(m.area)}` : ''}{m.tercero ? ` · ${m.tercero}` : ''}</p></div> },
            { key: 'f', header: 'Fecha', cell: (m) => dateShort(m.fecha) },
            { key: 'o', header: 'Origen', hideOnMobile: true, cell: (m) => <span className="text-sm">{ORIGEN[m.origen]}{m.forma ? ` · ${FORMAS[m.forma] ?? m.forma}` : ''}</span> },
            { key: 'm', header: 'Monto', align: 'right', cell: (m) => <span className={`font-semibold ${m.tipo === 'ingreso' ? 'text-success-700' : 'text-danger-700'}`}>{m.tipo === 'ingreso' ? '+' : '−'}{money(Math.abs(Number(m.monto)))}</span> },
          ]} />
          {lista.length > cuantos && <div className="mt-3 text-center"><Button variant="secondary" onClick={() => setCuantos((n) => n + 200)}>Ver más ({lista.length - cuantos} restantes)</Button></div>}
        </>
      )}

      {cerrar && <CerrarModal mes={mes} ing={ing} eg={eg} onClose={() => setCerrar(false)} onSaved={() => { setCerrar(false); onChanged(); }} />}
      {reabrir && <ReabrirModal c={reabrir} onClose={() => setReabrir(null)} onSaved={() => { setReabrir(null); onChanged(); }} />}
    </>
  );
}

function CerrarModal({ mes, ing, eg, onClose, onSaved }: { mes: string; ing: number; eg: number; onClose: () => void; onSaved: () => void }) {
  const [saldo, setSaldo] = useState('');
  const [notas, setNotas] = useState('');
  const { busy, run } = useAction();
  const fin = finDeMes(mes);
  const { data: rev } = useAsync(async () => {
    const [cxp, venc, compras] = await Promise.all([
      must(supabase.from('payables').select('amount').eq('status', 'pendiente').lte('due_date', fin)),
      must(supabase.from('charges').select('amount').eq('status', 'vencido')),
      must(supabase.from('purchases').select('total').eq('status', 'por_pagar').lte('invoice_date', fin)),
    ]);
    const s = (r: unknown, k: string) => (r as Record<string, number>[]).reduce((a, x) => a + Number(x[k]), 0);
    return { cxp: (cxp as unknown[]).length, cxpM: s(cxp, 'amount'), venc: (venc as unknown[]).length, vencM: s(venc, 'amount'), compras: (compras as unknown[]).length, comprasM: s(compras, 'total') };
  }, [mes]);
  return (
    <Modal open onClose={onClose} title={`Cerrar ${mesNombre(mes)}`} size="lg"
      footer={<ConfirmFooter onCancel={onClose} confirmLabel="Cerrar el mes" loading={busy} onConfirm={async () => {
        const ok = await run(() => must(supabase.rpc('cerrar_mes', { p_mes: mes, p_saldo_banco: saldo === '' ? null : Number(saldo), p_notas: notas || null })), 'Mes cerrado');
        if (ok) onSaved();
      }} />}>
      <p className="mb-3 text-base">Antes de cerrar, revisa que todo lo del mes esté registrado:</p>
      <ul className="mb-4 grid gap-2 text-base">
        <li>✔︎ Entró <b className="ob-num">{money0(ing)}</b> y salió <b className="ob-num">{money0(eg)}</b>.</li>
        {rev && <>
          <li className={rev.cxp ? 'text-warning-700' : ''}>{rev.cxp ? '⚠︎' : '✔︎'} {rev.cxp ? `${rev.cxp} cuentas por pagar vencidas al cierre (${money0(rev.cxpM)}). Si ya se pagaron, márcalas en «Flujo de caja y pagos».` : 'Sin cuentas por pagar vencidas.'}</li>
          <li className={rev.compras ? 'text-warning-700' : ''}>{rev.compras ? '⚠︎' : '✔︎'} {rev.compras ? `${rev.compras} compras de mantenimiento sin marcar como pagadas (${money0(rev.comprasM)}).` : 'Compras de mantenimiento al día.'}</li>
          <li>{rev.venc ? 'ℹ︎' : '✔︎'} {rev.venc ? `${rev.venc} cobros vencidos de familias (${money0(rev.vencM)}). No impiden el cierre; se cobran después.` : 'Sin cobros vencidos.'}</li>
        </>}
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`Saldo real en bancos y caja al ${dateShort(fin)}`} hint="Del estado de cuenta. Opcional, pero sirve para encontrar lo que falta registrar.">
          {(f) => <Input {...f} type="number" step="0.01" value={saldo} onChange={(e) => setSaldo(e.target.value)} />}
        </Field>
        <Field label="Notas" hint="Ej. diferencia por comisiones del banco">{(f) => <Textarea {...f} rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />}</Field>
      </div>
      <p className="mt-3 text-sm text-fg-muted">Después de cerrar, los gastos y otros ingresos de este mes ya no se pueden cambiar. Solo Dirección puede reabrirlo.</p>
    </Modal>
  );
}

function ReabrirModal({ c, onClose, onSaved }: { c: Closing; onClose: () => void; onSaved: () => void }) {
  const [motivo, setMotivo] = useState('');
  const { busy, run } = useAction();
  return (
    <Modal open onClose={onClose} title={`Reabrir ${mesNombre(c.month)}`}
      footer={<ConfirmFooter onCancel={onClose} confirmLabel="Reabrir" danger loading={busy} onConfirm={async () => {
        const ok = await run(() => must(supabase.rpc('reabrir_mes', { p_mes: c.month, p_motivo: motivo })), 'Mes reabierto');
        if (ok) onSaved();
      }} />}>
      <p className="mb-3 text-base">El mes vuelve a quedar abierto para corregir gastos u otros ingresos. Queda registrado quién lo reabrió y por qué.</p>
      <Field label="Motivo" required>{(f) => <Textarea {...f} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. faltó registrar la factura de gas" />}</Field>
    </Modal>
  );
}
