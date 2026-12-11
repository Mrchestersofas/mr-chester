import { useState } from 'react'
import { CARAMELO, pesos, gramos, colorNuez, Modal } from '@/lib/nuts'
import { estado } from './NutsCierre'
import Conteo from './NutsConteo'

/* Módulos de administración de Mr. Nuts, según `seccion`:
   ventas (del día y últimas) · control (lotes cerrados: faltantes por turno) · inventario (crudo, batches, bandejas, listos)
   · ajustes (productos con foto, nueces y usuarios). */

const TOLERANCIA = 3 // % de diferencia que se considera normal al cerrar un lote
const fecha = iso => new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })

export default function NutsAdmin({ datos, rpc, seccion }) {
  const [edit, setEdit] = useState(null) // { tipo, item }
  const nombreNuez = id => datos.nueces.find(n => n.id === id)?.nombre || 'Nuez'
  const faltante = datos.cerrados.reduce((a, c) => a + Math.max(0, Number(c.diferencia)), 0)
  return (
    <div className='space-y-6'>
      {seccion === 'inventario' && <Inventario datos={datos} nombreNuez={nombreNuez} rpc={rpc} />}
      {seccion === 'ventas' && <>
      <section className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
        <h2 className='font-bold text-lg'>Hoy</h2>
        <div className='grid grid-cols-3 gap-2 text-center'>
          <Cifra v={pesos(datos.hoy.total)} t='vendido' />
          <Cifra v={datos.hoy.ventas} t='ventas' />
          <Cifra v={datos.hoy.lotes_hechos} t='lotes hechos' />
        </div>
        <div className='flex flex-wrap gap-2'>{Object.entries(datos.hoy.por_medio || {}).map(([m, t]) => <span key={m} className='rounded-full px-3 py-1 text-sm' style={{ background: '#FBF4EA' }}>{m}: <b>{pesos(t)}</b></span>)}</div>
      </section>
      </>}

      {seccion === 'ventas' && <section className='bg-white rounded-2xl p-4 shadow-sm space-y-2'>
        <h2 className='font-bold text-lg'>🧾 Cierres de caja</h2>
        {(datos.cierres || []).length === 0 ? <p className='text-sm text-gray-500'>Todavía no hay cierres.</p> : datos.cierres.map(c => {
          const e = estado(Number(c.diferencia))
          return (
            <div key={c.id} className='rounded-xl p-3 text-sm' style={{ background: '#FAF8F5' }}>
              <div className='flex justify-between gap-3'><b>{fecha(c.created_at)} · {c.usuario}</b><b style={{ color: e.c }}>{e.t}</b></div>
              <div className='text-xs text-gray-500'>{pesos(c.total)} en {c.ventas} ventas · {['Efectivo', 'Datáfono', 'Transferencia'].map(k => `${k} ${pesos(c.contado[k])}/${pesos(c.sistema[k])}`).join(' · ')}</div>
              {c.nota && <div className='text-xs mt-1'>📝 {c.nota}</div>}
            </div>
          )
        })}
        <p className='text-[11px] text-gray-400'>Contado / sistema por medio de pago.</p>
      </section>}

      {seccion === 'control' && <section className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
        <div className='flex justify-between items-baseline gap-2 flex-wrap'><h2 className='font-bold text-lg'>Control de lotes cerrados</h2><span className='text-sm' style={{ color: faltante > 0 ? '#9B1C1C' : '#1F6B3F' }}>Faltante total: <b>{gramos(faltante)}</b></span></div>
        <p className='text-xs text-gray-500'>Diferencia entre lo que debía quedar en la bandeja y lo que quedó. Hasta {TOLERANCIA}% se considera normal.</p>
        {datos.cerrados.length === 0 ? <p className='text-sm text-gray-500'>Todavía no se ha cerrado ningún lote.</p> : (
          <div className='space-y-2'>
            {datos.cerrados.map(c => {
              const dif = Number(c.diferencia), pct = c.salida ? dif / c.salida * 100 : 0
              const col = dif <= 0 ? '#1F6B3F' : pct <= TOLERANCIA ? '#8A5300' : '#9B1C1C'
              return (
                <div key={c.codigo} className='flex justify-between gap-3 rounded-xl p-3' style={{ background: '#FAF8F5' }}>
                  <div className='min-w-0'><div className='font-semibold'>{nombreNuez(c.nuez_id)} · {c.codigo}</div><div className='text-xs text-gray-500'>Cerró {c.cerrado_por} · {fecha(c.cerrado_at)} · salió {gramos(c.salida)}, debía quedar {gramos(c.esperado)}, quedó {gramos(c.real)}</div></div>
                  <div className='text-right font-bold whitespace-nowrap' style={{ color: col }}>{dif > 0 ? '−' + gramos(dif) : dif < 0 ? '+' + gramos(-dif) : '✓'}<div className='text-xs font-normal'>{dif > 0 ? pct.toFixed(1) + '%' : 'cuadra'}</div></div>
                </div>
              )
            })}
          </div>
        )}
      </section>}

      {seccion === 'ventas' && <section className='bg-white rounded-2xl p-4 shadow-sm space-y-2'>
        <h2 className='font-bold text-lg'>Últimas ventas</h2>
        {datos.ultimas_ventas.length === 0 ? <p className='text-sm text-gray-500'>Sin ventas todavía.</p> : datos.ultimas_ventas.map((v, i) => (
          <div key={i} className='flex justify-between gap-3 text-sm border-b py-2'>
            <div className='min-w-0'><div className='truncate'>{v.items.map(x => `${x.cant} ${x.nombre}`).join(', ')}</div><div className='text-xs text-gray-500'>{v.usuario} · {v.medio} · {fecha(v.fecha)}</div></div>
            <b className='whitespace-nowrap'>{pesos(v.total)}</b>
          </div>
        ))}
      </section>}

      {seccion === 'ajustes' && <>
      <ModoSimple datos={datos} rpc={rpc} />
      <Lista titulo='Productos' nuevo={() => setEdit({ tipo: 'producto', item: { nombre: '', precio: '', receta: {}, activo: true } })}
        filas={datos.productos.map(p => ({ k: p.id, foto: p.foto, t: p.nombre, s: `${pesos(p.precio)} · ${Object.entries(p.receta || {}).map(([id, g]) => `${g} g ${nombreNuez(id).toLowerCase()}`).join(' + ') || 'sin receta'}${p.stock ? ` · ${p.stock} listos` : ''}`, off: !p.activo, onClick: () => setEdit({ tipo: 'producto', item: p }) }))} />
      <Lista titulo='Nueces' nuevo={() => setEdit({ tipo: 'nuez', item: { nombre: '', caja_kg: 12.5, nuez_g: 550, azucar_g: 450, canela_g: 8, activo: true } })}
        filas={datos.nueces.map(n => ({ k: n.id, t: n.nombre, s: `Caja de ${n.caja_kg} kg · batch: ${n.nuez_g} g + ${n.azucar_g} g azúcar + ${n.canela_g} g canela`, off: !n.activo, onClick: () => setEdit({ tipo: 'nuez', item: n }) }))} />
      <Lista titulo='Usuarios' nuevo={() => setEdit({ tipo: 'usuario', item: { nombre: '', usuario: '', rol: 'tienda', activo: true } })}
        filas={datos.usuarios.map(u => ({ k: u.id, t: u.nombre, s: `${u.usuario} · ${{ admin: 'Administrador', produccion: 'Producción', tienda: 'Tienda', vendedora: 'Vendedora (feria)' }[u.rol]} · 📍 ${(datos.bodegas || []).find(b => b.id === u.bodega_id)?.nombre || '—'}`, off: !u.activo, onClick: () => setEdit({ tipo: 'usuario', item: u }) }))} />
      <Lista titulo='Bodegas' nuevo={() => setEdit({ tipo: 'bodega', item: { nombre: '', bandeja: false, activa: true } })}
        filas={(datos.bodegas || []).map(b => ({ k: b.id, t: '📍 ' + b.nombre, s: b.bandeja ? 'Produce y arma (tiene bandejas)' : 'Solo vende producto listo', off: !b.activa, onClick: () => setEdit({ tipo: 'bodega', item: b }) }))} />
      </>}

      {edit && <Editar e={edit} nueces={datos.nueces.filter(n => n.activo)} bodegas={(datos.bodegas || []).filter(b => b.activa)} rpc={rpc} cerrar={() => setEdit(null)} />}
    </div>
  )
}

