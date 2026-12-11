import { useState } from 'react'
import { CARAMELO, gramos, colorNuez, Modal } from '@/lib/nuts'

/* Conteo físico del inventario: la persona cuenta lo que hay y lo escribe. Lo que se escribe reemplaza
   lo que dice el sistema (la diferencia queda como ajuste con su nombre y hora) y a Joseph le llega el aviso.
   Lo que se deja en blanco no cambia. "Bandeja que no está en el sistema" crea una bandeja nueva con esos gramos. */

export default function Conteo({ datos, rpc, cerrar }) {
  const simple = !!datos.yo?.simple
  const produce = datos.yo?.bodega_bandeja && datos.yo?.rol !== 'vendedora' && !simple
  const nueces = produce ? datos.nueces.filter(n => n.activo) : []
  const productos = datos.productos.filter(p => p.activo)
  const [nz, setNz] = useState({})
  const [pr, setPr] = useState({})
  const [ocupado, setOcupado] = useState(false)
  const [err, setErr] = useState(null)
  const [hecho, setHecho] = useState(null)
  const setN = (id, k, v) => setNz(o => ({ ...o, [id]: { ...(o[id] || {}), [k]: v } }))
  const hayAlgo = Object.values(nz).some(o => Object.values(o).some(v => v !== '')) || Object.values(pr).some(v => v !== '')

  async function guardar() {
    setOcupado(true); setErr(null)
    try {
      const limpio = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''))
      const nueces = Object.fromEntries(Object.entries(nz).map(([id, o]) => [id, limpio(o)]).filter(([, o]) => Object.keys(o).length))
      const r = await rpc('nuts_conteo', { p: { nueces, productos: limpio(pr) } })
      setHecho(r?.cambios || [])
    } catch (e) { setErr(e.message) }
    setOcupado(false)
  }

  const input = (val, on, ph, extra = {}) => (
    <input type='number' min='0' inputMode='decimal' value={val ?? ''} placeholder={ph} onChange={e => on(e.target.value)}
      className='w-full mt-1' style={{ fontSize: 18, padding: 10 }} {...extra} />
  )

  if (hecho) return (
    <Modal titulo='📝 Conteo guardado' cerrar={cerrar}>
      {hecho.length === 0 ? <p className='rounded-xl p-3' style={{ background: '#EAF5EE', color: '#1F6B3F' }}>Todo coincidía con el sistema. No hubo cambios.</p> : <>
        <p className='text-sm text-gray-600'>Quedó así en {datos.yo?.bodega} (a Joseph le llegó el aviso):</p>
        <ul className='rounded-xl p-3 space-y-1 text-sm' style={{ background: '#FBF4EA' }}>{hecho.map((c, i) => <li key={i}>✓ {c}</li>)}</ul>
      </>}
      <button onClick={cerrar} className='w-full rounded-xl py-3 font-bold text-white' style={{ background: CARAMELO }}>Listo</button>
    </Modal>
  )

  return (
    <Modal titulo={'📝 Contar · ' + (datos.yo?.bodega || '')} cerrar={cerrar}>
      <p className='text-sm text-gray-600'>Cuenta {simple ? <b>los frascos y cajas</b> : 'lo que hay de verdad'} <b>en {datos.yo?.bodega}</b> y escribe cuántos hay. Lo que dejes en blanco no cambia. En gris ves lo que dice el sistema.</p>
      {nueces.map(n => {
        const abiertas = datos.lotes.filter(l => l.nuez_id === n.id)
        return (
          <div key={n.id} className='rounded-xl overflow-hidden border' style={{ borderColor: '#EADFCF' }}>
            <div className='px-3 py-2 font-bold' style={{ background: colorNuez(n.nombre) }}>{n.nombre}</div>
            <div className='p-3 space-y-3'>
              <div className='grid grid-cols-2 gap-2'>
                <label className='text-sm font-semibold'>Crudo (kg)
                  {input(nz[n.id]?.crudo_kg, v => setN(n.id, 'crudo_kg', v), (Number(datos.crudo[n.id] || 0) / 1000).toLocaleString('es-CO', { maximumFractionDigits: 2 }), { step: '0.1' })}</label>
                <label className='text-sm font-semibold'>Batches listos
                  {input(nz[n.id]?.batches, v => setN(n.id, 'batches', v), String(Number(datos.batches[n.id] || 0)), { step: 1, inputMode: 'numeric' })}</label>
              </div>
              <label className='block text-sm font-semibold'>¿Hay una bandeja que no está en el sistema? Pésala (g)
                {input(nz[n.id]?.bandeja_g, v => setN(n.id, 'bandeja_g', v), '0', { inputMode: 'numeric' })}</label>
              {abiertas.length > 0 && <p className='text-xs text-gray-500'>Ya en el sistema: {abiertas.map(l => `${l.codigo} (${gramos(l.restante)})`).join(' · ')}. Si alguna ya no está o pesa distinto, ciérrala en Bandejas.</p>}
            </div>
          </div>
        )
      })}
      {productos.length > 0 && <div className='rounded-xl border p-3 space-y-2' style={{ borderColor: '#EADFCF' }}>
        <div className='font-bold'>{simple ? '📦 Producto terminado' : 'Productos listos'} en {datos.yo?.bodega} (frascos, tarros, cajas)</div>
        {productos.map(p => (
          <label key={p.id} className='flex items-center gap-3 text-sm'>
            {p.foto ? <img src={p.foto} alt='' className='w-10 h-10 rounded-lg flex-none' style={{ objectFit: 'cover' }} /> : <span className='w-10 h-10 rounded-lg flex-none flex items-center justify-center' style={{ background: '#F6EFE6' }}>🥜</span>}
            <span className='flex-1'>{p.nombre}</span>
            <input type='number' min='0' inputMode='numeric' value={pr[p.id] ?? ''} placeholder={String(p.stock || 0)} onChange={e => setPr(o => ({ ...o, [p.id]: e.target.value }))} className='w-24' style={{ fontSize: 16, padding: 8 }} />
          </label>
        ))}
      </div>}
      {err && <p className='text-sm' style={{ color: '#9B1C1C' }}>{err}</p>}
      <button disabled={ocupado || !hayAlgo} onClick={guardar} className='w-full rounded-xl py-3 font-bold text-white disabled:opacity-40' style={{ background: CARAMELO }}>Guardar conteo</button>
    </Modal>
  )
}
