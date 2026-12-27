// Campus 360 · Ajustes (solo admin): equipo y PINs, precios, ejemplos
import { useState } from 'react'
import { NOCHE, ORBITA_TXT, MENTA, ALERTA, INK_MUTED, LINE, PLANES, pesos } from '@/lib/campus'

const ROLES = [['socio', 'Socio (ve todo menos ajustes)'], ['comercial', 'Comercial (CRM y prospección)'], ['admin', 'Administrador']]

export default function C360Ajustes({ datos, rpc }) {
  const caja = { background: '#fff', border: `1px solid ${LINE}` }
  return (
    <div className='space-y-5'>
      <Equipo datos={datos} rpc={rpc} caja={caja} />
      <Precios datos={datos} rpc={rpc} caja={caja} />
      {(datos.colegios || []).some(c => c.ejemplo) && (
        <div className='rounded-3xl p-4 space-y-2' style={{ background: '#FFF4E8' }}>
          <h2 className='font-bold'>🧪 Colegios de ejemplo</h2>
          <p className='text-sm' style={{ color: '#8A4B12' }}>Hay {(datos.colegios || []).filter(c => c.ejemplo).length} colegios de muestra para ver cómo funciona todo. Bórralos cuando empieces con los reales.</p>
          <button onClick={async () => { if (confirm('¿Borrar todos los colegios de ejemplo? Los reales no se tocan.')) await rpc('c360_borrar_ejemplos') }} className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: ALERTA }}>Borrar ejemplos</button>
        </div>
      )}
    </div>
  )
}

function Equipo({ datos, rpc, caja }) {
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState('')
  async function guardar(e) {
    e.preventDefault(); setMsg('')
    try { await rpc('c360_usuario_guardar', { p_x: f }); setMsg(`✓ ${f.nombre} guardado.${f.id ? '' : ` Entra en esta misma página con el usuario “${f.usuario}” y su PIN.`}`); setF(null) } catch (er) { setMsg(er.message) }
  }
  return (
    <div className='rounded-3xl p-4 space-y-3' style={caja}>
      <div className='flex justify-between items-center'><h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>👥 Equipo</h2>{!f && <button onClick={() => setF({ nombre: 'Elie', usuario: 'elie', pin: '', rol: 'socio', email: '' })} className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: NOCHE }}>➕ Agregar persona</button>}</div>
      {(datos.usuarios || []).map(u => (
        <div key={u.id} className='flex flex-wrap items-center gap-2 rounded-2xl p-3' style={{ background: '#F4F7FB', opacity: u.activo ? 1 : .5 }}>
          <span className='flex-1 min-w-[160px]'><b>{u.nombre}</b> <span className='text-xs' style={{ color: INK_MUTED }}>· usuario “{u.usuario}” · {u.rol}{u.email ? ` · ${u.email}` : ' · sin correo de avisos'}</span></span>
          <button onClick={() => setF({ id: u.id, nombre: u.nombre, usuario: u.usuario, rol: u.rol, email: u.email || '', pin: '' })} className='text-sm font-semibold' style={{ color: ORBITA_TXT }}>✏️ Editar</button>
        </div>
      ))}
      {f && (
        <form onSubmit={guardar} className='rounded-2xl p-3 space-y-2' style={{ border: `2px solid ${NOCHE}` }}>
          <div className='grid md:grid-cols-2 gap-2'>
            <label className='text-sm font-semibold'>Nombre<input className='w-full mt-1' value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
            <label className='text-sm font-semibold'>Usuario<input className='w-full mt-1' value={f.usuario} disabled={!!f.id} autoCapitalize='none' onChange={e => setF({ ...f, usuario: e.target.value.replace(/\s/g, '').toLowerCase() })} /></label>
            <label className='text-sm font-semibold'>{f.id ? 'PIN nuevo (déjalo vacío para no cambiarlo)' : 'PIN (mínimo 4 números)'}<input className='w-full mt-1' type='password' inputMode='numeric' value={f.pin} onChange={e => setF({ ...f, pin: e.target.value.replace(/\D/g, '') })} /></label>
            <label className='text-sm font-semibold'>Correo para avisos de leads<input className='w-full mt-1' inputMode='email' autoCapitalize='none' value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
            <label className='text-sm font-semibold md:col-span-2'>Rol<select className='w-full mt-1' value={f.rol} onChange={e => setF({ ...f, rol: e.target.value })}>{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          {f.id && <label className='text-sm flex items-center gap-2'><input type='checkbox' style={{ width: 'auto' }} checked={f.activo !== false} onChange={e => setF({ ...f, activo: e.target.checked })} /> Activo (si lo quitas, ya no puede entrar)</label>}
          <div className='flex gap-2'><button className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: NOCHE }}>Guardar</button><button type='button' onClick={() => setF(null)} className='rounded-xl px-4 py-2' style={{ background: '#F4F7FB' }}>Cancelar</button></div>
        </form>
      )}
      {msg && <p className='text-sm' style={{ color: msg.startsWith('✓') ? MENTA : ALERTA }}>{msg}</p>}
    </div>
  )
}