// Interruptor del modo simple: mientras está prendido, el POS descuenta solo del producto terminado de cada bodega (nunca de bandejas)
function ModoSimple({ datos, rpc }) {
  const on = !!datos.yo?.simple
  const [ocupado, setOcupado] = useState(false)
  const [err, setErr] = useState(null)
  async function cambiar() {
    setOcupado(true); setErr(null)
    try { await rpc('nuts_modo_simple', { p_on: !on }) } catch (e) { setErr(e.message) }
    setOcupado(false)
  }
  return (
    <section className='rounded-2xl p-4 shadow-sm space-y-2' style={{ background: on ? '#EAF5EE' : '#fff' }}>
      <div className='flex items-center gap-3'>
        <div className='flex-1'>
          <h2 className='font-bold text-lg'>📦 Solo producto terminado {on ? '· PRENDIDO' : '· apagado'}</h2>
          <p className='text-sm text-gray-600'>{on
            ? 'El inventario es solo de frascos y cajas. Cada venta descuenta del producto terminado de la bodega. Bandejas, producción y compras están escondidas para el equipo.'
            : 'El POS usa bandejas cuando no hay producto armado, y el equipo ve producción, bandejas y compras.'}</p>
        </div>
        <button disabled={ocupado} onClick={cambiar} className='rounded-full w-16 h-9 relative flex-none disabled:opacity-50' style={{ background: on ? '#2F7A4C' : '#D8CBB9' }} aria-label='Cambiar modo'>
          <span className='absolute top-1 w-7 h-7 rounded-full bg-white shadow transition-all' style={{ left: on ? 34 : 4 }} />
        </button>
      </div>
      {err && <p className='text-sm' style={{ color: '#9B1C1C' }}>{err}</p>}
    </section>
  )
}

