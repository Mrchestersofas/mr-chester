import { useEffect, useState } from 'react'
import { VERDE, ROJO, DORADO, CREMA, pesos, hoyISO, Tarjeta, Boton, Modal } from '@/lib/gunter'
import { rango } from './GunVentas'

/* Finanzas de Günter: estado de resultados del periodo (ventas − costo de lo vendido − gastos − mermas),
   la utilidad y el reparto 50/50 entre Joseph y Juan Pablo. Admin registra los gastos (arriendo, nómina…).
   La inversión (fachada, equipos) va aparte: no resta a la utilidad del mes, pero se lleva la cuenta. */

const CATS = [['arriendo', '🏠', 'Arriendo'], ['servicios', '💡', 'Servicios'], ['nomina', '👤', 'Nómina'], ['publicidad', '📣', 'Publicidad'], ['otros', '🧾', 'Otros'], ['inversion', '🏗️', 'Inversión']]
const RAPIDOS = [['arriendo', 'Arriendo del local', 500000], ['servicios', 'Servicios (luz, agua, gas)', 200000], ['nomina', 'Salario del empleado', 2000000]]

export default function GunFinanzas({ rpc, yo }) {
  const [per, setPer] = useState('mes')
  const [r, setR] = useState(null)
  const [nuevo, setNuevo] = useState(null)
  const [msg, setMsg] = useState(null)
  async function cargar() { const [d, h] = rango(per); try { setR(await rpc('gun_reporte', { p_desde: d, p_hasta: h }, false)) } catch (e) { setMsg(e.message) } }
  useEffect(() => { setR(null); cargar() }, [per])

  async function guardar() {
    try { await rpc('gun_gasto', { p: { ...nuevo, valor: Number(nuevo.valor) } }, false); setNuevo(null); cargar() } catch (e) { setMsg(e.message) }
  }
  async function borrar(g) { if (!window.confirm(`¿Borrar el gasto "${g.concepto || g.categoria}" de ${pesos(g.valor)}?`)) return; try { await rpc('gun_borrar_gasto', { p_id: g.id }, false); cargar() } catch (e) { setMsg(e.message) } }

  const gastos = r?.gastos || []
  const porCat = c => gastos.filter(g => g.categoria === c).reduce((a, g) => a + Number(g.valor), 0)
  const operativos = CATS.filter(c => c[0] !== 'inversion').reduce((a, c) => a + porCat(c[0]), 0)
  const bruta = r ? r.ventas - r.costo : 0
  const utilidad = r ? bruta - operativos - Number(r.mermas || 0) : 0
  const Fila = ({ l, v, neg, fuerte, color }) => <div className={`flex justify-between py-1.5 ${fuerte ? 'border-t font-bold text-lg' : 'text-sm'}`}><span>{l}</span><span style={{ color: color || (neg ? ROJO : undefined) }}>{neg && v ? '− ' : ''}{pesos(Math.abs(v))}</span></div>

  return (
    <div className='space-y-4'>
      <div className='flex gap-2'>{[['mes', 'Este mes'], ['ant', 'Mes pasado']].map(([k, l]) => <button key={k} onClick={() => setPer(k)} className='rounded-full px-4 py-2 text-sm font-semibold' style={per === k ? { background: VERDE, color: '#fff' } : { background: '#fff', color: VERDE }}>{l}</button>)}</div>
      {msg && <p className='text-sm' style={{ color: ROJO }}>{msg}</p>}
      {!r ? <p className='text-gray-500'>Cargando…</p> : <>
        <div className='rounded-2xl p-5 text-white' style={{ background: utilidad >= 0 ? VERDE : ROJO }}>
          <div className='text-sm opacity-80'>{utilidad >= 0 ? 'Utilidad del periodo' : 'Pérdida del periodo'}</div>
          <div className='text-4xl font-bold'>{pesos(Math.abs(utilidad))}</div>
          <div className='grid grid-cols-2 gap-3 mt-3'>
            <div className='rounded-xl p-3' style={{ background: 'rgba(255,255,255,.15)' }}><div className='text-xs opacity-80'>Joseph · 50%</div><b className='text-xl'>{pesos(utilidad / 2)}</b></div>
            <div className='rounded-xl p-3' style={{ background: 'rgba(255,255,255,.15)' }}><div className='text-xs opacity-80'>Juan Pablo · 50%</div><b className='text-xl'>{pesos(utilidad / 2)}</b></div>
          </div>
        </div>

        <Tarjeta>
          <h2 className='font-bold mb-1'>Estado de resultados</h2>
          <Fila l={`🌭 Ventas (${r.n})`} v={r.ventas} color={VERDE} />
          <Fila l='📦 Costo de lo vendido' v={r.costo} neg />
          <Fila l={`Utilidad bruta (${r.ventas ? Math.round(bruta / r.ventas * 100) : 0}%)`} v={bruta} fuerte />
          {CATS.filter(c => c[0] !== 'inversion').map(([k, ic, l]) => porCat(k) ? <Fila key={k} l={`${ic} ${l}`} v={porCat(k)} neg /> : null)}
          {Number(r.mermas) > 0 && <Fila l='🗑️ Mermas' v={r.mermas} neg />}
          <Fila l={utilidad >= 0 ? 'Utilidad' : 'Pérdida'} v={utilidad} fuerte color={utilidad >= 0 ? VERDE : ROJO} />
          {r.costo === 0 && r.ventas > 0 && <p className='text-xs text-gray-500 mt-2'>El costo sale en $0 porque todavía no hay compras con precio. Registra las compras con su valor y el costo se calcula solo.</p>}
        </Tarjeta>

        <div className='grid grid-cols-2 gap-3'>
          <div className='rounded-2xl p-3' style={{ background: CREMA }}><div className='text-xs text-gray-600'>🚚 Compras del periodo</div><b className='text-lg'>{pesos(r.compras)}</b><div className='text-[11px] text-gray-500'>plata que salió en mercancía</div></div>
          <div className='rounded-2xl p-3' style={{ background: CREMA }}><div className='text-xs text-gray-600'>🏗️ Inversión del periodo</div><b className='text-lg'>{pesos(porCat('inversion'))}</b><div className='text-[11px] text-gray-500'>fachada, equipos (mitad y mitad)</div></div>
        </div>

        <Tarjeta>
          <div className='flex justify-between items-center mb-2'><h2 className='font-bold'>Gastos</h2>{yo.rol === 'admin' && <Boton className='!py-2 text-sm' onClick={() => setNuevo({ fecha: hoyISO(), categoria: 'otros', concepto: '', valor: '' })}>+ Gasto</Boton>}</div>
          {yo.rol === 'admin' && <div className='flex gap-2 overflow-x-auto pb-2'>{RAPIDOS.map(([c, t, v]) => <button key={t} onClick={() => setNuevo({ fecha: hoyISO(), categoria: c, concepto: t, valor: String(v) })} className='flex-none text-xs rounded-full border px-3 py-1.5'>+ {t}</button>)}</div>}
          {gastos.length === 0 ? <p className='text-sm text-gray-500'>Sin gastos en este periodo.</p> : gastos.map(g => (
            <div key={g.id} className='flex justify-between gap-2 text-sm border-b py-2'>
              <span>{CATS.find(c => c[0] === g.categoria)?.[1]} {g.concepto || CATS.find(c => c[0] === g.categoria)?.[2]}<span className='block text-xs text-gray-500'>{g.fecha} · {g.usuario}</span></span>
              <span className='text-right'><b>{pesos(g.valor)}</b>{yo.rol === 'admin' && <button onClick={() => borrar(g)} className='block text-xs underline' style={{ color: ROJO }}>Borrar</button>}</span>
            </div>
          ))}
        </Tarjeta>
      </>}

      {nuevo && (
        <Modal titulo='Registrar gasto' cerrar={() => setNuevo(null)}>
          <div className='grid grid-cols-3 gap-2'>{CATS.map(([k, ic, l]) => <button key={k} onClick={() => setNuevo({ ...nuevo, categoria: k })} className='rounded-xl py-2 text-xs font-semibold border' style={nuevo.categoria === k ? { background: VERDE, color: '#fff', borderColor: VERDE } : {}}><span className='text-xl block'>{ic}</span>{l}</button>)}</div>
          <input value={nuevo.concepto} onChange={e => setNuevo({ ...nuevo, concepto: e.target.value })} placeholder='Concepto' className='w-full' />
          <input inputMode='numeric' value={nuevo.valor} onChange={e => setNuevo({ ...nuevo, valor: e.target.value.replace(/\D/g, '') })} placeholder='Valor $' className='w-full' style={{ fontSize: 18 }} />
          <input type='date' value={nuevo.fecha} onChange={e => setNuevo({ ...nuevo, fecha: e.target.value })} className='w-full' />
          <Boton className='w-full' disabled={!(Number(nuevo.valor) > 0)} onClick={guardar}>Guardar</Boton>
        </Modal>
      )}
    </div>
  )
}
