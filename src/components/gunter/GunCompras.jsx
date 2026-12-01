import { useState } from 'react'
import { VERDE, ROJO, CREMA, pesos, cant, fecha, Boton, Tarjeta } from '@/lib/gunter'

/* Compras: lo que llega del proveedor. Suma al inventario y actualiza el costo de cada insumo
   (costo promedio), que es con lo que se calcula la ganancia real de cada venta. */

const linea = () => ({ insumo: '', cantidad: '', grande: true, valor: '' })

export default function GunCompras({ datos, rpc }) {
  const ins = datos.insumos.filter(i => i.activo)
  const [prov, setProv] = useState('')
  const [lineas, setLineas] = useState([linea()])
  const [nota, setNota] = useState('')
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const un = id => ins.find(i => i.id === id)?.unidad
  const cambiar = (k, c, v) => setLineas(ls => ls.map((l, j) => j === k ? { ...l, [c]: v } : l))
  const factor = l => (un(l.insumo) === 'und' || !l.grande) ? 1 : 1000
  const validas = lineas.filter(l => l.insumo && Number(l.cantidad) > 0)
  const total = validas.reduce((a, l) => a + Number(l.valor || 0), 0)
  const proveedores = Array.from(new Set(datos.compras.map(c => c.proveedor).filter(Boolean)))

  async function guardar() {
    setOcupado(true); setMsg(null)
    try {
      await rpc('gun_compra', { p_proveedor: prov, p_nota: nota, p_items: validas.map(l => ({ insumo: l.insumo, cantidad: Number(l.cantidad) * factor(l), valor: Number(l.valor || 0) })) })
      setMsg({ ok: true, t: `✓ Compra de ${pesos(total)} registrada. Ya sumó al inventario.` }); setLineas([linea()]); setNota('')
    } catch (e) { setMsg({ ok: false, t: e.message }) }
    setOcupado(false)
  }

  return (
    <div className='space-y-4'>
      {msg && <p className='rounded-xl p-3 font-semibold' style={msg.ok ? { background: '#E5F3E8', color: '#1E6B35' } : { background: '#FDECEC', color: '#9B1C1C' }}>{msg.t}</p>}
      <Tarjeta className='space-y-3'>
        <h2 className='font-bold'>🚚 Nueva compra</h2>
        <input value={prov} onChange={e => setProv(e.target.value)} list='gun-prov' placeholder='Proveedor (ej. el de las salchichas)' className='w-full' />
        <datalist id='gun-prov'>{proveedores.map(p => <option key={p} value={p} />)}</datalist>
        {lineas.map((l, k) => {
          const u = un(l.insumo)
          return (
            <div key={k} className='rounded-xl p-3 space-y-2' style={{ background: CREMA }}>
              <select value={l.insumo} onChange={e => cambiar(k, 'insumo', e.target.value)} className='w-full'>
                <option value=''>¿Qué llegó?</option>
                {ins.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}
              </select>
              <div className='flex gap-2 items-center'>
                <input inputMode='decimal' value={l.cantidad} onChange={e => cambiar(k, 'cantidad', e.target.value)} placeholder='Cantidad' className='flex-1 min-w-0' />
                {u && u !== 'und' ? <select value={l.grande ? 'g' : 'c'} onChange={e => cambiar(k, 'grande', e.target.value === 'g')} className='w-24'>
                  <option value='g'>{u === 'g' ? 'kg' : 'litros'}</option><option value='c'>{u}</option></select> : <span className='w-24 text-sm text-gray-600'>unidades</span>}
                <input inputMode='numeric' value={l.valor} onChange={e => cambiar(k, 'valor', e.target.value.replace(/\D/g, ''))} placeholder='Valor $' className='w-32' />
              </div>
              {lineas.length > 1 && <button onClick={() => setLineas(ls => ls.filter((_, j) => j !== k))} className='text-xs' style={{ color: ROJO }}>Quitar</button>}
            </div>
          )
        })}
        <button onClick={() => setLineas(ls => [...ls, linea()])} className='text-sm font-semibold' style={{ color: VERDE }}>+ Agregar otro insumo</button>
        <input value={nota} onChange={e => setNota(e.target.value)} placeholder='Nota (opcional): factura, forma de pago…' className='w-full' />
        <div className='flex justify-between font-bold text-lg'><span>Total</span><span>{pesos(total)}</span></div>
        <Boton className='w-full' disabled={ocupado || !validas.length} onClick={guardar}>Registrar compra</Boton>
      </Tarjeta>

      <Tarjeta>
        <h2 className='font-bold mb-2'>Últimas compras</h2>
        {datos.compras.length === 0 ? <p className='text-sm text-gray-500'>Todavía no hay compras.</p> : datos.compras.map(c => (
          <div key={c.id} className='border-b py-2 text-sm'>
            <div className='flex justify-between'><b>{c.proveedor || 'Sin proveedor'}</b><b>{pesos(c.total)}</b></div>
            <div className='text-gray-600'>{c.items.map(i => `${cant(i.cantidad, i.unidad)} ${i.nombre}`).join(' · ')}</div>
            <div className='text-xs text-gray-500'>{fecha(c.created_at)} · {c.usuario}{c.nota ? ' · ' + c.nota : ''}</div>
          </div>
        ))}
      </Tarjeta>
    </div>
  )
}