function Cifra({ v, t }) { return <div className='rounded-xl py-2' style={{ background: '#FBF4EA' }}><div className='text-xl font-bold' style={{ color: CARAMELO }}>{v}</div><div className='text-xs text-gray-500'>{t}</div></div> }

function Lista({ titulo, filas, nuevo }) {
  return (
    <section className='bg-white rounded-2xl p-4 shadow-sm space-y-2'>
      <div className='flex justify-between items-center'><h2 className='font-bold text-lg'>{titulo}</h2><button onClick={nuevo} className='rounded-lg px-3 py-2 text-sm font-semibold text-white' style={{ background: CARAMELO }}>+ Nuevo</button></div>
      {filas.length === 0 && <p className='text-sm text-gray-500'>Todavía no hay.</p>}
      {filas.map(f => (
        <button key={f.k} onClick={f.onClick} className='w-full text-left rounded-xl p-3 border' style={{ borderColor: '#EFE6D8', opacity: f.off ? .5 : 1 }}>
          <div className='flex items-center gap-3'>{f.foto && <img src={f.foto} alt='' className='w-12 h-12 rounded-lg flex-none' style={{ objectFit: 'cover' }} />}<div className='min-w-0'><div className='font-semibold'>{f.t}{f.off ? ' (inactivo)' : ''}</div><div className='text-xs text-gray-500'>{f.s}</div></div></div>
        </button>
      ))}
    </section>
  )
}

