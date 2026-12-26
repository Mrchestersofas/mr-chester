// Campus 360 · formulario de colegio (crear o editar), con sus contactos
import { useState } from 'react'
import { FUENTES, PLANES, NOCHE, INK_MUTED, LINE, hoyISO, sumarDias } from '@/lib/campus'

const vacio = { nombre: '', ciudad: '', estudiantes: '', tipo: 'Privado', web: '', fuente: 'referido', evento: '', prioridad: 'media', plan: 'seguro', notas: '', proxima_accion: 'Primer contacto', proxima_fecha: '', contactos: [{ nombre: '', cargo: 'Rector(a)', correo: '', whatsapp: '', linkedin: '', principal: true }] }

export default function C360Form({ inicial, equipo = [], rapido = false, guardar, cancelar }) {
  const [f, setF] = useState(() => ({ ...vacio, proxima_fecha: sumarDias(hoyISO(), 1), ...(inicial || {}), contactos: inicial?.contactos?.length ? inicial.contactos : vacio.contactos }))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const setK = (i, k, v) => setF(s => ({ ...s, contactos: s.contactos.map((c, j) => j === i ? { ...c, [k]: v } : c) }))
  async function enviar(e) {
    e.preventDefault()
    if (!f.nombre.trim()) { setError('Escribe el nombre del colegio.'); return }
    setGuardando(true); setError('')
    try { await guardar({ ...f, estudiantes: f.estudiantes === '' ? '' : String(f.estudiantes).replace(/\D/g, '') }) } catch (er) { setError(er.message); setGuardando(false) }
  }
  const campo = 'w-full mt-1'
  return (
    <form onSubmit={enviar} className='space-y-4'>
      <div className='grid md:grid-cols-2 gap-3'>
        <label className='text-sm font-semibold md:col-span-2'>Colegio<input className={campo} value={f.nombre} onChange={e => set('nombre', e.target.value)} placeholder='Nombre del colegio' autoFocus={!inicial} /></label>
        <label className='text-sm font-semibold'>Ciudad<input className={campo} value={f.ciudad || ''} onChange={e => set('ciudad', e.target.value)} /></label>
        <label className='text-sm font-semibold'>Número de estudiantes<input className={campo} inputMode='numeric' value={f.estudiantes ?? ''} onChange={e => set('estudiantes', e.target.value)} placeholder='Ej.: 600' /></label>
      </div>
      <div>
        <span className='text-sm font-semibold'>¿De dónde llegó?</span>
        <div className='flex flex-wrap gap-2 mt-1'>{FUENTES.map(x => <button type='button' key={x.k} onClick={() => set('fuente', x.k)} className='rounded-full px-3 py-1.5 text-sm' style={f.fuente === x.k ? { background: NOCHE, color: '#fff' } : { background: '#fff', border: `1px solid ${LINE}` }}>{x.i} {x.l}</button>)}</div>
        {(f.fuente === 'feria' || f.fuente === 'referido') && <input className={campo} value={f.evento || ''} onChange={e => set('evento', e.target.value)} placeholder={f.fuente === 'feria' ? '¿Qué feria o evento?' : '¿Quién lo refirió?'} />}
      </div>
      {f.contactos.map((c, i) => (
        <div key={i} className='rounded-2xl p-3 space-y-2' style={{ background: '#F4F7FB' }}>
          <div className='flex justify-between items-center'><b className='text-sm'>👤 {i === 0 ? 'Contacto principal' : `Contacto ${i + 1}`}</b>{i > 0 && <button type='button' className='text-xs underline' style={{ color: INK_MUTED }} onClick={() => setF(s => ({ ...s, contactos: s.contactos.filter((_, j) => j !== i) }))}>Quitar</button>}</div>
          <div className='grid md:grid-cols-2 gap-2'>
            <input value={c.nombre} onChange={e => setK(i, 'nombre', e.target.value)} placeholder='Nombre' />
            <input value={c.cargo || ''} onChange={e => setK(i, 'cargo', e.target.value)} placeholder='Cargo (rector, coordinador…)' />
            <input value={c.whatsapp || ''} onChange={e => setK(i, 'whatsapp', e.target.value)} placeholder='WhatsApp' inputMode='tel' />
            <input value={c.correo || ''} onChange={e => setK(i, 'correo', e.target.value)} placeholder='Correo' inputMode='email' autoCapitalize='none' />
            {!rapido && <input className='md:col-span-2' value={c.linkedin || ''} onChange={e => setK(i, 'linkedin', e.target.value)} placeholder='Enlace de LinkedIn (opcional)' autoCapitalize='none' />}
          </div>
        </div>
      ))}
      <button type='button' className='text-sm font-semibold' style={{ color: '#0B7C93' }} onClick={() => setF(s => ({ ...s, contactos: [...s.contactos, { nombre: '', cargo: '', correo: '', whatsapp: '', linkedin: '', principal: false }] }))}>➕ Otro contacto</button>
      {!rapido && (
        <div className='grid md:grid-cols-3 gap-3'>
          <label className='text-sm font-semibold'>Plan que le interesa<select className={campo} value={f.plan} onChange={e => set('plan', e.target.value)}>{PLANES.map(p => <option key={p.k} value={p.k}>{p.l}</option>)}</select></label>
          <label className='text-sm font-semibold'>Prioridad<select className={campo} value={f.prioridad} onChange={e => set('prioridad', e.target.value)}><option value='alta'>🔥 Alta</option><option value='media'>Media</option><option value='baja'>Baja</option></select></label>
          <label className='text-sm font-semibold'>Responsable<select className={campo} value={f.responsable || ''} onChange={e => set('responsable', e.target.value)}><option value=''>—</option>{equipo.map(n => <option key={n}>{n}</option>)}</select></label>
        </div>
      )}
      <div className='grid md:grid-cols-3 gap-3'>
        <label className='text-sm font-semibold md:col-span-2'>Siguiente paso<input className={campo} value={f.proxima_accion || ''} onChange={e => set('proxima_accion', e.target.value)} placeholder='Ej.: Llamar a la rectora' /></label>
        <label className='text-sm font-semibold'>¿Cuándo?<input className={campo} type='date' value={f.proxima_fecha || ''} onChange={e => set('proxima_fecha', e.target.value)} /></label>
      </div>
      <label className='text-sm font-semibold block'>Notas<textarea className={campo} rows={rapido ? 2 : 3} value={f.notas || ''} onChange={e => set('notas', e.target.value)} placeholder='Lo que le interesa, lo que le duele, con qué trabaja hoy…' /></label>
      {error && <p className='text-sm' style={{ color: '#9B1C1C' }}>{error}</p>}
      <div className='flex gap-2'>
        <button disabled={guardando} className='flex-1 rounded-2xl py-3 font-bold text-white' style={{ background: NOCHE }}>{guardando ? 'Guardando…' : inicial?.id ? 'Guardar cambios' : '➕ Guardar colegio'}</button>
        {cancelar && <button type='button' onClick={cancelar} className='rounded-2xl px-4 py-3 font-semibold' style={{ border: `1px solid ${LINE}`, background: '#fff' }}>Cancelar</button>}
      </div>
    </form>
  )
}
