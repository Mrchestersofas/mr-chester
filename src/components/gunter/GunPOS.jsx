import { useState } from 'react'
import { VERDE, ROJO, CREMA, pesos, Modal } from '@/lib/gunter'

/* POS de Günter: se tocan los productos (con foto) y se cobra con el medio de pago.
   Al cobrar, el sistema descuenta solo del inventario lo que lleva cada producto (su receta). */

const MEDIOS = [['Efectivo', '💵'], ['Datáfono', '💳'], ['Nequi', '📱'], ['Transferencia', '📲'], ['Rappi', '🛵']]

export default function GunPOS({ datos, rpc }) {
  const productos = datos.productos.filter(p => p.activo)
  const cats = ['Todos', ...Array.from(new Set(productos.map(p => p.categoria || 'Otros')))]
  const [cat, setCat] = useState('Todos')
  const [carrito, setCarrito] = useState({})
  const [abierto, setAbierto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [recibido, setRecibido] = useState('')

  const items = Object.entries(carrito).map(([id, cant]) => ({ p: productos.find(x => x.id === id), cant })).filter(x => x.p)
  const total = items.reduce((a, x) => a + x.p.precio * x.cant, 0)
  const unidades = items.reduce((a, x) => a + x.cant, 0)
  const sumar = (id, d) => setCarrito(c => { const n = (c[id] || 0) + d; const o = { ...c }; if (n > 0) o[id] = n; else delete o[id]; return o })
  const vis = productos.filter(p => cat === 'Todos' || (p.categoria || 'Otros') === cat)
  const bajos = datos.insumos.filter(i => i.activo && i.minimo > 0 && i.stock <= i.minimo)
  const vueltas = Number(recibido || 0) - total

  async function cobrar(medio) {
    setOcupado(true)
    try {
      await rpc('gun_vender', { p_items: items.map(x => ({ id: x.p.id, cant: x.cant })), p_medio: medio })
      setCarrito({}); setAbierto(false); setRecibido('')
      setAviso({ ok: true, t: `✓ Venta de ${pesos(total)} · ${medio}` })
      setTimeout(() => setAviso(null), 4000)
    } catch (e) { setAviso({ ok: false, t: e.message }) }
    setOcupado(false)
  }

  return (
    <div className='space-y-4'>
      <div className='flex gap-2 overflow-x-auto pb-1'>
        <div className='flex-none rounded-xl px-4 py-2 text-white' style={{ background: VERDE }}><div className='text-[11px] opacity-80'>Hoy</div><b className='text-lg'>{pesos(datos.hoy.total)}</b> <span className='text-xs opacity-80'>· {datos.hoy.ventas} ventas</span></div>
        {bajos.length > 0 && <div className='flex-none rounded-xl px-4 py-2 text-sm' style={{ background: '#FDECEC', color: ROJO }}>⚠️ Se está acabando: <b>{bajos.slice(0, 3).map(b => b.nombre).join(', ')}{bajos.length > 3 ? '…' : ''}</b></div>}
      </div>

      {aviso && <p className='rounded-xl p-3 font-semibold' style={aviso.ok ? { background: '#E5F3E8', color: '#1E6B35' } : { background: '#FDECEC', color: '#9B1C1C' }}>{aviso.t}</p>}

      <div className='flex gap-2 overflow-x-auto pb-1'>
        {cats.map(c => <button key={c} onClick={() => setCat(c)} className='flex-none rounded-full px-4 py-2 text-sm font-semibold' style={cat === c ? { background: VERDE, color: '#fff' } : { background: '#fff', color: VERDE }}>{c}</button>)}
      </div>

      <div className='grid gap-3' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {vis.map(p => {
          const n = carrito[p.id] || 0
          return (
            <button key={p.id} onClick={() => sumar(p.id, 1)} className='relative bg-white rounded-2xl overflow-hidden text-left shadow-sm active:scale-95 transition' style={{ border: n ? `3px solid ${ROJO}` : '1px solid #EADFC4' }}>
              {p.foto ? <img src={p.foto} alt='' className='w-full aspect-square object-cover' style={{ background: CREMA }} /> : <div className='w-full aspect-square flex items-center justify-center text-5xl' style={{ background: CREMA }}>🌭</div>}
              {n > 0 && <span className='absolute top-2 right-2 rounded-full w-9 h-9 flex items-center justify-center font-bold text-white text-lg' style={{ background: ROJO }}>{n}</span>}
              <div className='p-2'><div className='font-bold leading-tight text-sm'>{p.nombre}</div><div className='font-bold mt-0.5' style={{ color: ROJO }}>{pesos(p.precio)}</div></div>
            </button>
          )
        })}
      </div>

      {unidades > 0 && (
        <div className='fixed bottom-0 inset-x-0 z-30 p-3' style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}>
          <button onClick={() => setAbierto(true)} className='w-full max-w-3xl mx-auto flex justify-between items-center rounded-2xl px-5 py-4 text-white font-bold text-lg shadow-lg' style={{ background: ROJO }}>
            <span>🛒 {unidades} {unidades === 1 ? 'producto' : 'productos'}</span><span>Cobrar {pesos(total)} →</span>
          </button>
        </div>
      )}

      {abierto && (
        <Modal titulo='Cobrar' cerrar={() => setAbierto(false)}>
          {items.map(({ p, cant }) => (
            <div key={p.id} className='flex items-center gap-2 border-b py-2'>
              <span className='flex-1 text-sm'>{p.nombre}<br /><span className='text-gray-500'>{pesos(p.precio)}</span></span>
              <button onClick={() => sumar(p.id, -1)} className='w-9 h-9 rounded-full bg-gray-100 text-xl'>−</button>
              <b className='w-6 text-center'>{cant}</b>
              <button onClick={() => sumar(p.id, 1)} className='w-9 h-9 rounded-full bg-gray-100 text-xl'>+</button>
              <b className='w-20 text-right'>{pesos(p.precio * cant)}</b>
            </div>
          ))}
          <div className='flex justify-between text-xl font-bold pt-1'><span>Total</span><span style={{ color: ROJO }}>{pesos(total)}</span></div>
          <label className='block text-sm'>Si paga en efectivo, ¿con cuánto paga? (opcional)
            <input inputMode='numeric' value={recibido} onChange={e => setRecibido(e.target.value.replace(/\D/g, ''))} placeholder='Ej. 50000' className='w-full mt-1' />
          </label>
          {Number(recibido) > 0 && <p className='text-lg font-bold' style={{ color: vueltas >= 0 ? '#1E6B35' : ROJO }}>{vueltas >= 0 ? `Vueltas: ${pesos(vueltas)}` : `Faltan ${pesos(-vueltas)}`}</p>}
          <p className='text-sm font-semibold text-gray-600'>¿Cómo pagó?</p>
          <div className='grid grid-cols-2 gap-2'>
            {MEDIOS.map(([m, ic]) => <button key={m} disabled={ocupado} onClick={() => cobrar(m)} className='rounded-xl py-4 font-bold text-white flex flex-col items-center gap-1 disabled:opacity-40' style={{ background: VERDE }}><span className='text-2xl'>{ic}</span>{m}</button>)}
          </div>
          <button onClick={() => { setCarrito({}); setAbierto(false) }} className='w-full text-sm text-gray-500 underline'>Vaciar</button>
        </Modal>
      )}
    </div>
  )
}