function Precios({ datos, rpc, caja }) {
  const [v, setV] = useState(() => JSON.parse(JSON.stringify(datos.config || {})))
  const [ok, setOk] = useState('')
  const num = x => Number(String(x).replace(/\D/g, '') || 0)
  const setPlan = (k, x) => setV(s => ({ ...s, planes: { ...(s.planes || {}), [k]: num(x) } }))
  return (
    <div className='rounded-3xl p-4 space-y-3' style={caja}>
      <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>💲 Precios y datos</h2>
      <p className='text-sm' style={{ color: INK_MUTED }}>Con estos valores se calculan las propuestas y el valor de cada colegio en el CRM.</p>
      <div className='grid grid-cols-1 md:grid-cols-3 gap-2'>
        {PLANES.map(p => <label key={p.k} className='text-sm font-semibold'>{p.l} · por estudiante/mes<input className='w-full mt-1' inputMode='numeric' value={v.planes?.[p.k] ?? ''} onChange={e => setPlan(p.k, e.target.value)} /><span className='text-xs font-normal' style={{ color: INK_MUTED }}>{p.d}</span></label>)}
        <label className='text-sm font-semibold'>Mensualidad fija<input className='w-full mt-1' inputMode='numeric' value={v.fijo ?? ''} onChange={e => setV({ ...v, fijo: num(e.target.value) })} /></label>
        <label className='text-sm font-semibold'>Implementación (una vez)<input className='w-full mt-1' inputMode='numeric' value={v.implementacion ?? ''} onChange={e => setV({ ...v, implementacion: num(e.target.value) })} /></label>
        <label className='text-sm font-semibold'>Red de exalumnos / mes<input className='w-full mt-1' inputMode='numeric' value={v.exalumnos ?? ''} onChange={e => setV({ ...v, exalumnos: num(e.target.value) })} /></label>
        <label className='text-sm font-semibold'>Instagram de Campus 360<input className='w-full mt-1' autoCapitalize='none' placeholder='usuario sin @' value={v.instagram || ''} onChange={e => setV({ ...v, instagram: e.target.value.replace(/[@\s]/g, '') })} /></label>
        <label className='text-sm font-semibold'>Plan por defecto<select className='w-full mt-1' value={v.plan_defecto || 'seguro'} onChange={e => setV({ ...v, plan_defecto: e.target.value })}>{PLANES.map(p => <option key={p.k} value={p.k}>{p.l}</option>)}</select></label>
      </div>
      <div className='flex items-center gap-3'><button onClick={async () => { await rpc('c360_config_guardar', { p_v: v }); setOk('✓ Guardado') }} className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: NOCHE }}>Guardar</button>{ok && <span className='text-sm' style={{ color: MENTA }}>{ok}</span>}<span className='text-xs' style={{ color: INK_MUTED }}>Ej.: 600 estudiantes en Seguro = {pesos(600 * (v.planes?.seguro || 0))}/mes</span></div>
    </div>
  )
}
