import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { GRUPOS, grupo, fechaCorta, hoyKey, sumarDias, leerTexto, linkPersona, puedeDictar, dictar } from '@/lib/tareas'

/* ✅ Tareas: todo lo pendiente por proyecto, responsable y fecha.
   Las tareas viven en mi_tareas (las mismas de Mi Día). Cada persona (Juan Pablo, Mónica…)
   recibe un link sin clave que le muestra solo sus proyectos. */

export default function Tareas() {
  const [tab, setTab] = useState('tareas')
  const [proyectos, setProyectos] = useState([])
  const [personas, setPersonas] = useState([])
  const [tareas, setTareas] = useState(null)
  const [error, setError] = useState(null)

  async function cargar() {
    const [p, g, t] = await Promise.all([
      supabase.from('tar_proyectos').select('*').order('orden'),
      supabase.from('tar_personas').select('*').order('nombre'),
      supabase.from('mi_tareas').select('*').or(`estado.eq.pendiente,hecha_en.gte.${sumarDias(-7)}`).order('fecha', { nullsFirst: false }).limit(800),
    ])
    const e = p.error || g.error || t.error
    if (e) { setError(e.message); setTareas([]); return }
    setProyectos(p.data); setPersonas(g.data); setTareas(t.data); setError(null)
  }
  useEffect(() => { cargar() }, [])

  return (
    <div className='p-4 max-w-2xl mx-auto'>
      <h1 className='text-xl font-medium mb-4'>Tareas</h1>
      <div className='flex gap-1.5 mb-4'>
        {[['tareas', '✅ Tareas'], ['personas', '👥 Personas']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg ${tab === k ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>{l}</button>
        ))}
      </div>
      {error && <p className='mb-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>No se pudo cargar: {error}</p>}
      {tareas === null ? <p className='text-gray-500'>Cargando…</p>
        : tab === 'tareas' ? <Lista {...{ tareas, proyectos, personas, recargar: cargar }} />
        : <Personas {...{ personas, proyectos, recargar: cargar }} />}
    </div>
  )
}

/* ---------------- Lista ---------------- */

function Lista({ tareas, proyectos, personas, recargar }) {
  const [filtroP, setFiltroP] = useState('todos')
  const [filtroR, setFiltroR] = useState('todos')
  const [editar, setEditar] = useState(null)
  const [verHechas, setVerHechas] = useState(false)
  const proy = Object.fromEntries(proyectos.map(p => [p.key, p]))
  const pers = Object.fromEntries(personas.map(p => [p.id, p]))

  const visibles = tareas.filter(t => (filtroP === 'todos' || t.proyecto === filtroP)
    && (filtroR === 'todos' || (filtroR === 'yo' ? !t.responsable_id : t.responsable_id === filtroR)))
  const porGrupo = {}
  visibles.forEach(t => { (porGrupo[grupo(t)] = porGrupo[grupo(t)] || []).push(t) })
  const pendientesDe = k => tareas.filter(t => t.estado === 'pendiente' && t.proyecto === k).length

  async function marcar(t) {
    const hecha = t.estado !== 'hecha'
    const { error } = await supabase.from('mi_tareas').update({ estado: hecha ? 'hecha' : 'pendiente', hecha_en: hecha ? new Date().toISOString() : null, hecha_por: hecha ? 'Joseph' : null }).eq('id', t.id)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    recargar()
  }

  return (
    <div className='space-y-4'>
      <Rapida proyectos={proyectos} personas={personas} proyectoActual={filtroP} listo={recargar} />

      <div className='flex gap-1.5 overflow-x-auto pb-1'>
        <Chip on={filtroP === 'todos'} onClick={() => setFiltroP('todos')}>Todos</Chip>
        {proyectos.map(p => (
          <Chip key={p.key} on={filtroP === p.key} color={p.color} onClick={() => setFiltroP(p.key)}>
            {p.emoji} {p.nombre}{pendientesDe(p.key) ? ` · ${pendientesDe(p.key)}` : ''}
          </Chip>
        ))}
      </div>
      <div className='flex gap-1.5 overflow-x-auto pb-1 -mt-2'>
        {[['todos', 'Todos'], ['yo', '🙋 Yo'], ...personas.filter(p => p.activo).map(p => [p.id, p.nombre.split(' ')[0]])].map(([k, l]) => (
          <button key={k} onClick={() => setFiltroR(k)} className={`px-2.5 py-1 text-xs rounded-full border whitespace-nowrap ${filtroR === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200 text-gray-600'}`}>{l}</button>
        ))}
      </div>

      {GRUPOS.map(([k, titulo]) => porGrupo[k]?.length ? (
        <section key={k}>
          <h2 className='text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5'>{titulo} ({porGrupo[k].length})</h2>
          <div className='space-y-1.5'>
            {porGrupo[k].map(t => <Fila key={t.id} t={t} proy={proy[t.proyecto]} resp={pers[t.responsable_id]} marcar={() => marcar(t)} abrir={() => setEditar(t)} />)}
          </div>
        </section>
      ) : null)}
      {!visibles.some(t => t.estado === 'pendiente') && <p className='card text-center text-gray-500 py-8'>🎉 Nada pendiente aquí.</p>}

      {porGrupo.hechas?.length > 0 && (
        <section>
          <button className='text-xs font-semibold uppercase tracking-wide text-gray-500' onClick={() => setVerHechas(!verHechas)}>✓ Hechas esta semana ({porGrupo.hechas.length}) {verHechas ? '▲' : '▼'}</button>
          {verHechas && <div className='space-y-1.5 mt-1.5'>{porGrupo.hechas.map(t => <Fila key={t.id} t={t} proy={proy[t.proyecto]} resp={pers[t.responsable_id]} marcar={() => marcar(t)} abrir={() => setEditar(t)} />)}</div>}
        </section>
      )}

      {editar && <Editar t={editar} proyectos={proyectos} personas={personas} cerrar={() => setEditar(null)} listo={() => { setEditar(null); recargar() }} />}
    </div>
  )
}

function Chip({ on, color, onClick, children }) {
  return <button onClick={onClick} className='px-3 py-1.5 text-sm rounded-full border whitespace-nowrap'
    style={on ? { background: color || '#1a1a1a', borderColor: color || '#1a1a1a', color: '#fff' } : { background: '#fff', borderColor: '#e5e7eb', color: '#4b5563' }}>{children}</button>
}

function Fila({ t, proy, resp, marcar, abrir }) {
  const hecha = t.estado === 'hecha'
  const vencida = !hecha && t.fecha && t.fecha < hoyKey()
  return (
    <div className='flex items-start gap-3 rounded-xl bg-white border border-gray-200 px-3 py-2.5' style={{ borderLeft: `4px solid ${proy?.color || '#9ca3af'}` }}>
      <button onClick={marcar} aria-label={hecha ? 'Marcar pendiente' : 'Marcar hecha'}
        className={`mt-0.5 w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center text-sm ${hecha ? 'bg-green-600 border-green-600 text-white' : 'border-gray-300'}`}>{hecha ? '✓' : ''}</button>
      <button className='min-w-0 flex-1 text-left' onClick={abrir}>
        <div className={`text-[15px] leading-snug ${hecha ? 'line-through text-gray-400' : ''}`}>{t.prioridad === 'alta' && !hecha ? '⚡ ' : ''}{t.titulo}</div>
        <div className='flex flex-wrap gap-x-2 gap-y-0.5 mt-1 text-xs text-gray-500'>
          {proy && <span>{proy.emoji} {proy.nombre}</span>}
          <span>{resp ? `👤 ${resp.nombre}` : '🙋 Yo'}</span>
          {t.fecha && <span className={vencida ? 'text-red-600 font-semibold' : ''}>📅 {fechaCorta(t.fecha)}</span>}
          {t.creada_por && <span>· anotó {t.creada_por.split(' ')[0]}</span>}
          {hecha && t.hecha_por && <span>· hizo {t.hecha_por.split(' ')[0]}</span>}
          {t.nota && <span>· 📝</span>}
        </div>
      </button>
    </div>
  )
}

/* ---------------- Anotar rápido ---------------- */

function Rapida({ proyectos, personas, proyectoActual, listo }) {
  const [texto, setTexto] = useState('')
  const [f, setF] = useState({ proyecto: '', responsable_id: '', fecha: '', prioridad: 'normal' })
  const [tocado, setTocado] = useState({})
  const [ocupado, setOcupado] = useState(false)
  const activas = personas.filter(p => p.activo)
  const mic = useMicrofono({ onTexto: setTexto })

  // Lo que se escribe propone proyecto, responsable y fecha (si no los cambiaste a mano)
  const leido = useMemo(() => leerTexto(texto, activas), [texto, personas])
  const val = k => tocado[k] ? f[k] : (leido[k] || (k === 'proyecto' ? (proyectoActual !== 'todos' ? proyectoActual : 'chester') : k === 'prioridad' ? f.prioridad : ''))
  const set = (k, v) => { setF({ ...f, [k]: v }); setTocado({ ...tocado, [k]: true }) }

  async function guardar(e) {
    e.preventDefault()
    if (!leido.titulo) return
    setOcupado(true)
    const { error } = await supabase.from('mi_tareas').insert({
      titulo: leido.titulo, proyecto: val('proyecto'), responsable_id: val('responsable_id') || null,
      fecha: val('fecha') || null, prioridad: f.prioridad,
    })
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    setTexto(''); setF({ proyecto: '', responsable_id: '', fecha: '', prioridad: 'normal' }); setTocado({})
    listo()
  }

  const fechas = [['', 'Sin fecha'], [hoyKey(), 'Hoy'], [sumarDias(1), 'Mañana'], [sumarDias(7), 'En 1 semana']]
  return (
    <form onSubmit={guardar} className='card space-y-2'>
      <div className='flex gap-2'>
        <input value={texto} onChange={e => setTexto(e.target.value)} placeholder={mic.oyendo ? 'Te escucho… 🎙️' : 'Escribe o toca 🎤 y habla'} aria-label='Nueva tarea' className='text-base flex-1' />
        <button type='button' onClick={() => mic.tocar(texto)} aria-label={mic.oyendo ? 'Parar de escuchar' : 'Dictar tarea'}
          className={`shrink-0 w-12 h-12 rounded-full text-xl flex items-center justify-center ${mic.oyendo ? 'bg-red-600 text-white animate-pulse' : 'bg-gray-900 text-white'}`}>{mic.oyendo ? '■' : '🎤'}</button>
      </div>
      {mic.aviso && <p className='text-xs text-amber-700'>{mic.aviso}</p>}
      {texto.trim() && (
        <>
          <div className='grid grid-cols-2 gap-2'>
            <select value={val('proyecto')} onChange={e => set('proyecto', e.target.value)} aria-label='Proyecto'>
              {proyectos.map(p => <option key={p.key} value={p.key}>{p.emoji} {p.nombre}</option>)}
            </select>
            <select value={val('responsable_id')} onChange={e => set('responsable_id', e.target.value)} aria-label='Responsable'>
              <option value=''>🙋 Yo</option>
              {activas.map(p => <option key={p.id} value={p.id}>👤 {p.nombre}</option>)}
            </select>
          </div>
          <div className='flex flex-wrap gap-1.5 items-center'>
            {fechas.map(([k, l]) => (
              <button type='button' key={l} onClick={() => set('fecha', k)} className={`px-2.5 py-1 text-xs rounded-full border ${val('fecha') === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300'}`}>{l}</button>
            ))}
            <input type='date' value={val('fecha')} onChange={e => set('fecha', e.target.value)} aria-label='Fecha' style={{ width: 'auto', padding: '4px 6px', fontSize: 12 }} />
            <button type='button' onClick={() => setF({ ...f, prioridad: f.prioridad === 'alta' ? 'normal' : 'alta' })} className={`px-2.5 py-1 text-xs rounded-full border ${f.prioridad === 'alta' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white border-gray-300'}`}>⚡ Urgente</button>
          </div>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-xs text-gray-500 truncate'>“{leido.titulo}”</span>
            <button className='btn btn-primary shrink-0' disabled={ocupado}>{ocupado ? 'Guardando…' : '+ Agregar'}</button>
          </div>
        </>
      )}
    </form>
  )
}

/* ---------------- Editar ---------------- */

function Editar({ t, proyectos, personas, cerrar, listo }) {
  const [f, setF] = useState({ titulo: t.titulo, proyecto: t.proyecto || 'chester', responsable_id: t.responsable_id || '', fecha: t.fecha || '', prioridad: t.prioridad || 'normal', nota: t.nota || '' })
  const [borrar, setBorrar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e) {
    e.preventDefault()
    if (!f.titulo.trim()) return
    setOcupado(true)
    const { error } = await supabase.from('mi_tareas').update({ titulo: f.titulo.trim(), proyecto: f.proyecto, responsable_id: f.responsable_id || null, fecha: f.fecha || null, prioridad: f.prioridad, nota: f.nota.trim() || null }).eq('id', t.id)
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    listo()
  }
  async function eliminar() {
    if (!borrar) { setBorrar(true); return }
    const { error } = await supabase.from('mi_tareas').delete().eq('id', t.id)
    if (error) { alert('No se pudo borrar: ' + error.message); return }
    listo()
  }
  return (
    <div className='fixed inset-0 z-40 bg-black/40 flex items-end md:items-center justify-center' onClick={cerrar}>
      <form onSubmit={guardar} onClick={e => e.stopPropagation()} className='bg-white w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 space-y-3 max-h-[90vh] overflow-y-auto' style={{ paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}>
        <h2 className='text-lg font-semibold'>Editar tarea</h2>
        <textarea rows={2} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} aria-label='Tarea' />
        <div className='grid grid-cols-2 gap-2'>
          <L t='Proyecto'><select value={f.proyecto} onChange={e => setF({ ...f, proyecto: e.target.value })}>{proyectos.map(p => <option key={p.key} value={p.key}>{p.emoji} {p.nombre}</option>)}</select></L>
          <L t='Responsable'><select value={f.responsable_id} onChange={e => setF({ ...f, responsable_id: e.target.value })}><option value=''>🙋 Yo</option>{personas.filter(p => p.activo || p.id === f.responsable_id).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></L>
          <L t='Fecha'><input type='date' value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></L>
          <L t='Prioridad'><select value={f.prioridad} onChange={e => setF({ ...f, prioridad: e.target.value })}><option value='normal'>Normal</option><option value='alta'>⚡ Urgente</option></select></L>
        </div>
        <L t='Nota (opcional)'><textarea rows={2} value={f.nota} onChange={e => setF({ ...f, nota: e.target.value })} /></L>
        <div className='flex gap-2'>
          <button className='btn btn-primary flex-1' disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          <button type='button' className='btn' onClick={cerrar}>Cancelar</button>
        </div>
        <button type='button' className='text-sm text-red-600 w-full' onClick={eliminar}>{borrar ? 'Toca otra vez para borrar' : 'Borrar tarea'}</button>
      </form>
    </div>
  )
}

/* ---------------- Personas ---------------- */

function Personas({ personas, proyectos, recargar }) {
  const [editando, setEditando] = useState(null)
  const proy = Object.fromEntries(proyectos.map(p => [p.key, p]))

  function enviar(p) {
    const proyNombres = p.proyectos.map(k => proy[k]?.nombre).filter(Boolean).join(', ')
    const texto = `Hola ${p.nombre.split(' ')[0]} 👋 Aquí puedes ver y anotar las tareas de ${proyNombres}. Cuando termines una, márcala ✅ y me llega el aviso.\n\n${linkPersona(p.token)}`
    const tel = String(p.whatsapp || '').replace(/\D/g, '')
    window.open(`https://wa.me/${tel.length === 10 ? '57' + tel : tel}?text=${encodeURIComponent(texto)}`, '_blank')
  }
  async function copiar(p) {
    try { await navigator.clipboard.writeText(linkPersona(p.token)); alert('Link copiado') } catch (e) { prompt('Copia el link:', linkPersona(p.token)) }
  }

  return (
    <div className='space-y-3'>
      <p className='text-sm text-gray-600'>Cada persona recibe un <b>link sin clave</b> que le muestra solo sus proyectos. Ahí ve sus tareas, las marca hechas y puede anotar nuevas.</p>
      {personas.map(p => editando === p.id
        ? <EditarPersona key={p.id} p={p} proyectos={proyectos} cerrar={() => setEditando(null)} listo={() => { setEditando(null); recargar() }} />
        : (
          <div key={p.id} className={`card space-y-2 ${p.activo ? '' : 'opacity-50'}`}>
            <div className='flex justify-between gap-2 items-start'>
              <div>
                <div className='font-semibold'>{p.nombre}{!p.activo && ' (sin acceso)'}</div>
                <div className='flex flex-wrap gap-1 mt-1'>
                  {p.proyectos.map(k => proy[k] && <span key={k} className='text-xs rounded-full px-2 py-0.5 text-white' style={{ background: proy[k].color }}>{proy[k].emoji} {proy[k].nombre}</span>)}
                  {!p.proyectos.length && <span className='text-xs text-gray-400'>Sin proyectos</span>}
                </div>
              </div>
              <button className='text-sm text-gray-600 underline' onClick={() => setEditando(p.id)}>Editar</button>
            </div>
            {p.activo && (
              <div className='grid grid-cols-2 gap-2'>
                <button className='rounded-lg py-2 text-sm font-semibold text-white' style={{ background: '#25D366' }} onClick={() => enviar(p)}>📲 Enviar link</button>
                <button className='btn text-sm' onClick={() => copiar(p)}>🔗 Copiar link</button>
              </div>
            )}
          </div>
        ))}
      {editando === 'nueva'
        ? <EditarPersona p={{ nombre: '', whatsapp: '', proyectos: [], activo: true }} proyectos={proyectos} cerrar={() => setEditando(null)} listo={() => { setEditando(null); recargar() }} />
        : <button className='btn w-full' onClick={() => setEditando('nueva')}>+ Agregar persona</button>}
    </div>
  )
}

function EditarPersona({ p, proyectos, cerrar, listo }) {
  const [f, setF] = useState({ nombre: p.nombre, whatsapp: p.whatsapp || '', proyectos: p.proyectos, activo: p.activo })
  const [ocupado, setOcupado] = useState(false)
  const toggle = k => setF({ ...f, proyectos: f.proyectos.includes(k) ? f.proyectos.filter(x => x !== k) : [...f.proyectos, k] })
  async function guardar(e) {
    e.preventDefault()
    if (!f.nombre.trim()) return
    setOcupado(true)
    const d = { nombre: f.nombre.trim(), whatsapp: f.whatsapp.replace(/\D/g, '') || null, proyectos: f.proyectos, activo: f.activo }
    const { error } = p.id ? await supabase.from('tar_personas').update(d).eq('id', p.id) : await supabase.from('tar_personas').insert(d)
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    listo()
  }
  async function nuevoLink() {
    if (!confirm('El link anterior deja de funcionar. ¿Seguro?')) return
    const token = Array.from(crypto.getRandomValues(new Uint8Array(12))).map(b => b.toString(16).padStart(2, '0')).join('')
    const { error } = await supabase.from('tar_personas').update({ token }).eq('id', p.id)
    if (error) { alert('No se pudo cambiar: ' + error.message); return }
    listo()
  }
  return (
    <form className='card space-y-3 border-gray-900' onSubmit={guardar}>
      <div className='grid grid-cols-2 gap-2'>
        <L t='Nombre'><input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} placeholder='Ej: Juan Pablo' /></L>
        <L t='WhatsApp (opcional)'><input inputMode='tel' value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder='3001234567' /></L>
      </div>
      <div>
        <div className='text-xs text-gray-500 mb-1'>Proyectos que puede ver</div>
        <div className='flex flex-wrap gap-1.5'>
          {proyectos.map(x => (
            <button type='button' key={x.key} onClick={() => toggle(x.key)} className='px-3 py-1.5 text-sm rounded-full border'
              style={f.proyectos.includes(x.key) ? { background: x.color, borderColor: x.color, color: '#fff' } : { background: '#fff', borderColor: '#d1d5db' }}>{x.emoji} {x.nombre}</button>
          ))}
        </div>
      </div>
      {p.id && (
        <label className='flex items-center gap-2 text-sm'>
          <input type='checkbox' checked={!f.activo} onChange={e => setF({ ...f, activo: !e.target.checked })} style={{ width: 'auto' }} /> Quitarle el acceso (el link deja de funcionar)
        </label>
      )}
      <div className='flex gap-2'>
        <button className='btn btn-primary flex-1' disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
        <button type='button' className='btn' onClick={cerrar}>Cancelar</button>
      </div>
      {p.id && <button type='button' className='text-xs text-gray-500 underline' onClick={nuevoLink}>Cambiar el link (si se lo pasaron a alguien más)</button>}
    </form>
  )
}

function L({ t, children }) {
  return <div><label className='text-xs text-gray-500 mb-1 block'>{t}</label>{children}</div>
}

function useMicrofono({ onTexto }) {
  const [oyendo, setOyendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const parar = useRef(null)
  const base = useRef('')
  function tocar(actual) {
    if (oyendo) { parar.current && parar.current(); return }
    if (!puedeDictar()) { setAviso('En este celular usa el 🎤 del teclado para dictar.'); return }
    base.current = actual ? actual.trim() + ' ' : ''
    setAviso('')
    parar.current = dictar({
      alTexto: t => onTexto(base.current + t),
      alTerminar: () => setOyendo(false),
      alError: e => { setOyendo(false); setAviso(e === 'not-allowed' ? 'Dale permiso al micrófono para poder dictar.' : e === 'no-speech' ? 'No te escuché, intenta otra vez.' : 'Usa el 🎤 del teclado para dictar.') },
    })
    if (parar.current) setOyendo(true)
  }
  return { tocar, oyendo, aviso }
}
