import { useState } from 'react'
import { VERDE, ROJO, CREMA, pesos, cant, Modal, Boton, Tarjeta } from '@/lib/gunter'

/* Ajustes (solo admin): productos del menú con su receta (qué insumos lleva cada uno),
   insumos (unidad, mínimo para la alerta, costo; y receta si se prepara en el local) y usuarios con su PIN. */

import { DIAS3 } from '@/lib/gunterPlan'

const ROLES = [['caja', '🌭 Caja', 'Vende, cierra caja, prepara y registra mermas'], ['socio', '🤝 Socio', 'Ve ventas, finanzas e inventario (no cambia nada)'], ['admin', '⭐ Admin', 'Todo']]

function Receta({ receta, setReceta, insumos, excluir }) {
  const filas = Object.entries(receta || {})
  const libres = insumos.filter(i => !receta?.[i.id] && i.id !== excluir)
  const un = id => insumos.find(i => i.id === id)?.unidad
  return (
    <div className='rounded-xl p-3 space-y-2' style={{ background: CREMA }}>
      {filas.length === 0 && <p className='text-xs text-gray-500'>Sin insumos todavía.</p>}
      {filas.map(([id, q]) => (
        <div key={id} className='flex items-center gap-2 text-sm'>
          <span className='flex-1'>{insumos.find(i => i.id === id)?.nombre}</span>
          <input inputMode='decimal' value={q} onChange={e => setReceta({ ...receta, [id]: e.target.value })} className='w-20 text-right' />
          <span className='w-8 text-gray-500'>{un(id)}</span>
          <button onClick={() => { const r = { ...receta }; delete r[id]; setReceta(r) }} style={{ color: ROJO }}>✕</button>
        </div>
      ))}
      {libres.length > 0 && <select value='' onChange={e => e.target.value && setReceta({ ...receta, [e.target.value]: 1 })} className='w-full text-sm'>
        <option value=''>+ Agregar insumo…</option>{libres.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}</select>}
    </div>
  )
}

