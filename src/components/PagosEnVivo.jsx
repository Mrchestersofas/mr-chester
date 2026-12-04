// Archivo: src/components/PagosEnVivo.jsx
// Calendario de pagos de la empresa para el televisor (/tv): lo de hoy en grande, los próximos 7 días
// y el mes completo con el total de cada día, empresa y personales. Al pasar el mouse (o tocar) un día,
// el panel de la izquierda muestra todo lo que toca pagar ese día.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { agenda, ocurrencias, hoyISO, sumar, fecha, pesos, ICONO, DIAS } from '@/lib/agendaPagos'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const corto = v => v >= 1e6 ? '$' + (v / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + 'M' : v >= 1e3 ? '$' + Math.round(v / 1e3) + 'k' : v ? pesos(v) : ''
const ORO = '#C9A84C'

export default function PagosEnVivo({ onUso }) {
  const [items, setItems] = useState(null)
  const [sel, setSel] = useState(null)
  const [error, setError] = useState(null)

  async function cargar() {
    const hoy = hoyISO()
    const ini = `${hoy.slice(0, 8)}01`, finMes = fecha(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 1, 31)
    const desde = sumar(hoy, -20) < ini ? sumar(hoy, -20) : ini
    const hasta = sumar(hoy, 7) > finMes ? sumar(hoy, 7) : finMes
    const [p, m, prov, emp, np, cp] = await Promise.all([
      supabase.from('fin_pagos').select('*').eq('activo', true),
      supabase.from('fin_movimientos').select('pago_id, periodo, valor').gte('periodo', sumar(desde, -40)),
      supabase.from('compra_proveedores').select('id, nombre, dias, costo_fijo, activo, insumos:compra_insumos(precio, cantidad, activo)').eq('activo', true),
      supabase.from('nom_empleados').select('id, nombre, cargo, salario, activo, dia_pago1, dia_pago2').eq('activo', true),
      supabase.from('nom_pagos').select('empleado_id, periodo, total').gte('periodo', sumar(desde, -40)),
      supabase.from('compra_pedidos').select('proveedor_id, fecha, total').gte('fecha', sumar(desde, -7)),
    ])
    if (p.error) { setError(p.error.message); return }
    const movs = m.data || []
    const lista = agenda({ pagos: p.data || [], movs, provs: prov.data || [], emps: emp.data || [], nomPagos: np.data || [], compras: cp.data || [] }, desde, hasta)
    for (const pg of (p.data || []).filter(x => x.ambito === 'personal'))
      for (const per of ocurrencias(pg, desde, hasta)) {
        const mv = movs.find(x => x.pago_id === pg.id && x.periodo === per)
        lista.push({ key: 'pp' + pg.id + per, fecha: per, tipo: 'pago', personal: true, concepto: pg.concepto, detalle: 'Personal', valor: Number(pg.valor) || 0, hecho: !!mv })
      }
    lista.sort((a, b) => a.fecha.localeCompare(b.fecha))
    setItems({ hoy, ini, finMes, lista })
    setError(null)
  }
  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 5 * 60000)
    return () => clearInterval(t)
  }, [])

  if (error) return <div className='text-red-400 text-xl p-6'>No se pudo cargar el calendario de pagos: {error}</div>
  if (!items) return <div className='text-gray-400 text-2xl p-8'>Cargando calendario de pagos…</div>

  const { hoy, ini, finMes, lista } = items
  const pend = xs => xs.filter(x => !x.hecho).reduce((s, x) => s + x.valor, 0)
  const deHoy = lista.filter(x => x.fecha === hoy)
  const vencidos = lista.filter(x => x.fecha < hoy && x.fecha >= sumar(hoy, -20) && !x.hecho && x.tipo !== 'compra')
  const semana = Array.from({ length: 7 }, (_, i) => sumar(hoy, i + 1))
  const mes = lista.filter(x => x.fecha >= ini && x.fecha <= finMes)
  const porDia = {}
  mes.forEach(x => { (porDia[x.fecha] = porDia[x.fecha] || []).push(x) })
  const tot = f => (porDia[f] || []).reduce((s, x) => s + x.valor, 0)
  const max = Math.max(1, ...Object.keys(porDia).map(tot))
  const [y, mm] = hoy.split('-').map(Number)
  const offset = (new Date(ini + 'T12:00:00Z').getUTCDay() + 6) % 7
  const nDias = Number(finMes.slice(8))
  const celdas = [...Array(offset).fill(null), ...Array.from({ length: nDias }, (_, i) => `${hoy.slice(0, 8)}${String(i + 1).padStart(2, '0')}`)]
  const icono = x => x.personal ? '👪' : ICONO[x.tipo]
  const iconos = xs => [...new Set(xs.map(icono))].join('')
  const ver = sel || hoy
  const delDia = lista.filter(x => x.fecha === ver)
  const marcar = f => { setSel(f); onUso && onUso() }
  const nombreDia = f => { const d = new Date(f + 'T12:00:00Z'); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()].toLowerCase()}` }
  const caja = { background: '#15151c', border: '1px solid #26262f', borderRadius: 18 }

  return (
    <div className='grid gap-4' style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.35fr)' }}>
      {/* HOY */}
      <section style={caja} className='p-6'>
        <div className='text-sm uppercase tracking-widest text-gray-400'>{ver === hoy ? 'Pagos de hoy' : <>Pagos del <span style={{ color: ORO }}>{nombreDia(ver)}</span></>}</div>
        <div className='text-7xl font-bold tabular-nums mt-2' style={{ color: pend(delDia) ? ORO : '#22c55e' }}>{pend(delDia) ? pesos(pend(delDia)) : delDia.length ? '✓ Pagado' : '✓ Al día'}</div>
        <div className='mt-5 space-y-2'>
          {delDia.length === 0 && <div className='text-2xl text-gray-500'>{ver === hoy ? 'Hoy no hay pagos programados' : 'Ese día no hay pagos'}</div>}
          {delDia.map(x => (
            <div key={x.key} className='flex items-center justify-between gap-3 text-3xl'>
              <span className={`truncate ${x.hecho ? 'line-through text-gray-500' : ''}`}>{icono(x)} {x.concepto}</span>
              <span className={`tabular-nums font-semibold ${x.hecho ? 'text-green-400' : ''}`}>{x.hecho ? '✓' : pesos(x.valor)}</span>
            </div>
          ))}
        </div>
        {vencidos.length > 0 && (
          <div className='mt-6 rounded-xl p-4' style={{ background: '#3a1518' }}>
            <div className='text-xl font-bold text-red-300'>⚠️ Vencidos sin registrar · {pesos(pend(vencidos))}</div>
            <div className='text-lg text-red-200 mt-1 truncate'>{vencidos.slice(0, 4).map(x => x.concepto).join(' · ')}{vencidos.length > 4 ? ` · +${vencidos.length - 4}` : ''}</div>
          </div>
        )}
        <div className='mt-6 text-sm uppercase tracking-widest text-gray-400 mb-2'>Próximos 7 días · {pesos(semana.reduce((s, f) => s + pend(lista.filter(x => x.fecha === f)), 0))}</div>
        <div className='grid grid-cols-7 gap-2'>
          {semana.map(f => {
            const xs = lista.filter(x => x.fecha === f), v = pend(xs)
            return (
              <div key={f} onMouseEnter={() => marcar(f)} onMouseLeave={() => setSel(null)} onClick={() => marcar(f)} className='rounded-xl p-2 py-4 text-center cursor-pointer' style={{ background: '#1d1d26', outline: sel === f ? `2px solid ${ORO}` : 'none' }}>
                <div className='text-sm text-gray-400 capitalize'>{DIAS[new Date(f + 'T12:00:00Z').getUTCDay()].slice(0, 3)} {Number(f.slice(8))}</div>
                <div className='text-2xl font-bold tabular-nums mt-1' style={{ color: v ? '#f5f5f5' : '#555' }}>{v ? corto(v) : '—'}</div>
                <div className='text-base mt-1'>{iconos(xs)}</div>
              </div>
            )
          })}
        </div>
      </section>

      {/* MES */}
      <section style={caja} className='p-6'>
        <div className='flex items-baseline justify-between'>
          <div className='text-3xl font-bold'>{MESES[mm - 1]} {y}</div>
          <div className='text-lg text-gray-400'>Total {pesos(mes.reduce((s, x) => s + x.valor, 0))} · falta <b style={{ color: ORO }}>{pesos(pend(mes))}</b></div>
        </div>
        <div className='grid grid-cols-7 gap-2 mt-4 text-center'>
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => <div key={d} className='text-sm text-gray-500 font-semibold'>{d}</div>)}
          {celdas.map((f, i) => {
            if (!f) return <div key={'v' + i} />
            const t = tot(f), xs = porDia[f] || [], hecho = xs.length > 0 && xs.every(x => x.hecho), pasado = f < hoy
            const a = t ? 0.15 + 0.75 * (t / max) : 0
            return (
              <div key={f} onMouseEnter={() => marcar(f)} onMouseLeave={() => setSel(null)} onClick={() => marcar(f)} className='rounded-xl flex flex-col items-center justify-center cursor-pointer' style={{
                height: 'clamp(74px, 11vh, 120px)', opacity: pasado && !xs.some(x => !x.hecho && x.tipo !== 'compra') ? 0.45 : 1,
                background: hecho ? '#12351f' : t ? `rgba(201,168,76,${a})` : '#1a1a22',
                outline: sel === f ? '3px solid #fff' : f === hoy ? `3px solid ${ORO}` : 'none', color: a > 0.55 && !hecho ? '#111' : '#f5f5f5',
              }}>
                <div className='text-base font-semibold leading-none'>{Number(f.slice(8))}</div>
                {t > 0 && <div className='text-2xl font-bold tabular-nums leading-tight mt-1'>{hecho ? '✓' : corto(t)}</div>}
                {t > 0 && <div className='text-sm leading-none mt-1'>{iconos(xs)}</div>}
              </div>
            )
          })}
        </div>
        <div className='text-sm text-gray-500 mt-3'>👷 Nómina · 🏠 Fijos · 🛒 Compras · 👪 Personal · pasa el mouse por un día para ver el detalle · verde = pagado</div>
      </section>
    </div>
  )
}