function Editar({ e, nueces, bodegas = [], rpc, cerrar }) {
  const [f, setF] = useState({ ...e.item, receta: { ...(e.item.receta || {}) }, pin: '' })
  const [err, setErr] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  const nuevo = !e.item.id
  async function guardar() {
    setOcupado(true); setErr(null)
    try {
      if (e.tipo === 'producto') {
        const receta = Object.fromEntries(Object.entries(f.receta).filter(([, g]) => Number(g) > 0).map(([k, g]) => [k, Number(g)]))
        await rpc('nuts_guardar_producto', { p: { id: f.id || '', nombre: f.nombre, precio: Number(f.precio) || 0, receta, foto: f.foto || '', categoria: f.categoria || '', activo: f.activo } })
      } else if (e.tipo === 'nuez') {
        await rpc('nuts_guardar_nuez', { p: { id: f.id || '', nombre: f.nombre, caja_kg: Number(f.caja_kg), nuez_g: Number(f.nuez_g), azucar_g: Number(f.azucar_g), canela_g: Number(f.canela_g), activo: f.activo } })
      } else if (e.tipo === 'bodega') {
        await rpc('nuts_guardar_bodega', { p: { id: f.id || '', nombre: f.nombre, bandeja: !!f.bandeja, activa: f.activa !== false } })
      } else {
        await rpc('nuts_guardar_usuario', { p: { id: f.id || '', nombre: f.nombre, usuario: f.usuario, rol: f.rol, activo: f.activo, pin: f.pin, bodega_id: f.bodega_id || '' } })
      }
      cerrar()
    } catch (er) { setErr(er.message) }
    setOcupado(false)
  }
  const txt = (k, l, extra = {}) => <label className='block text-sm font-semibold'>{l}<input value={f[k] ?? ''} onChange={ev => set(k, ev.target.value)} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }} {...extra} /></label>
  const num = (k, l) => txt(k, l, { type: 'number', inputMode: 'decimal', min: '0' })
  return (
    <Modal titulo={(nuevo ? 'Nuevo ' : 'Editar ') + { producto: 'producto', nuez: 'nuez', usuario: 'usuario', bodega: 'bodega' }[e.tipo]} cerrar={cerrar}>
      {txt('nombre', 'Nombre')}
      {e.tipo === 'producto' && <>
        {num('precio', 'Precio de venta')}
        <label className='block text-sm font-semibold'>Categoría
          <select value={f.categoria || ''} onChange={ev => set('categoria', ev.target.value)} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }}>
            {['', 'Nueces', 'Conos', 'Mix', 'Cajas'].map(c => <option key={c} value={c}>{c || 'Sin categoría'}</option>)}
          </select>
        </label>
        {txt('foto', 'Link de la foto (opcional)', { inputMode: 'url', autoCapitalize: 'none' })}
        {f.foto && <img src={f.foto} alt='' className='w-24 h-24 rounded-xl' style={{ objectFit: 'cover' }} />}
        <div className='text-sm font-semibold'>Gramos de cada nuez que lleva</div>
        <p className='text-xs text-gray-500 -mt-2'>Un cono de marañón: 70 en Marañón. Un mix: 50 en cada nuez que lleve. Deja en blanco las que no lleva.</p>
        {nueces.map(n => (
          <label key={n.id} className='flex items-center gap-3 text-sm'><span className='flex-1'>{n.nombre}</span>
            <input type='number' inputMode='numeric' min='0' value={f.receta[n.id] ?? ''} onChange={ev => setF(x => ({ ...x, receta: { ...x.receta, [n.id]: ev.target.value } }))} className='w-28' style={{ fontSize: 16, padding: 8 }} /> g
          </label>
        ))}
      </>}
      {e.tipo === 'nuez' && <>
        {num('caja_kg', 'Kilos que trae la caja')}
        <div className='text-sm font-semibold'>Receta del batch</div>
        <div className='grid grid-cols-3 gap-2'>{num('nuez_g', 'Nuez (g)')}{num('azucar_g', 'Azúcar (g)')}{num('canela_g', 'Canela (g)')}</div>
      </>}
      {e.tipo === 'usuario' && <>
        {txt('usuario', 'Usuario (para entrar)', { autoCapitalize: 'none', disabled: !nuevo })}
        <label className='block text-sm font-semibold'>Rol
          <select value={f.rol} onChange={ev => set('rol', ev.target.value)} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }}>
            <option value='tienda'>Tienda (vende, prueba, cierra lotes)</option>
            <option value='vendedora'>Vendedora de feria (solo vende y hace su cierre)</option>
            <option value='produccion'>Producción (compras, batches, máquina)</option>
            <option value='admin'>Administrador (todo)</option>
          </select>
        </label>
        <label className='block text-sm font-semibold'>Bodega donde trabaja
          <select value={f.bodega_id || bodegas[0]?.id || ''} onChange={ev => set('bodega_id', ev.target.value)} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }}>
            {bodegas.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
          </select>
        </label>
        {txt('pin', nuevo ? 'PIN (mínimo 4 números)' : 'PIN nuevo (déjalo vacío para no cambiarlo)', { type: 'password', inputMode: 'numeric' })}
      </>}
      {e.tipo === 'bodega' && <label className='flex items-center gap-2 text-sm'><input type='checkbox' checked={!!f.bandeja} onChange={ev => set('bandeja', ev.target.checked)} /> Aquí se produce y se arma (tiene bandejas)</label>}
      {!nuevo && e.tipo !== 'bodega' && <label className='flex items-center gap-2 text-sm'><input type='checkbox' checked={f.activo !== false} onChange={ev => set('activo', ev.target.checked)} /> Activo</label>}
      {!nuevo && e.tipo === 'bodega' && <label className='flex items-center gap-2 text-sm'><input type='checkbox' checked={f.activa !== false} onChange={ev => set('activa', ev.target.checked)} /> Activa (desmárcala cuando se cierre, como el Retiro)</label>}
      {err && <p className='text-sm' style={{ color: '#9B1C1C' }}>{err}</p>}
      <button disabled={ocupado} onClick={guardar} className='w-full rounded-xl py-3 font-bold text-white disabled:opacity-40' style={{ background: CARAMELO }}>Guardar</button>
    </Modal>
  )
}

