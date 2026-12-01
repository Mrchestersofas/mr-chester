import { useEffect, useState } from 'react'
import { VERDE, ROJO, DORADO, pesos, fecha, Tarjeta, Cifra } from '@/lib/gunter'

/* Ventas: cuánto se vende por día, por hora, por medio de pago y qué productos se mueven más.
   Admin puede anular una venta equivocada (devuelve lo descontado al inventario). */

export const PERIODOS = [['hoy', 'Hoy'], ['7', '7 días'], ['mes', 'Este mes'], ['ant', 'Mes pasado']]
export function rango(k) {
  const hoy = new Date(Date.now() - 5 * 3600 * 1000); const iso = d => d.toISOString().slice(0, 10)
  if (k === 'hoy') return [iso(hoy), iso(hoy)]
  if (k === '7') return [iso(new Date(hoy.getTime() - 6 * 86400000)), iso(hoy)]
  const y = hoy.getUTCFullYear(), m = hoy.getUTCMonth()
  if (k === 'mes') return [iso(new Date(Date.UTC(y, m, 1))), iso(hoy)]
  return [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))]
}
const IC = { Efectivo: '💵', Datáfono: '💳', Nequi: '📱', Transferencia: '📲', Rappi: '🛵', Otro: '•' }
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

function Barras({ filas, color = VERDE }) {
  const max = Math.max(1, ...filas.map(f => f[1]))
  return <div className='space-y-1'>{filas.map(([l, v]) => (
    <div key={l} className='flex items-center gap-2 text-sm'><span className='w-16 text-gray-600 flex-none'>{l}</span>
      <div className='flex-1 h-5 rounded bg-gray-100 overflow-hidden'><div className='h-full rounded' style={{ width: `${v / max * 100}%`, background: color }} /></div>
      <b className='w-24 text-right flex-none'>{pesos(v)}</b></div>))}</div>
}

export default function GunVentas({ datos, rpc, yo }) {
  const [per, setPer] = useState('7')
  const [r, setR] = useState(null)
  const [msg, setMsg] = useState(null)
  async function cargar() { const [d, h] = rango(per); try { setR(await rpc('gun_reporte', { p_desde: d, p_hasta: h }, false)) } catch (e) { setMsg(e.message) } }
  useEffect(() => { setR(null); cargar() }, [per])
  async function anular(v) {
    if (!window.confirm(`¿Anular la venta de ${pesos(v.total)}? Lo que se descontó vuelve al inventario.`)) return
    try { await rpc('gun_anular_venta', { p_venta: v.id }); cargar() } catch (e) { setMsg(e.message) }
  }

  return (
    <div className='space-y-4'>
      <div className='flex gap-2 overflow-x-auto'>{PERIODOS.map(([k, l]) => <button key={k} onClick={() => setPer(k)} className='flex-none rounded-full px-4 py-2 text-sm font-semibold' style={per === k ? { background: VERDE, color: '#fff' } : { background: '#fff', color: VERDE }}>{l}</button>)}</div>
      {msg && <p className='text-sm' style={{ color: ROJO }}>{msg}</p>}
      {!r ? <p className='text-gray-500'>Cargando…</p> : <>
        <div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
          <Cifra t='Ventas' v={pesos(r.ventas)} s={`${r.n} ventas`} />
          <Cifra t='Ticket promedio' v={pesos(r.n ? r.ventas / r.n : 0)} />
          <Cifra t='Costo de lo vendido' v={pesos(r.costo)} color={ROJO} />
          <Cifra t='Margen bruto' v={r.ventas ? Math.round((r.ventas - r.costo) / r.ventas * 100) + '%' : '—'} s={pesos(r.ventas - r.costo)} color={DORADO} />
        </div>
        {r.por_dia.length > 1 && <Tarjeta><h2 className='font-bold mb-2'>Por día</h2><Barras filas={r.por_dia.map(d => [`${DIA[new Date(d.dia + 'T12:00:00Z').getUTCDay()]} ${Number(d.dia.slice(8))}`, d.total])} /></Tarjeta>}
        {Object.keys(r.por_hora).length > 0 && <Tarjeta><h2 className='font-bold mb-2'>Por hora</h2><Barras color={ROJO} filas={Object.entries(r.por_hora).sort((a, b) => a[0] - b[0]).map(([h, t]) => [`${((Number(h) + 11) % 12) + 1} ${Number(h) < 12 ? 'a. m.' : 'p. m.'}`, t])} /></Tarjeta>}
        <Tarjeta>
          <h2 className='font-bold mb-2'>Productos más vendidos</h2>
          {r.por_producto.length === 0 ? <p className='text-sm text-gray-500'>Sin ventas en este periodo.</p> : r.por_producto.map((p, k) => (
            <div key={p.nombre} className='flex justify-between text-sm py-1.5 border-b last:border-0'><span>{k < 3 ? ['🥇', '🥈', '🥉'][k] : '•'} {p.nombre} <span className='text-gray-500'>· {p.cant} und</span></span><b>{pesos(p.total)}</b></div>))}
        </Tarjeta>
        {Object.keys(r.por_medio).length > 0 && <Tarjeta><h2 className='font-bold mb-2'>Por medio de pago</h2>
          {Object.entries(r.por_medio).sort((a, b) => b[1] - a[1]).map(([m, t]) => <div key={m} className='flex justify-between text-sm py-1.5 border-b last:border-0'><span>{IC[m] || '•'} {m}</span><b>{pesos(t)} <span className='text-gray-500 font-normal'>({Math.round(t / r.ventas * 100)}%)</span></b></div>)}
        </Tarjeta>}
      </>}
      <Tarjeta>
        <h2 className='font-bold mb-2'>Últimas ventas</h2>
        {datos.ultimas_ventas.length === 0 ? <p className='text-sm text-gray-500'>Sin ventas todavía.</p> : datos.ultimas_ventas.map(v => (
          <div key={v.id} className='flex justify-between gap-3 text-sm border-b py-2' style={v.anulada ? { opacity: .45, textDecoration: 'line-through' } : {}}>
            <div className='min-w-0'><div className='truncate'>{v.items.map(x => `${x.cant} ${x.nombre}`).join(', ')}</div><div className='text-xs text-gray-500'>{fecha(v.fecha)} · {v.medio} · {v.usuario}</div></div>
            <div className='text-right flex-none'><b>{pesos(v.total)}</b>{yo.rol === 'admin' && !v.anulada && <button onClick={() => anular(v)} className='block text-xs underline' style={{ color: ROJO }}>Anular</button>}</div>
          </div>
        ))}
      </Tarjeta>
    </div>
  )
}
