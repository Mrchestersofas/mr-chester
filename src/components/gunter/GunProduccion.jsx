import { useState } from 'react'
import { VERDE, ROJO, CREMA, cant, Modal, Boton, Tarjeta } from '@/lib/gunter'
import { usePlan, ListaHoy } from './GunPlanear'

/* Producción: lo que se prepara en el local (ej. la salsa curry) a partir de sus ingredientes,
   y las mermas (lo que se daña, se quema o se bota). Todo mueve el inventario. */

export default function GunProduccion({ datos, rpc }) {
  const ins = datos.insumos.filter(i => i.activo)
  const nombre = id => ins.find(i => i.id === id)?.nombre || '—'
  const unidad = id => ins.find(i => i.id === id)?.unidad
  const preparados = ins.filter(i => Object.keys(i.receta || {}).length > 0)
  const [prep, setPrep] = useState(null)
  const [cantidad, setCantidad] = useState('')
  const [merma, setMerma] = useState(false)
  const [m, setM] = useState({ insumo: '', cantidad: '', nota: '' })
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [h] = usePlan(rpc)

  async function hacer(fn, args, ok) {
    setOcupado(true); setMsg(null)
    try { await rpc(fn, args); setMsg({ ok: true, t: ok }); setPrep(null); setMerma(false); setM({ insumo: '', cantidad: '', nota: '' }) } catch (e) { setMsg({ ok: false, t: e.message }) }
    setOcupado(false)
  }
  const factor = prep ? Number(cantidad || 0) / (prep.rinde || 1) : 0

  return (
    <div className='space-y-4'>
      {msg && <p className='rounded-xl p-3 font-semibold' style={msg.ok ? { background: '#E5F3E8', color: '#1E6B35' } : { background: '#FDECEC', color: '#9B1C1C' }}>{msg.t}</p>}

      <Tarjeta><h2 className='font-bold mb-2' style={{ color: VERDE }}>📝 Lista de hoy</h2>{h ? <ListaHoy datos={datos} h={h} /> : <p className='text-sm text-gray-500'>Cargando…</p>}</Tarjeta>

      <h2 className='font-bold text-lg' style={{ color: VERDE }}>🔥 Preparar</h2>
      {preparados.length === 0 ? <p className='text-sm text-gray-500'>No hay preparaciones. En Ajustes → Insumos, a un insumo (ej. una salsa) le pones su receta y queda aquí.</p> :
        <div className='grid gap-3' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
          {preparados.map(p => (
            <button key={p.id} onClick={() => { setPrep(p); setCantidad(String(p.rinde || '')) }} className='bg-white rounded-2xl p-4 text-left shadow-sm' style={{ border: '1px solid #EADFC4' }}>
              <div className='text-3xl'>🥣</div>
              <div className='font-bold text-lg'>{p.nombre}</div>
              <div className='text-sm' style={{ color: p.minimo && p.stock <= p.minimo ? ROJO : '#555' }}>Hay {cant(p.stock, p.unidad)}</div>
              <div className='text-sm font-semibold mt-2' style={{ color: VERDE }}>+ Preparar</div>
            </button>
          ))}
        </div>}

      <h2 className='font-bold text-lg pt-2' style={{ color: VERDE }}>🗑️ Merma</h2>
      <Tarjeta>
        <p className='text-sm text-gray-600 mb-3'>Si algo se dañó, se quemó, se cayó o se venció, regístralo aquí. Así el inventario cuadra y sabemos cuánto se pierde.</p>
        <Boton color={ROJO} onClick={() => setMerma(true)}>Registrar merma</Boton>
      </Tarjeta>

      {prep && (
        <Modal titulo={`Preparar ${prep.nombre}`} cerrar={() => setPrep(null)}>
          <label className='block text-sm font-semibold'>¿Cuánto salió? ({prep.unidad})
            <input inputMode='decimal' value={cantidad} onChange={e => setCantidad(e.target.value)} className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} />
          </label>
          <div className='rounded-xl p-3 text-sm' style={{ background: CREMA }}>
            <b>Se usa:</b>
            {Object.entries(prep.receta).map(([id, q]) => <div key={id}>• {cant(q * factor, unidad(id))} de {nombre(id)}</div>)}
          </div>
          <Boton className='w-full' disabled={ocupado || !(Number(cantidad) > 0)} onClick={() => hacer('gun_producir', { p_insumo: prep.id, p_cantidad: Number(cantidad) }, `✓ Quedaron ${cant(Number(cantidad), prep.unidad)} de ${prep.nombre}.`)}>Registrar</Boton>
        </Modal>
      )}

      {merma && (
        <Modal titulo='Registrar merma' cerrar={() => setMerma(false)}>
          <label className='block text-sm font-semibold'>¿Qué se perdió?
            <select value={m.insumo} onChange={e => setM({ ...m, insumo: e.target.value })} className='w-full mt-1'>
              <option value=''>Escoge…</option>
              {ins.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}
            </select>
          </label>
          <label className='block text-sm font-semibold'>¿Cuánto? {m.insumo && `(${unidad(m.insumo)})`}
            <input inputMode='decimal' value={m.cantidad} onChange={e => setM({ ...m, cantidad: e.target.value })} className='w-full mt-1' />
          </label>
          <input value={m.nota} onChange={e => setM({ ...m, nota: e.target.value })} placeholder='¿Por qué? Ej. se quemó, se venció' className='w-full' />
          <Boton color={ROJO} className='w-full' disabled={ocupado || !m.insumo || !(Number(m.cantidad) > 0)} onClick={() => hacer('gun_merma', { p_insumo: m.insumo, p_cantidad: Number(m.cantidad), p_nota: m.nota }, '✓ Merma registrada.')}>Registrar merma</Boton>
        </Modal>
      )}
    </div>
  )
}
