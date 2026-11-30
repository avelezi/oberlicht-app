import { useState } from 'react';
import { Card, CardHeader, Segmented, Table } from '@/design-system';
import { money0 } from '@/lib/format';
import { MESES, alumnosMes, k$, mesKey, mesNombre, totalesMes, utilidadPorArea, type AreaUtil } from '@/lib/finanzas';
import { HBars } from '@/components/charts';
import type { FinData } from '../Finanzas';

const signo = (n: number) => `${n < 0 ? '−' : ''}${money0(Math.abs(n))}`;

/** Cuánto deja cada área: sus ingresos, sus gastos directos y su parte de los gastos generales. */
export function PorArea({ d, mes, year, areas, areaName }: { d: FinData; mes: string; year: number; areas: string[]; areaName: (c: string) => string }) {
  const [periodo, setPeriodo] = useState('mes');
  const meses = periodo === 'mes' ? [mes] : Array.from({ length: Number(mes.slice(5, 7)) }, (_, i) => mesKey(year, i + 1));
  const t = totalesMes(d.rows, meses);
  // Alumnos: en el mes, los del mes; en el acumulado, el promedio mensual
  const alumnos = Object.fromEntries(areas.map((a) => [a, Math.round(meses.reduce((s, m) => s + alumnosMes(d.alumnos, m, a), 0) / meses.length)]));
  const { filas, general } = utilidadPorArea(t, areas, alumnos, d.cfg.reparto);
  const rows: AreaUtil[] = [...filas.sort((a, b) => b.utilidad - a.utilidad), ...(general.ingresos || general.generales ? [general] : [])];
  const total = rows.reduce((s, r) => s + r.utilidad, 0);
  const titulo = periodo === 'mes' ? mesNombre(mes) : `enero a ${MESES[Number(mes.slice(5, 7)) - 1].toLowerCase()} ${year}`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={periodo} onChange={setPeriodo} options={[{ id: 'mes', label: 'Solo el mes' }, { id: 'anio', label: 'Acumulado del año' }]} />
        <p className="text-sm text-fg-muted">Gastos generales repartidos {d.cfg.reparto === 'alumnos' ? 'según los alumnos de cada área' : 'según lo que vende cada área'} (se cambia en Ajustes).</p>
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_1.6fr]">
        <Card>
          <CardHeader title="Utilidad por área" description={titulo} />
          <ul className="grid gap-3">
            {rows.map((r) => {
              const max = Math.max(1, ...rows.map((x) => Math.abs(x.utilidad)));
              return (
                <li key={r.area}>
                  <div className="flex justify-between gap-2 text-base"><span>{areaName(r.area)}</span><span className={`font-semibold ob-num ${r.utilidad < 0 ? 'text-danger-700' : 'text-success-700'}`}>{signo(r.utilidad)}</span></div>
                  <div className="mt-1 h-2.5 rounded-full bg-surface-sunken">
                    <div className="h-full rounded-full" style={{ width: `${(Math.abs(r.utilidad) / max) * 100}%`, background: r.utilidad < 0 ? 'var(--ob-danger-500)' : `var(--ob-area-${r.area}, var(--chart-1))` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 border-t border-border pt-3 text-base font-semibold">Total del club: <span className={`ob-num ${total < 0 ? 'text-danger-700' : 'text-success-700'}`}>{signo(total)}</span></p>
        </Card>
        <Card>
          <CardHeader title="Qué vende cada área" description="Ingresos cobrados en el periodo." />
          <HBars format={(n) => k$(n)} data={rows.filter((r) => r.ingresos > 0).map((r) => ({ label: areaName(r.area), value: r.ingresos }))} />
        </Card>
      </div>
      <Table rows={rows} rowKey={(r) => r.area} columns={[
        { key: 'a', header: 'Área', cell: (r) => <span className="font-semibold">{areaName(r.area)}</span> },
        { key: 'i', header: 'Ingresos', align: 'right', cell: (r) => money0(r.ingresos) },
        { key: 'd', header: 'Gastos propios', align: 'right', cell: (r) => money0(r.directos) },
        { key: 'c', header: 'Contribución', align: 'right', hideOnMobile: true, cell: (r) => signo(r.contribucion) },
        { key: 'g', header: 'Parte de gastos generales', align: 'right', cell: (r) => money0(r.generales) },
        { key: 'u', header: 'Utilidad', align: 'right', cell: (r) => <span className={`font-bold ${r.utilidad < 0 ? 'text-danger-700' : 'text-success-700'}`}>{signo(r.utilidad)}</span> },
        { key: 'm', header: 'Margen', align: 'right', hideOnMobile: true, cell: (r) => (r.ingresos ? `${r.margen.toFixed(0)}%` : '—') },
        { key: 'al', header: periodo === 'mes' ? 'Alumnos' : 'Alumnos (prom.)', align: 'right', cell: (r) => r.alumnos || '—' },
        { key: 'pa', header: 'Utilidad por alumno', align: 'right', hideOnMobile: true, cell: (r) => (r.alumnos ? signo(r.utilidad / r.alumnos / meses.length) : '—') },
      ]} />
      <Card className="mt-4">
        <p className="text-sm text-fg-muted">
          <b>Gastos propios</b>: lo que se pagó con el área marcada (por ejemplo, nómina de coaches de natación o gas de la alberca). Para que esto salga bien,
          al capturar una cuenta por pagar elige su área en «Flujo de caja y pagos». <b>Gastos generales</b>: renta, servicios, administración y todo gasto sin área.
          {' '}<b>Club en general</b>: ingresos que no son de un área (casilleros, eventos del club).
          {periodo === 'anio' && ' La utilidad por alumno es por mes.'}
        </p>
      </Card>
    </>
  );
}