function Inventario({ datos, nombreNuez, rpc }) {
  const yo = datos.yo || {}
  const [contar, setContar] = useState(false)
  const [trasladar, setTrasladar] = useState(false)
  const bodegas = (datos.bodegas || []).filter(b => b.activa)
  const nomB = id => bodegas.find(b => b.id === id)?.nombre || (datos.bodegas || []).find(b => b.id === id)?.nombre || '—'
  const sb = datos.stock_bodegas || {}
  const verTodas = yo.rol !== 'vendedora'
  // En modo simple se ven todos los productos activos (también los que están en 0), para saber qué falta
  const conStock = yo.simple ? datos.productos.filter(p => p.activo) : datos.productos.filter(p => verTodas ? Object.values(sb).some(m => Number(m[p.id] || 0) !== 0) : Number(p.stock) !== 0)
  return (
    <>
      <div className='rounded-2xl p-4 shadow-sm text-white' style={{ background: CARAMELO }}>
        <div className='text-xs opacity-80'>Estás en</div>
        <div className='text-2xl font-bold'>📍 {yo.bodega}</div>
        <div className='grid grid-cols-2 gap-2 mt-3'>
          {yo.rol !== 'produccion' && <button onClick={() => setContar(true)} className='rounded-xl py-3 font-bold' style={{ background: '#fff', color: CARAMELO }}>📝 Contar</button>}
          <button onClick={() => setTrasladar(true)} className='rounded-xl py-3 font-bold' style={{ background: '#F1E6D8', color: CARAMELO }}>🚚 Trasladar</button>
        </div>
      </div>
      {contar && <Conteo datos={datos} rpc={rpc} cerrar={() => setContar(false)} />}
      {trasladar && <Traslado datos={datos} rpc={rpc} cerrar={() => setTrasladar(false)} />}

      <section className='bg-white rounded-2xl p-4 shadow-sm space-y-2'>
        <h2 className='font-bold text-lg'>{yo.simple ? '📦 Producto terminado' : 'Producto listo'} {verTodas ? 'por bodega' : 'en ' + yo.bodega}</h2>
        {conStock.length === 0 ? <p className='text-sm text-gray-500'>No hay unidades armadas guardadas.</p> : verTodas ? (
          <div className='overflow-x-auto -mx-1'>
            <table className='w-full text-sm'>
              <thead><tr className='text-left text-xs text-gray-500'><th className='py-1 px-1'>Producto</th>{bodegas.map(b => <th key={b.id} className='py-1 px-1 text-center' style={b.id === yo.bodega_id ? { color: CARAMELO } : null}>{b.nombre}</th>)}<th className='py-1 px-1 text-center'>Total</th></tr></thead>
              <tbody>{conStock.map(p => (
                <tr key={p.id} className='border-t'>
                  <td className='py-2 px-1'>{p.nombre}</td>
                  {bodegas.map(b => { const n = Number(sb[b.id]?.[p.id] || 0); return <td key={b.id} className='py-2 px-1 text-center font-bold' style={{ color: n < 0 ? '#9B1C1C' : n === 0 ? '#C9BBA8' : undefined }}>{n}</td> })}
                  <td className='py-2 px-1 text-center font-bold'>{p.stock_total}</td>
                </tr>))}</tbody>
            </table>
          </div>
        ) : conStock.map(p => (
          <div key={p.id} className='flex items-center gap-3 border-b py-2'>{p.foto && <img src={p.foto} alt='' className='w-10 h-10 rounded-lg' style={{ objectFit: 'cover' }} />}<span className='flex-1'>{p.nombre}</span><b style={{ color: p.stock < 0 ? '#9B1C1C' : undefined }}>{p.stock}</b></div>
        ))}
        {conStock.some(p => verTodas ? Object.values(sb).some(m => Number(m[p.id] || 0) < 0) : p.stock < 0) && <p className='text-xs' style={{ color: '#9B1C1C' }}>En rojo: se vendió más de lo que había en el sistema. Haz un conteo en esa bodega para corregirlo.</p>}
      </section>

      {yo.bodega_bandeja && yo.rol !== 'vendedora' && !yo.simple && <section className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
        <h2 className='font-bold text-lg'>Por nuez <span className='text-xs font-normal text-gray-500'>(producción)</span></h2>
        <div className='grid gap-3' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
          {datos.nueces.filter(n => n.activo).map(n => {
            const bandeja = datos.lotes.filter(l => l.nuez_id === n.id).reduce((a, l) => a + Number(l.restante), 0)
            return (
              <div key={n.id} className='rounded-xl overflow-hidden border' style={{ borderColor: '#EFE6D8' }}>
                <div className='px-3 py-2 font-bold' style={{ background: colorNuez(n.nombre) }}>{n.nombre}</div>
                <div className='grid grid-cols-3 text-center py-2'>
                  <div><div className='font-bold'>{(Number(datos.crudo[n.id] || 0) / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} kg</div><div className='text-[11px] text-gray-500'>crudo</div></div>
                  <div><div className='font-bold'>{Number(datos.batches[n.id] || 0)}</div><div className='text-[11px] text-gray-500'>batches</div></div>
                  <div><div className='font-bold'>{gramos(bandeja)}</div><div className='text-[11px] text-gray-500'>en bandejas</div></div>
                </div>
              </div>
            )
          })}
        </div>
      </section>}

      <section className='bg-white rounded-2xl p-4 shadow-sm space-y-2'>
        <h2 className='font-bold text-lg'>🚚 Últimos traslados</h2>
        {(datos.traslados || []).length === 0 ? <p className='text-sm text-gray-500'>Todavía no hay traslados.</p> : datos.traslados.map((t, i) => (
          <div key={i} className='rounded-xl p-3 text-sm' style={{ background: '#FAF8F5' }}>
            <div className='font-semibold'>{nomB(t.de)} → {nomB(t.a)}</div>
            <div className='text-xs text-gray-600'>{t.items.map(x => `${x.cant} ${x.nombre}`).join(' · ')}</div>
            <div className='text-[11px] text-gray-400'>{t.usuario} · {fecha(t.fecha)}{t.nota ? ' · ' + t.nota : ''}</div>
          </div>
        ))}
      </section>
    </>
  )
}

function Traslado({ datos, rpc, cerrar }) {
  const yo = datos.yo || {}
  const bodegas = (datos.bodegas || []).filter(b => b.activa)
  const [de, setDe] = useState(yo.bodega_id)
  const [a, setA] = useState((bodegas.find(b => b.id !== yo.bodega_id && !(yo.bodega_bandeja && b.bandeja)) || bodegas.find(b => b.id !== yo.bodega_id))?.id || '')
  const [cant, setCant] = useState({})
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [err, setErr] = useState(null)
  const [hecho, setHecho] = useState(null)
  const hay = id => Number((datos.stock_bodegas || {})[de]?.[id] ?? (de === yo.bodega_id ? datos.productos.find(p => p.id === id)?.stock : 0) ?? 0)
  const productos = datos.productos.filter(p => p.activo)
  const total = Object.values(cant).reduce((s, v) => s + (Number(v) || 0), 0)
  const nom = id => bodegas.find(b => b.id === id)?.nombre
  async function enviar() {
    setOcupado(true); setErr(null)
    try {
      const items = Object.fromEntries(Object.entries(cant).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]))
      await rpc('nuts_traslado', { p_de: de, p_a: a, p_items: items, p_nota: nota })
      setHecho(total)
    } catch (e) { setErr(e.message) }
    setOcupado(false)
  }
  const sel = (v, on, excluir) => (
    <select value={v} onChange={e => on(e.target.value)} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }}>
      {bodegas.filter(b => b.id !== excluir).map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
    </select>)
  if (hecho) return (
    <Modal titulo='🚚 Traslado listo' cerrar={cerrar}>
      <p className='rounded-xl p-3' style={{ background: '#EAF5EE', color: '#1F6B3F' }}>Se pasaron <b>{hecho}</b> unidades de <b>{nom(de)}</b> a <b>{nom(a)}</b>.</p>
      <button onClick={cerrar} className='w-full rounded-xl py-3 font-bold text-white' style={{ background: CARAMELO }}>Listo</button>
    </Modal>)
  return (
    <Modal titulo='🚚 Trasladar producto' cerrar={cerrar}>
      <div className='grid grid-cols-2 gap-2'>
        <label className='text-sm font-semibold'>Sale de{sel(de, v => { setDe(v); if (v === a) setA(bodegas.find(b => b.id !== v)?.id || '') })}</label>
        <label className='text-sm font-semibold'>Llega a{sel(a, setA, de)}</label>
      </div>
      <div className='rounded-xl border p-3 space-y-2' style={{ borderColor: '#EADFCF' }}>
        <div className='text-sm font-bold'>¿Cuántas unidades de cada uno?</div>
        {productos.map(p => (
          <label key={p.id} className='flex items-center gap-3 text-sm'>
            <span className='flex-1'>{p.nombre}<span className='block text-[11px] text-gray-500'>Hay {hay(p.id)} en {nom(de)}</span></span>
            <input type='number' min='0' inputMode='numeric' value={cant[p.id] ?? ''} placeholder='0' onChange={e => setCant(o => ({ ...o, [p.id]: e.target.value }))} className='w-20' style={{ fontSize: 16, padding: 8 }} />
          </label>))}
      </div>
      <label className='block text-sm font-semibold'>Nota (opcional)<input value={nota} onChange={e => setNota(e.target.value)} placeholder='Ej: lo llevó Mónica en la mañana' className='w-full mt-1' style={{ fontSize: 16, padding: 10 }} /></label>
      {err && <p className='text-sm' style={{ color: '#9B1C1C' }}>{err}</p>}
      <button disabled={ocupado || !total || !a || a === de} onClick={enviar} className='w-full rounded-xl py-3 font-bold text-white disabled:opacity-40' style={{ background: CARAMELO }}>Trasladar {total || ''} unidades</button>
    </Modal>
  )
}