export default function GunAjustes({ datos, rpc }) {
  const [tab, setTab] = useState('productos')
  const [edit, setEdit] = useState(null)
  const [msg, setMsg] = useState(null)
  const ins = datos.insumos
  const nombreIns = id => ins.find(i => i.id === id)
  const costoReceta = rec => Object.entries(rec || {}).reduce((a, [id, q]) => a + (nombreIns(id)?.costo_unit || 0) * Number(q || 0), 0)
  const limpia = rec => Object.fromEntries(Object.entries(rec || {}).filter(([, q]) => Number(q) > 0).map(([k, q]) => [k, Number(q)]))

  async function guardar() {
    setMsg(null)
    try {
      const f = edit.item
      if (edit.tipo === 'producto') await rpc('gun_guardar_producto', { p: { id: f.id || '', nombre: f.nombre, descripcion: f.descripcion || '', precio: Number(f.precio) || 0, categoria: f.categoria || '', foto: f.foto || '', receta: limpia(f.receta), activo: f.activo !== false } })
      if (edit.tipo === 'insumo') await rpc('gun_guardar_insumo', { p: { id: f.id || '', nombre: f.nombre, unidad: f.unidad, categoria: f.categoria || '', minimo: Number(f.minimo) || 0, costo_unit: Number(f.costo_unit) || 0, receta: limpia(f.receta), rinde: Number(f.rinde) || 1, activo: f.activo !== false,
        proveedor: f.proveedor || '', presentacion: f.presentacion || 1, presentacion_nombre: f.presentacion_nombre || '', dias_entrega: f.dias_entrega ?? 1, cada_dias: f.cada_dias ?? 7 } })
      if (edit.tipo === 'proveedor') await rpc('gun_guardar_proveedor', { p: { id: f.id || '', nombre: f.nombre, whatsapp: f.whatsapp || '', contacto: f.contacto || '', nota: f.nota || '', dias: f.dias || [], insumos: f.insumos || [], cada_dias: f.cada_dias || '', dias_entrega: f.dias_entrega || '', activo: f.activo !== false } })
      if (edit.tipo === 'usuario') await rpc('gun_guardar_usuario', { p: { id: f.id || '', nombre: f.nombre, usuario: f.usuario, rol: f.rol, pin: f.pin || '', activo: f.activo !== false } })
      setEdit(null)
    } catch (e) { setMsg(e.message) }
  }
  const set = (k, v) => setEdit(e => ({ ...e, item: { ...e.item, [k]: v } }))
  const txt = (k, l, p = {}) => <label className='block text-sm font-semibold'>{l}<input value={edit.item[k] ?? ''} onChange={e => set(k, e.target.value)} className='w-full mt-1' {...p} /></label>
  const cats = arr => Array.from(new Set(arr.map(x => x.categoria).filter(Boolean)))

  return (
    <div className='space-y-4'>
      <div className='flex gap-2 overflow-x-auto'>{[['productos', '🌭 Productos'], ['insumos', '📦 Insumos'], ['proveedores', '🚚 Proveedores'], ['usuarios', '👤 Usuarios']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className='rounded-full px-4 py-2 text-sm font-semibold' style={tab === k ? { background: VERDE, color: '#fff' } : { background: '#fff', color: VERDE }}>{l}</button>)}</div>

      {tab === 'productos' && <Tarjeta>
        <div className='flex justify-between items-center mb-2'><h2 className='font-bold'>Menú</h2><Boton className='!py-2 text-sm' onClick={() => setEdit({ tipo: 'producto', item: { nombre: '', precio: '', receta: {}, activo: true } })}>+ Producto</Boton></div>
        {datos.productos.map(p => { const c = costoReceta(p.receta); return (
          <button key={p.id} onClick={() => setEdit({ tipo: 'producto', item: { ...p, receta: { ...p.receta } } })} className='w-full flex items-center gap-3 border-b py-2 text-left' style={{ opacity: p.activo ? 1 : .45 }}>
            {p.foto ? <img src={p.foto} alt='' className='w-12 h-12 rounded-lg object-cover flex-none' /> : <span className='w-12 h-12 rounded-lg flex items-center justify-center text-2xl flex-none' style={{ background: CREMA }}>🌭</span>}
            <span className='flex-1 min-w-0'><b className='block'>{p.nombre}{!p.activo && ' (inactivo)'}</b><span className='text-xs text-gray-500'>{p.categoria} · {Object.keys(p.receta || {}).length} insumos{c > 0 ? ` · costo ${pesos(c)} · margen ${Math.round((p.precio - c) / p.precio * 100)}%` : ''}</span></span>
            <b style={{ color: ROJO }}>{pesos(p.precio)}</b>
          </button>) })}
      </Tarjeta>}

      {tab === 'insumos' && <Tarjeta>
        <div className='flex justify-between items-center mb-2'><h2 className='font-bold'>Insumos</h2><Boton className='!py-2 text-sm' onClick={() => setEdit({ tipo: 'insumo', item: { nombre: '', unidad: 'und', minimo: 0, costo_unit: 0, receta: {}, rinde: 1, activo: true } })}>+ Insumo</Boton></div>
        {ins.map(i => (
          <button key={i.id} onClick={() => setEdit({ tipo: 'insumo', item: { ...i, receta: { ...i.receta } } })} className='w-full flex justify-between gap-3 border-b py-2 text-left text-sm' style={{ opacity: i.activo ? 1 : .45 }}>
            <span><b>{i.nombre}</b>{Object.keys(i.receta || {}).length > 0 && ' 🥣'}<span className='block text-xs text-gray-500'>{i.categoria || 'Sin categoría'} · alerta en {cant(i.minimo, i.unidad)}</span></span>
            <span className='text-right'>{cant(i.stock, i.unidad)}<span className='block text-xs text-gray-500'>{i.costo_unit ? pesos(i.costo_unit) + ' / ' + i.unidad : 'sin costo'}</span></span>
          </button>
        ))}
      </Tarjeta>}

      {tab === 'proveedores' && <Tarjeta>
        <div className='flex justify-between items-center mb-2'><h2 className='font-bold'>Proveedores</h2><Boton className='!py-2 text-sm' onClick={() => setEdit({ tipo: 'proveedor', item: { nombre: '', whatsapp: '', contacto: '', dias: [], insumos: [], cada_dias: '7', dias_entrega: '1', activo: true } })}>+ Proveedor</Boton></div>
        {(datos.proveedores || []).length === 0 && <p className='text-sm text-gray-500'>Todavía no hay proveedores. Crea el primero con su WhatsApp y los insumos que le compras.</p>}
        {(datos.proveedores || []).map(pv => { const suyos = ins.filter(i => i.proveedor === pv.nombre); return (
          <button key={pv.id} onClick={() => setEdit({ tipo: 'proveedor', item: { ...pv, insumos: suyos.map(i => i.id), cada_dias: String(suyos[0]?.cada_dias ?? 7), dias_entrega: String(suyos[0]?.dias_entrega ?? 1) } })} className='w-full text-left border-b py-2 text-sm' style={{ opacity: pv.activo ? 1 : .45 }}>
            <div className='flex justify-between'><b>🚚 {pv.nombre}</b><span>{pv.whatsapp ? '💬 ' + pv.whatsapp : <span style={{ color: ROJO }}>sin WhatsApp</span>}</span></div>
            <div className='text-xs text-gray-500'>{(pv.dias || []).length ? 'Se le pide: ' + pv.dias.map(d => DIAS3[d]).join(', ') : 'Sin días de pedido'} · {suyos.length ? suyos.map(i => i.nombre).join(', ') : 'sin insumos'}</div>
          </button>) })}
        {ins.some(i => !i.proveedor && i.activo && !Object.keys(i.receta || {}).length) && <p className='text-xs mt-2' style={{ color: ROJO }}>⚠️ Sin proveedor: {ins.filter(i => !i.proveedor && i.activo && !Object.keys(i.receta || {}).length).map(i => i.nombre).join(', ')}</p>}
      </Tarjeta>}

      {tab === 'usuarios' && <Tarjeta>
        <div className='flex justify-between items-center mb-2'><h2 className='font-bold'>Usuarios</h2><Boton className='!py-2 text-sm' onClick={() => setEdit({ tipo: 'usuario', item: { nombre: '', usuario: '', rol: 'caja', pin: '', activo: true } })}>+ Usuario</Boton></div>
        {datos.usuarios.map(u => (
          <button key={u.id} onClick={() => setEdit({ tipo: 'usuario', item: { ...u, pin: '' } })} className='w-full flex justify-between border-b py-2 text-left text-sm' style={{ opacity: u.activo ? 1 : .45 }}>
            <span><b>{u.nombre}</b><span className='block text-xs text-gray-500'>usuario: {u.usuario}</span></span><span>{ROLES.find(r => r[0] === u.rol)?.[1]}</span>
          </button>
        ))}
      </Tarjeta>}

      {edit && (
        <Modal titulo={edit.item.id ? 'Editar' : 'Nuevo'} cerrar={() => setEdit(null)}>
          {edit.tipo === 'producto' && <>
            {txt('nombre', 'Nombre')}
            {txt('descripcion', 'Descripción (opcional)')}
            <div className='grid grid-cols-2 gap-2'>{txt('precio', 'Precio $', { inputMode: 'numeric' })}{txt('categoria', 'Categoría', { list: 'gun-cp' })}</div>
            <datalist id='gun-cp'>{cats(datos.productos).map(c => <option key={c} value={c} />)}</datalist>
            {txt('foto', 'Link de la foto (opcional)', { autoCapitalize: 'none' })}
            {edit.item.foto && <img src={edit.item.foto} alt='' className='w-24 h-24 rounded-xl object-cover' />}
            <p className='text-sm font-semibold'>¿Qué lleva? (se descuenta del inventario en cada venta)</p>
            <Receta receta={edit.item.receta} setReceta={r => set('receta', r)} insumos={ins.filter(i => i.activo)} />
            {costoReceta(edit.item.receta) > 0 && <p className='text-sm'>Costo: <b>{pesos(costoReceta(edit.item.receta))}</b> · Margen: <b>{Math.round((Number(edit.item.precio) - costoReceta(edit.item.receta)) / Number(edit.item.precio || 1) * 100)}%</b></p>}
          </>}
          {edit.tipo === 'insumo' && <>
            {txt('nombre', 'Nombre')}
            <div className='grid grid-cols-2 gap-2'>
              <label className='block text-sm font-semibold'>Unidad<select value={edit.item.unidad} onChange={e => set('unidad', e.target.value)} className='w-full mt-1'><option value='und'>Unidades</option><option value='g'>Gramos</option><option value='ml'>Mililitros</option></select></label>
              {txt('categoria', 'Categoría', { list: 'gun-ci' })}
            </div>
            <datalist id='gun-ci'>{cats(ins).map(c => <option key={c} value={c} />)}</datalist>
            <div className='grid grid-cols-2 gap-2'>{txt('minimo', `Avisar cuando quede (${edit.item.unidad})`, { inputMode: 'decimal' })}{txt('costo_unit', `Costo por ${edit.item.unidad} $`, { inputMode: 'decimal' })}</div>
            <p className='text-xs text-gray-500'>El costo se actualiza solo con cada compra. Aquí puedes poner uno inicial.</p>
            {!Object.keys(edit.item.receta || {}).length && <div className='rounded-xl p-3 space-y-2' style={{ background: CREMA }}>
              <p className='text-sm font-semibold'>🚚 Para el pedido sugerido</p>
              {txt('proveedor', 'Proveedor', { list: 'gun-pv' })}<datalist id='gun-pv'>{(datos.proveedores || []).map(pv => <option key={pv.id} value={pv.nombre} />)}</datalist>
              <div className='grid grid-cols-2 gap-2'>{txt('presentacion', `Cuánto trae (${edit.item.unidad})`, { inputMode: 'decimal' })}{txt('presentacion_nombre', 'Cómo viene', { placeholder: 'ej. paquete de 10' })}</div>
              <div className='grid grid-cols-2 gap-2'>{txt('cada_dias', 'Se le pide cada (días)', { inputMode: 'numeric' })}{txt('dias_entrega', 'Tarda en llegar (días)', { inputMode: 'numeric' })}</div>
            </div>}
            <p className='text-sm font-semibold'>¿Se prepara en el local? Ponle su receta (ej. salsa curry = ketchup + curry)</p>
            <Receta receta={edit.item.receta} setReceta={r => set('receta', r)} insumos={ins.filter(i => i.activo)} excluir={edit.item.id} />
            {Object.keys(edit.item.receta || {}).length > 0 && txt('rinde', `Con esa receta salen (${edit.item.unidad})`, { inputMode: 'decimal' })}
          </>}
          {edit.tipo === 'proveedor' && <>
            {txt('nombre', 'Nombre del proveedor')}
            <div className='grid grid-cols-2 gap-2'>{txt('whatsapp', 'WhatsApp', { inputMode: 'tel', placeholder: '300 123 4567' })}{txt('contacto', 'Contacto (opcional)')}</div>
            <p className='text-sm font-semibold'>📅 ¿Qué días se le pide?</p>
            <div className='flex gap-1 flex-wrap'>{DIAS3.map((d, k) => <button key={k} onClick={() => set('dias', (edit.item.dias || []).includes(k) ? edit.item.dias.filter(x => x !== k) : [...(edit.item.dias || []), k].sort())} className='rounded-full px-3 py-1.5 text-sm font-semibold' style={(edit.item.dias || []).includes(k) ? { background: VERDE, color: '#fff' } : { background: '#eee' }}>{d}</button>)}</div>
            <div className='grid grid-cols-2 gap-2'>{txt('cada_dias', 'Cada cuántos días', { inputMode: 'numeric' })}{txt('dias_entrega', 'Tarda en llegar (días)', { inputMode: 'numeric' })}</div>
            <p className='text-sm font-semibold'>📦 ¿Qué le compras?</p>
            <div className='rounded-xl p-2 max-h-56 overflow-y-auto' style={{ background: CREMA }}>
              {ins.filter(i => i.activo && !Object.keys(i.receta || {}).length).map(i => { const on = (edit.item.insumos || []).includes(i.id); return (
                <label key={i.id} className='flex items-center gap-2 py-1 text-sm'><input type='checkbox' style={{ width: 20, height: 20, flex: 'none' }} checked={on} onChange={() => set('insumos', on ? edit.item.insumos.filter(x => x !== i.id) : [...(edit.item.insumos || []), i.id])} />
                  <span className='flex-1 text-left'>{i.nombre}</span>{i.proveedor && i.proveedor !== edit.item.nombre && <span className='text-xs text-gray-500'>({i.proveedor})</span>}</label>) })}
            </div>
            {txt('nota', 'Nota (opcional)', { placeholder: 'ej. pedido mínimo, forma de pago' })}
            {edit.item.id && <button onClick={async () => { if (window.confirm(`¿Borrar a ${edit.item.nombre}?`)) { await rpc('gun_borrar_proveedor', { p_id: edit.item.id }); setEdit(null) } }} className='text-xs underline' style={{ color: ROJO }}>Borrar proveedor</button>}
          </>}
          {edit.tipo === 'usuario' && <>
            {txt('nombre', 'Nombre')}
            {!edit.item.id && txt('usuario', 'Usuario (sin espacios)', { autoCapitalize: 'none' })}
            <div className='space-y-1'>{ROLES.map(([k, l, d]) => <button key={k} onClick={() => set('rol', k)} className='w-full text-left rounded-xl border p-2 text-sm' style={edit.item.rol === k ? { background: VERDE, color: '#fff', borderColor: VERDE } : {}}><b>{l}</b> · {d}</button>)}</div>
            {txt('pin', edit.item.id ? 'PIN nuevo (déjalo vacío para no cambiarlo)' : 'PIN (mínimo 4 números)', { type: 'password', inputMode: 'numeric' })}
          </>}
          {edit.item.id && <label className='flex items-center gap-2 text-sm'><input type='checkbox' style={{ width: 20, height: 20, flex: 'none' }} checked={edit.item.activo !== false} onChange={e => set('activo', e.target.checked)} /> Activo</label>}
          {msg && <p className='text-sm' style={{ color: '#9B1C1C' }}>{msg}</p>}
          <Boton className='w-full' onClick={guardar}>Guardar</Boton>
        </Modal>
      )}
    </div>
  )
}
