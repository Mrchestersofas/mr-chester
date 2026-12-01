import { useState } from 'react'
import { VERDE, ROJO, CREMA, pesos, cant, fecha, Modal, Boton, Tarjeta, Cifra } from '@/lib/gunter'

/* Inventario: lo que hay de cada insumo (se descuenta solo con cada venta), alertas de lo que se acaba,
   cuántos productos alcanzan con lo que hay, y el conteo físico (admin) para corregir diferencias. */

const TIPO = { compra: '🚚 Compra', produccion: '🔥 Producción', merma: '🗑️ Merma', ajuste: '📝 Conteo', anulacion: '↩️ Anulación' }

export default function GunInventario({ datos, rpc, yo }) {
  const ins = datos.insumos.filter(i => i.activo)
  const ver = yo.rol !== 'caja'
  const [contar, setContar] = useState(null)
  const [conteo, setConteo] = useState('')
  const [msg, setMsg] = useState(null)
  const bajos = ins.filter(i => i.minimo > 0 && i.stock <= i.minimo)
  const valor = ins.reduce((a, i) => a + Math.max(i.stock, 0) * (i.costo_unit || 0), 0)
  const cats = Array.from(new Set(ins.map(i => i.categoria || 'Otros')))
  const alcanzan = datos.productos.filter(p => p.activo).map(p => {
    const lim = Object.entries(p.receta || {}).map(([id, q]) => { const i = ins.find(x => x.id === id); return i ? Math.floor(Math.max(i.stock, 0) / q) : 0 })
    return { p, n: lim.length ? Math.min(...lim) : null }
  })
  const nombre = id => datos.insumos.find(i => i.id === id)

  async function guardarConteo() {
    try { const r = await rpc('gun_conteo', { p_insumo: contar.id, p_conteo: Number(conteo) }); setMsg({ ok: true, t: r.diferencia ? `✓ Corregido ${contar.nombre}: diferencia de ${cant(r.diferencia, contar.unidad)}` : `✓ ${contar.nombre} cuadra.` }); setContar(null) } catch (e) { setMsg({ ok: false, t: e.message }) }
  }

  return (
    <div className='space-y-4'>
      {msg && <p className='rounded-xl p-3 font-semibold' style={msg.ok ? { background: '#E5F3E8', color: '#1E6B35' } : { background: '#FDECEC', color: '#9B1C1C' }}>{msg.t}</p>}
      <div className='grid grid-cols-2 gap-3'>
        <Cifra t='Se está acabando' v={bajos.length} s={bajos.length === 1 ? 'insumo' : 'insumos'} color={bajos.length ? ROJO : VERDE} />
        {ver ? <Cifra t='Valor del inventario' v={pesos(valor)} s='a costo de compra' /> : <Cifra t='Insumos' v={ins.length} />}
      </div>

      {bajos.length > 0 && <Tarjeta className='!bg-red-50'><h2 className='font-bold mb-1' style={{ color: ROJO }}>⚠️ Hay que comprar</h2>
        {bajos.map(i => <div key={i.id} className='flex justify-between text-sm py-1'><span>{i.nombre}</span><b style={{ color: ROJO }}>{cant(i.stock, i.unidad)} <span className='text-gray-500 font-normal'>(mín. {cant(i.minimo, i.unidad)})</span></b></div>)}
      </Tarjeta>}

      <Tarjeta>
        <h2 className='font-bold mb-2'>🌭 Con lo que hay alcanza para…</h2>
        <div className='grid gap-2' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
          {alcanzan.map(({ p, n }) => (
            <div key={p.id} className='flex items-center gap-2 rounded-xl p-2' style={{ background: CREMA }}>
              {p.foto && <img src={p.foto} alt='' className='w-10 h-10 rounded-lg object-cover' />}
              <div className='min-w-0'><div className='text-xs leading-tight truncate'>{p.nombre}</div><b style={{ color: n === null ? '#999' : n < 5 ? ROJO : VERDE }}>{n === null ? 'sin receta' : `${n} und`}</b></div>
            </div>
          ))}
        </div>
      </Tarjeta>

      {cats.map(c => (
        <Tarjeta key={c}>
          <h2 className='font-bold mb-1'>{c}</h2>
          {ins.filter(i => (i.categoria || 'Otros') === c).map(i => {
            const bajo = i.minimo > 0 && i.stock <= i.minimo
            return (
              <div key={i.id} className='flex items-center gap-3 border-b last:border-0 py-2'>
                <span className='flex-1'>{i.nombre}{ver && i.costo_unit > 0 && <span className='block text-xs text-gray-500'>{pesos(i.costo_unit * (i.unidad === 'und' ? 1 : 1000))} por {i.unidad === 'und' ? 'unidad' : i.unidad === 'g' ? 'kg' : 'litro'}</span>}</span>
                <b style={{ color: i.stock < 0 ? ROJO : bajo ? ROJO : VERDE }}>{cant(i.stock, i.unidad)}</b>
                {yo.rol === 'admin' && <button onClick={() => { setContar(i); setConteo(String(Math.max(i.stock, 0))) }} className='text-xs rounded-lg border px-2 py-1'>Contar</button>}
              </div>
            )
          })}
        </Tarjeta>
      ))}

      {ver && datos.movs.length > 0 && <Tarjeta>
        <h2 className='font-bold mb-2'>Últimos movimientos</h2>
        {datos.movs.slice(0, 30).map((m, k) => { const i = nombre(m.insumo_id); return (
          <div key={k} className='flex justify-between gap-2 text-sm border-b py-1.5'>
            <span className='min-w-0'>{TIPO[m.tipo] || m.tipo} · {i?.nombre}<span className='block text-xs text-gray-500'>{fecha(m.fecha)} · {m.usuario}{m.nota ? ' · ' + m.nota : ''}</span></span>
            <b style={{ color: m.cantidad < 0 ? ROJO : VERDE }}>{m.cantidad > 0 ? '+' : ''}{cant(m.cantidad, i?.unidad)}</b>
          </div>) })}
      </Tarjeta>}

      {contar && (
        <Modal titulo={`Contar ${contar.nombre}`} cerrar={() => setContar(null)}>
          <p className='text-sm text-gray-600'>El sistema dice que hay <b>{cant(contar.stock, contar.unidad)}</b>. Escribe lo que hay de verdad ({contar.unidad}).</p>
          <input inputMode='decimal' value={conteo} onChange={e => setConteo(e.target.value)} className='w-full' style={{ fontSize: 20, padding: 12 }} />
          <Boton className='w-full' disabled={conteo === ''} onClick={guardarConteo}>Guardar conteo</Boton>
        </Modal>
      )}
    </div>
  )
}
