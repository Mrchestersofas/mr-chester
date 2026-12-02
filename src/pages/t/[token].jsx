import { useEffect, useRef, useState } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { supabase } from '@/lib/supabase'
import { GRUPOS, grupo, fechaCorta, hoyKey, sumarDias, puedeDictar, dictar } from '@/lib/tareas'

/* Link compartido de tareas (sin clave): Juan Pablo, Mónica, Luis…
   Cada uno ve solo los proyectos que Joseph le asignó, marca hechas y anota nuevas. */

function TareasCompartidas() {
  const { query, isReady } = useRouter()
  const token = query.token
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [filtro, setFiltro] = useState('mias')
  const [nueva, setNueva] = useState(false)

  async function cargar() {
    const { data, error: e } = await supabase.rpc('tar_publico', { p_token: token })
    if (e) { setError(e.message.includes('activo') ? 'Este link ya no está activo.' : 'No se pudo cargar: ' + e.message); return }
    setD(data); setError(null)
  }
  useEffect(() => { if (isReady && token) cargar() }, [isReady, token])

  async function marcar(t) {
    const { error: e } = await supabase.rpc('tar_pub_marcar', { p_token: token, p_tarea: t.id, p_hecha: t.estado !== 'hecha' })
    if (e) { alert('No se pudo guardar: ' + e.message); return }
    cargar()
  }

  const proy = Object.fromEntries((d?.proyectos || []).map(p => [p.key, p]))
  const pers = Object.fromEntries((d?.personas || []).map(p => [p.id, p]))
  const yo = d?.yo
  const visibles = (d?.tareas || []).filter(t => filtro === 'todas' || t.responsable_id === yo?.id)
  const porGrupo = {}
  visibles.forEach(t => { (porGrupo[grupo(t)] = porGrupo[grupo(t)] || []).push(t) })

  return (
    <div style={{ minHeight: '100vh', background: '#F6F3EE', color: '#1a1a1a' }}>
      <Head><title>Tareas{yo ? ` · ${yo.nombre}` : ''}</title><meta name='robots' content='noindex' /></Head>
      <header style={{ background: '#1a1a1a', paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className='max-w-xl mx-auto px-4 py-4'>
          <div style={{ color: '#C9A84C', fontWeight: 700, letterSpacing: 2, fontSize: 18 }}>✅ TAREAS</div>
          {yo && <div style={{ color: '#C9A84C', fontSize: 12 }}>{d.proyectos.map(p => `${p.emoji} ${p.nombre}`).join(' · ')}</div>}
        </div>
      </header>
      <main className='max-w-xl mx-auto p-4 pb-24 space-y-4'>
        {error ? <p className='rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>{error}</p>
          : !d ? <p className='text-gray-500'>Cargando…</p>
          : (
            <>
              <p className='text-lg'>Hola <b>{yo.nombre.split(' ')[0]}</b> 👋</p>
              <div className='flex gap-2'>
                {[['mias', '🙋 Mías'], ['todas', '📋 Todas']].map(([k, l]) => (
                  <button key={k} onClick={() => setFiltro(k)} className={`flex-1 py-2.5 rounded-lg text-sm font-semibold ${filtro === k ? 'text-white' : 'bg-white border border-gray-200 text-gray-600'}`} style={filtro === k ? { background: '#1a1a1a' } : {}}>
                    {l} ({(d.tareas || []).filter(t => t.estado === 'pendiente' && (k === 'todas' || t.responsable_id === yo.id)).length})
                  </button>
                ))}
              </div>

              {GRUPOS.map(([k, titulo]) => porGrupo[k]?.length ? (
                <section key={k}>
                  <h2 className='text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5'>{titulo}</h2>
                  <div className='space-y-1.5'>{porGrupo[k].map(t => <Fila key={t.id} t={t} proy={proy[t.proyecto]} resp={pers[t.responsable_id]} yo={yo} marcar={() => marcar(t)} />)}</div>
                </section>
              ) : null)}
              {!visibles.some(t => t.estado === 'pendiente') && <p className='rounded-xl bg-white border border-gray-200 text-center text-gray-500 py-8'>🎉 No tienes nada pendiente.</p>}
              {porGrupo.hechas?.length > 0 && (
                <section>
                  <h2 className='text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5'>✓ Hechas esta semana</h2>
                  <div className='space-y-1.5'>{porGrupo.hechas.map(t => <Fila key={t.id} t={t} proy={proy[t.proyecto]} resp={pers[t.responsable_id]} yo={yo} marcar={() => marcar(t)} />)}</div>
                </section>
              )}

              {nueva ? <Nueva d={d} token={token} cerrar={() => setNueva(false)} listo={() => { setNueva(false); cargar() }} />
                : <button onClick={() => setNueva(true)} className='w-full rounded-xl py-3 font-bold' style={{ background: '#1a1a1a', color: '#C9A84C' }}>+ Anotar tarea</button>}
            </>
          )}
      </main>
    </div>
  )
}
TareasCompartidas.sinLayout = true
export default TareasCompartidas

function Fila({ t, proy, resp, yo, marcar }) {
  const hecha = t.estado === 'hecha'
  const vencida = !hecha && t.fecha && t.fecha < hoyKey()
  const quien = !t.responsable_id ? 'Joseph' : t.responsable_id === yo.id ? 'Tú' : resp?.nombre || '—'
  return (
    <div className='flex items-start gap-3 rounded-xl bg-white border border-gray-200 px-3 py-3' style={{ borderLeft: `4px solid ${proy?.color || '#9ca3af'}` }}>
      <button onClick={marcar} aria-label={hecha ? 'Marcar pendiente' : 'Marcar hecha'}
        className={`w-7 h-7 shrink-0 rounded-full border-2 flex items-center justify-center ${hecha ? 'bg-green-600 border-green-600 text-white' : 'border-gray-300'}`}>{hecha ? '✓' : ''}</button>
      <div className='min-w-0 flex-1'>
        <div className={`text-[15px] leading-snug ${hecha ? 'line-through text-gray-400' : ''}`}>{t.prioridad === 'alta' && !hecha ? '⚡ ' : ''}{t.titulo}</div>
        <div className='flex flex-wrap gap-x-2 mt-1 text-xs text-gray-500'>
          {proy && <span>{proy.emoji} {proy.nombre}</span>}
          <span>👤 {quien}</span>
          {t.fecha && <span className={vencida ? 'text-red-600 font-semibold' : ''}>📅 {fechaCorta(t.fecha)}</span>}
        </div>
        {t.nota && <div className='text-xs text-gray-600 mt-1'>📝 {t.nota}</div>}
      </div>
    </div>
  )
}

function Nueva({ d, token, cerrar, listo }) {
  const [f, setF] = useState({ titulo: '', proyecto: d.proyectos[0]?.key || '', responsable: d.yo.id, fecha: '' })
  const [ocupado, setOcupado] = useState(false)
  const mic = useMicrofono({ onTexto: t => setF(x => ({ ...x, titulo: t })) })
  async function guardar(e) {
    e.preventDefault()
    if (!f.titulo.trim()) return
    setOcupado(true)
    const { error } = await supabase.rpc('tar_pub_crear', { p_token: token, p_proyecto: f.proyecto, p_titulo: f.titulo, p_fecha: f.fecha || null, p_responsable: f.responsable === 'joseph' ? null : f.responsable, p_nota: null })
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    listo()
  }
  const fechas = [['', 'Sin fecha'], [hoyKey(), 'Hoy'], [sumarDias(1), 'Mañana'], [sumarDias(7), 'En 1 semana']]
  return (
    <form onSubmit={guardar} className='rounded-xl bg-white border border-gray-300 p-3 space-y-3'>
      <div className='flex gap-2 items-start'>
        <textarea rows={2} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} placeholder={mic.oyendo ? 'Te escucho… 🎙️' : '¿Qué hay que hacer? Escribe o toca 🎤'} aria-label='Tarea' className='flex-1' />
        <button type='button' onClick={() => mic.tocar(f.titulo)} aria-label={mic.oyendo ? 'Parar de escuchar' : 'Dictar tarea'}
          className={`shrink-0 w-12 h-12 rounded-full text-xl flex items-center justify-center ${mic.oyendo ? 'bg-red-600 text-white animate-pulse' : 'bg-gray-900 text-white'}`}>{mic.oyendo ? '■' : '🎤'}</button>
      </div>
      {mic.aviso && <p className='text-xs text-amber-700'>{mic.aviso}</p>}
      <div className='grid grid-cols-2 gap-2'>
        {d.proyectos.length > 1 && (
          <select value={f.proyecto} onChange={e => setF({ ...f, proyecto: e.target.value })} aria-label='Proyecto'>
            {d.proyectos.map(p => <option key={p.key} value={p.key}>{p.emoji} {p.nombre}</option>)}
          </select>
        )}
        <select value={f.responsable} onChange={e => setF({ ...f, responsable: e.target.value })} aria-label='Responsable'>
          <option value={d.yo.id}>👤 Yo</option>
          <option value='joseph'>👤 Joseph</option>
          {d.personas.filter(p => p.id !== d.yo.id).map(p => <option key={p.id} value={p.id}>👤 {p.nombre}</option>)}
        </select>
      </div>
      <div className='flex flex-wrap gap-1.5 items-center'>
        {fechas.map(([k, l]) => (
          <button type='button' key={l} onClick={() => setF({ ...f, fecha: k })} className={`px-2.5 py-1 text-xs rounded-full border ${f.fecha === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300'}`}>{l}</button>
        ))}
        <input type='date' value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} aria-label='Fecha' style={{ width: 'auto', padding: '4px 6px', fontSize: 12 }} />
      </div>
      <div className='flex gap-2'>
        <button className='flex-1 rounded-xl py-2.5 font-bold text-white bg-green-700 disabled:opacity-50' disabled={ocupado || !f.titulo.trim()}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
        <button type='button' className='px-4 rounded-xl border border-gray-300 bg-white' onClick={cerrar}>Cancelar</button>
      </div>
    </form>
  )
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
