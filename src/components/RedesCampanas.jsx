// Archivo: src/components/RedesCampanas.jsx
// Redes · Campañas: piezas (post, historia, reel, Google, TikTok, WhatsApp, correo) que pertenecen a una campaña
// y salen en una fecha y hora exactas. Instagram lo programa Claude en Metricool; lo demás queda "listo" para publicar a mano.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { bogota, diaISO, horaTxt, hora12, subirHistoria } from '@/lib/redes'

const CANALES = [
  { k: 'post', ic: '🛋️', l: 'Post', media: true, ig: true },
  { k: 'historia', ic: '📸', l: 'Historia', media: true, ig: true },
  { k: 'reel', ic: '🎬', l: 'Reel', media: true, ig: true, video: true },
  { k: 'google', ic: '🔎', l: 'Google' },
  { k: 'tiktok', ic: '🎵', l: 'TikTok', media: true, opcional: true },
  { k: 'whatsapp', ic: '💬', l: 'WhatsApp' },
  { k: 'correo', ic: '✉️', l: 'Correo' },
]
const canal = k => CANALES.find(c => c.k === k) || CANALES[0]
const COLORES = ['#B54708', '#C2185B', '#1E7A4F', '#0B6E99', '#5B47F5', '#16132E']
const ESTADO = {
  pendiente: ['⏳', 'Claude lo prepara en la próxima revisión', 'bg-amber-50 text-amber-800'],
  programado: ['📅', 'Programado en Instagram', 'bg-blue-50 text-blue-800'],
  listo: ['📣', 'Listo: publícalo a mano en su fecha', 'bg-violet-50 text-violet-800'],
  publicado: ['✅', 'Publicado', 'bg-green-50 text-green-800'],
  error: ['⚠️', 'Hay un problema', 'bg-red-50 text-red-700'],
}
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const fechaCorta = iso => { const d = new Date(iso + 'T12:00:00Z'); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}` }
const hoyISO = () => diaISO(Date.now())
const sumar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const cuando = p => p.fecha_fija || p.programado_para
const vacia = { nombre: '', objetivo: '', nota: '', inicio: '', fin: '', color: COLORES[0] }

export default function RedesCampanas() {
  const [camps, setCamps] = useState(null)
  const [piezas, setPiezas] = useState([])
  const [sel, setSel] = useState(null)
  const [nueva, setNueva] = useState(false)
  const [msg, setMsg] = useState('')

  async function cargar() {
    const [{ data: c }, { data: p }] = await Promise.all([
      supabase.from('redes_campanas').select('*').order('inicio', { ascending: false }),
      supabase.from('redes_piezas').select('*').not('campana_id', 'is', null).neq('estado', 'descartado').order('fecha_fija', { ascending: true }),
    ])
    setCamps(c || []); setPiezas(p || [])
  }
  useEffect(() => { cargar() }, [])
  if (!camps) return <div className="p-6 text-gray-400">Cargando…</div>
  const actual = camps.find(c => c.id === sel)
  if (actual) return <Campana c={actual} piezas={piezas.filter(p => p.campana_id === actual.id)} volver={() => setSel(null)} recargar={cargar} />

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Una campaña junta varias piezas con una fecha y hora exactas: Instagram sale solo y Google, TikTok, WhatsApp y correo quedan listos para que los publiques el día que toca.</p>
      {!nueva ? <button onClick={() => setNueva(true)} className="w-full rounded-xl py-3 font-bold text-white bg-gray-900">➕ Nueva campaña</button>
        : <FormCampana cancelar={() => setNueva(false)} guardar={async f => { const { data: s } = await supabase.auth.getSession(); const r = await supabase.from('redes_campanas').insert({ ...f, inicio: f.inicio || null, fin: f.fin || null, creado_por: s.session?.user?.email }).select().single(); if (r.error) throw r.error; setNueva(false); await cargar(); setSel(r.data.id) }} />}
      {msg && <p className="text-sm">{msg}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {camps.map(c => { const ps = piezas.filter(p => p.campana_id === c.id), hechas = ps.filter(p => ['publicado', 'programado'].includes(p.estado)).length, porCanal = CANALES.map(k => [k, ps.filter(p => p.tipo === k.k).length]).filter(x => x[1])
          const vivo = c.inicio && c.fin && hoyISO() >= c.inicio && hoyISO() <= c.fin
          return (
            <button key={c.id} onClick={() => setSel(c.id)} className="text-left bg-white rounded-2xl p-4 shadow-sm space-y-2 border-t-8" style={{ borderTopColor: c.color || '#B54708' }}>
              <div className="flex justify-between gap-2 items-start"><b className="text-lg leading-tight">{c.nombre}</b>{c.ejemplo ? <span className="text-[11px] rounded-full px-2 py-0.5 bg-amber-100 text-amber-800 font-bold">EJEMPLO</span> : vivo ? <span className="text-[11px] rounded-full px-2 py-0.5 bg-green-100 text-green-800 font-bold">● En curso</span> : null}</div>
              <div className="text-sm text-gray-500">{c.inicio ? `${fechaCorta(c.inicio)} → ${fechaCorta(c.fin || c.inicio)}` : 'Sin fechas'}{c.objetivo ? ` · ${c.objetivo}` : ''}</div>
              <div className="flex flex-wrap gap-1.5">{porCanal.map(([k, n]) => <span key={k.k} className="text-xs rounded-full bg-gray-100 px-2 py-0.5">{k.ic} {n}</span>)}{!ps.length && <span className="text-xs text-gray-400">Sin piezas todavía</span>}</div>
              {ps.length > 0 && <div className="h-2 rounded-full bg-gray-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${hechas / ps.length * 100}%`, background: c.color || '#B54708' }} /></div>}
              {ps.length > 0 && <div className="text-xs text-gray-500">{hechas} de {ps.length} programadas o publicadas</div>}
            </button>)
        })}
      </div>
      {camps.some(c => c.ejemplo) && <button onClick={async () => { if (!confirm('¿Borrar la campaña de ejemplo y sus piezas?')) return; const ids = camps.filter(c => c.ejemplo).map(c => c.id); await supabase.from('redes_piezas').delete().eq('ejemplo', true).in('campana_id', ids); await supabase.from('redes_campanas').delete().eq('ejemplo', true); setMsg('✓ Ejemplo borrado.'); cargar() }} className="text-sm text-red-600 underline">🧪 Borrar la campaña de ejemplo</button>}
    </div>
  )
}

function FormCampana({ inicial, cancelar, guardar }) {
  const [f, setF] = useState(() => ({ ...vacia, inicio: hoyISO(), fin: sumar(hoyISO(), 14), ...(inicial || {}) }))
  const [g, setG] = useState(false), [err, setErr] = useState('')
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  return (
    <form onSubmit={async e => { e.preventDefault(); if (!f.nombre.trim()) return; setG(true); setErr(''); try { await guardar({ nombre: f.nombre.trim(), objetivo: f.objetivo, nota: f.nota, inicio: f.inicio, fin: f.fin, color: f.color }) } catch (er) { setErr(er.message); setG(false) } }} className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
      <b>{inicial ? '✏️ Editar campaña' : '🎯 Nueva campaña'}</b>
      <input value={f.nombre} onChange={e => set('nombre', e.target.value)} placeholder="Nombre: ej. Día de la Madre 2027" className="w-full" required />
      <input value={f.objetivo} onChange={e => set('objetivo', e.target.value)} placeholder="Objetivo: ej. Vender 20 sofás de dos puestos" className="w-full" />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-semibold">Empieza<input type="date" value={f.inicio} onChange={e => set('inicio', e.target.value)} className="w-full mt-1" /></label>
        <label className="text-sm font-semibold">Termina<input type="date" value={f.fin} onChange={e => set('fin', e.target.value)} className="w-full mt-1" /></label>
      </div>
      <textarea value={f.nota} onChange={e => set('nota', e.target.value)} rows={3} placeholder="Para Claude: el tono, la promoción, el producto, lo que NO se debe decir…" className="w-full" />
      <div className="flex gap-2 items-center"><span className="text-sm font-semibold">Color</span>{COLORES.map(c => <button type="button" key={c} onClick={() => set('color', c)} aria-label={`Color ${c}`} className="w-8 h-8 rounded-full border-4" style={{ background: c, borderColor: f.color === c ? '#FFD08A' : 'white' }} />)}</div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex gap-2"><button disabled={g} className="flex-1 rounded-xl py-3 font-bold text-white bg-gray-900">{g ? 'Guardando…' : 'Guardar'}</button><button type="button" onClick={cancelar} className="rounded-xl px-4 py-3 border">Cancelar</button></div>
    </form>
  )
}

function Campana({ c, piezas, volver, recargar }) {
  const [agregar, setAgregar] = useState(false)
  const [editar, setEditar] = useState(false)
  const [ver, setVer] = useState(null)
  const col = c.color || '#B54708'
  const dias = []
  if (c.inicio) { let d = c.inicio; const fin = c.fin || c.inicio; for (let i = 0; d <= fin && i < 120; i++) { dias.push(d); d = sumar(d, 1) } }
  piezas.forEach(p => { const d = cuando(p) && diaISO(cuando(p)); if (d && !dias.includes(d)) dias.push(d) })
  dias.sort()
  const deDia = d => piezas.filter(p => cuando(p) && diaISO(cuando(p)) === d).sort((a, b) => cuando(a).localeCompare(cuando(b)))
  const conPiezas = dias.filter(d => deDia(d).length)
  const sinPieza = dias.length - conPiezas.length

  if (editar) return <FormCampana inicial={c} cancelar={() => setEditar(false)} guardar={async f => { const r = await supabase.from('redes_campanas').update({ ...f, inicio: f.inicio || null, fin: f.fin || null }).eq('id', c.id); if (r.error) throw r.error; setEditar(false); recargar() }} />
  return (
    <div className="space-y-4">
      <button onClick={volver} className="text-sm font-semibold">‹ Campañas</button>
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-1 border-t-8" style={{ borderTopColor: col }}>
        <div className="flex justify-between gap-2 items-start"><h2 className="text-xl font-bold leading-tight">{c.nombre}</h2><button onClick={() => setEditar(true)} className="text-sm underline text-gray-500">Editar</button></div>
        <div className="text-sm text-gray-500">{c.inicio ? `${fechaCorta(c.inicio)} → ${fechaCorta(c.fin || c.inicio)}` : 'Sin fechas'}</div>
        {c.objetivo && <div className="text-sm">🎯 {c.objetivo}</div>}
        {c.nota && <div className="text-sm bg-amber-50 rounded-xl p-2 mt-1">📝 Para Claude: {c.nota}</div>}
        <div className="flex flex-wrap gap-1.5 pt-1">{CANALES.map(k => [k, piezas.filter(p => p.tipo === k.k).length]).filter(x => x[1]).map(([k, n]) => <span key={k.k} className="text-xs rounded-full bg-gray-100 px-2 py-0.5">{k.ic} {k.l} · {n}</span>)}</div>
      </div>
      {!agregar ? <button onClick={() => setAgregar(true)} className="w-full rounded-xl py-3 font-bold text-white" style={{ background: col }}>➕ Agregar pieza</button>
        : <FormPieza c={c} cerrar={() => setAgregar(false)} listo={() => { setAgregar(false); recargar() }} />}
      <section className="space-y-2">
        <div className="flex justify-between items-baseline"><h3 className="font-bold text-lg">🗓️ Calendario de la campaña</h3>{sinPieza > 0 && <span className="text-xs text-gray-500">{sinPieza} {sinPieza === 1 ? 'día' : 'días'} sin piezas</span>}</div>
        {!dias.length && <p className="text-sm text-gray-500">Agrega piezas o define las fechas de la campaña.</p>}
        {dias.map(d => { const ps = deDia(d); return (
          <div key={d} className={`rounded-2xl p-3 ${ps.length ? 'bg-white shadow-sm' : 'bg-gray-50'}`}>
            <div className="flex justify-between items-center"><b className={ps.length ? '' : 'text-gray-400 font-normal'}>{d === hoyISO() ? 'Hoy' : fechaCorta(d)}</b>{!ps.length && <span className="text-xs text-gray-400">Sin piezas</span>}</div>
            {ps.length > 0 && <div className="flex gap-2 overflow-x-auto pt-2 pb-1">{ps.map(p => <Ficha key={p.id} p={p} col={col} onClick={() => setVer(p)} />)}</div>}
          </div>) })}
      </section>
      {ver && <Detalle p={ver} col={col} cerrar={() => setVer(null)} recargar={() => { setVer(null); recargar() }} />}
    </div>
  )
}

function Ficha({ p, col, onClick }) {
  const k = canal(p.tipo), e = ESTADO[p.estado] || ESTADO.pendiente
  return (
    <button onClick={onClick} className="flex-none w-28 text-left">
      <div className="relative w-28 h-28 rounded-xl overflow-hidden bg-gray-100 flex items-center justify-center" style={{ border: `2px solid ${col}` }}>
        {p.media_url ? (p.es_video ? <video src={p.media_url} className="w-full h-full object-cover" muted /> : <img src={p.media_url} alt="" className="w-full h-full object-cover" />) : <span className="text-4xl">{k.ic}</span>}
        <span className="absolute top-1 left-1 text-xs bg-white/90 rounded-full px-1.5">{k.ic}</span>
        <span className="absolute bottom-1 right-1 text-xs bg-white/90 rounded-full px-1.5">{e[0]}</span>
        {p.ejemplo && <span className="absolute top-1 right-1 text-[9px] font-bold bg-amber-100 text-amber-800 rounded px-1">EJ</span>}
      </div>
      <div className="text-[11px] text-gray-600 mt-1 leading-tight"><b>{hora12(horaTxt(cuando(p)))}</b> · {k.l}<br /><span className="line-clamp-2">{p.titulo || ''}</span></div>
    </button>
  )
}

function FormPieza({ c, cerrar, listo, inicial }) {
  const hoy = hoyISO()
  const [f, setF] = useState(() => ({ tipo: 'post', fecha: c.inicio && c.inicio > hoy ? c.inicio : hoy, hora: '10:00', titulo: '', nota: '', propio: false, copy: '', archivo: null, url: '', video: false }))
  const [g, setG] = useState(false), [err, setErr] = useState('')
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const k = canal(f.tipo)
  async function guardar(e) {
    e.preventDefault(); setErr('')
    if (k.media && !k.opcional && !f.archivo) { setErr('Sube la foto o el video de esta pieza.'); return }
    const fecha = new Date(`${f.fecha}T${f.hora}:00-05:00`)
    if (fecha.getTime() < Date.now() + 30 * 60000) { setErr('Escoge una fecha y hora de al menos 30 minutos desde ahora.'); return }
    setG(true)
    try {
      const { data: s } = await supabase.auth.getSession()
      let media_url = null, media_path = null, media_historia = null
      if (f.archivo) {
        const ext = (f.archivo.name.split('.').pop() || (f.video ? 'mp4' : 'jpg')).toLowerCase()
        media_path = `campanas/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
        const up = await supabase.storage.from('redes').upload(media_path, f.archivo, { contentType: f.archivo.type, upsert: false })
        if (up.error) throw up.error
        media_url = supabase.storage.from('redes').getPublicUrl(media_path).data.publicUrl
        if (!f.video && f.tipo === 'historia') { try { media_historia = await subirHistoria(f.url) } catch (er) { } }
      }
      const tipo = f.video && f.tipo === 'post' ? 'reel' : f.tipo
      const propio = f.propio && f.copy.trim() && tipo !== 'historia'
      const r = await supabase.from('redes_piezas').insert({ campana_id: c.id, tipo, titulo: f.titulo || null, fecha_fija: fecha.toISOString(), media_url, media_path, media_historia, es_video: f.video, nota: f.nota || null, copy: propio ? f.copy.trim() : null, copy_propio: !!propio, creado_por: s.session?.user?.email })
      if (r.error) throw r.error
      listo()
    } catch (er) { setErr(er.message); setG(false) }
  }
  return (
    <form onSubmit={guardar} className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
      <b>➕ Nueva pieza</b>
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">{CANALES.map(x => <button type="button" key={x.k} onClick={() => set('tipo', x.k)} className={`rounded-xl py-2 text-xs font-semibold border ${f.tipo === x.k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white'}`}><span className="text-xl block">{x.ic}</span>{x.l}</button>)}</div>
      <p className="text-xs text-gray-500">{k.ig ? '📲 Sale sola en Instagram en la fecha y hora exactas.' : f.tipo === 'google' ? '🔎 Claude escribe los titulares y descripciones del anuncio. Tú lo publicas en Google Ads.' : '📣 Claude deja el texto listo y te recuerda publicarlo ese día.'}</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-semibold">Día<input type="date" value={f.fecha} min={hoy} onChange={e => set('fecha', e.target.value)} className="w-full mt-1" required /></label>
        <label className="text-sm font-semibold">Hora<input type="time" value={f.hora} onChange={e => set('hora', e.target.value)} className="w-full mt-1" required /></label>
      </div>
      <input value={f.titulo} onChange={e => set('titulo', e.target.value)} placeholder="Nombre de la pieza: ej. Lanzamiento de la promo" className="w-full" />
      {k.media && <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-3 cursor-pointer">
        {f.url ? (f.video ? <video src={f.url} className="w-16 h-16 rounded-lg object-cover bg-black" muted /> : <img src={f.url} alt="" className="w-16 h-16 rounded-lg object-cover" />) : <span className="text-3xl">📷</span>}
        <span className="text-sm font-semibold">{f.archivo ? 'Cambiar archivo' : `Subir ${k.video ? 'el video' : 'la foto o el video'}${k.opcional ? ' (opcional)' : ''}`}</span>
        <input type="file" accept={k.video ? 'video/*' : 'image/*,video/*'} hidden onChange={e => { const a = e.target.files?.[0]; if (a) setF(s => ({ ...s, archivo: a, url: URL.createObjectURL(a), video: a.type.startsWith('video') })) }} />
      </label>}
      {f.tipo !== 'historia' && <div className="flex gap-1">
        <button type="button" onClick={() => set('propio', false)} className={`flex-1 text-xs rounded-lg px-2 py-2 border ${!f.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>🤖 El texto lo escribe Claude</button>
        <button type="button" onClick={() => set('propio', true)} className={`flex-1 text-xs rounded-lg px-2 py-2 border ${f.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>✍️ Lo escribo yo</button>
      </div>}
      {f.propio && f.tipo !== 'historia'
        ? <textarea value={f.copy} onChange={e => set('copy', e.target.value)} rows={4} placeholder={f.tipo === 'google' ? 'Titulares: … | … | …\nDescripciones: … | …' : 'El texto tal como quieres que salga'} className="w-full text-sm" />
        : <input value={f.nota} onChange={e => set('nota', e.target.value)} placeholder="Nota para Claude (opcional): qué debe decir esta pieza" className="w-full text-sm" />}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex gap-2"><button disabled={g} className="flex-1 rounded-xl py-3 font-bold text-white bg-gray-900">{g ? 'Guardando…' : 'Agregar a la campaña'}</button><button type="button" onClick={cerrar} className="rounded-xl px-4 py-3 border">Cancelar</button></div>
    </form>
  )
}

function Detalle({ p, col, cerrar, recargar }) {
  const k = canal(p.tipo), e = ESTADO[p.estado] || ESTADO.pendiente
  const [fecha, setFecha] = useState(diaISO(cuando(p))), [hora, setHora] = useState(horaTxt(cuando(p)))
  const [copiado, setCopiado] = useState(false), [err, setErr] = useState('')
  const editable = ['pendiente', 'error'].includes(p.estado) && !p.ejemplo
  async function cambiarFecha() {
    const f = new Date(`${fecha}T${hora}:00-05:00`)
    if (f.getTime() < Date.now() + 30 * 60000) { setErr('Escoge una fecha de al menos 30 minutos desde ahora.'); return }
    await supabase.from('redes_piezas').update({ fecha_fija: f.toISOString(), estado: 'pendiente', error: null }).eq('id', p.id); recargar()
  }
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" onClick={cerrar}>
      <div className="bg-white rounded-2xl p-4 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto" onClick={ev => ev.stopPropagation()}>
        {p.media_url && (p.es_video ? <video src={p.media_url} controls className="w-full rounded-xl bg-black" /> : <img src={p.tipo === 'historia' && p.media_historia ? p.media_historia : p.media_url} alt="" className={`rounded-xl ${p.tipo === 'historia' ? 'mx-auto max-h-[50vh]' : 'w-full'}`} />)}
        <div className="flex justify-between items-center gap-2"><b>{k.ic} {k.l}{p.titulo ? ` · ${p.titulo}` : ''}</b>{p.ejemplo && <span className="text-[11px] rounded-full px-2 py-0.5 bg-amber-100 text-amber-800 font-bold">EJEMPLO</span>}</div>
        <div className={`text-sm rounded-xl px-3 py-2 ${e[2]}`}>{e[0]} {e[1]}{p.estado === 'error' && p.error ? `: ${p.error}` : ''}</div>
        <div className="text-sm text-gray-600">📅 {fechaCorta(diaISO(cuando(p)))} · {hora12(horaTxt(cuando(p)))}</div>
        {p.copy ? <p className="text-sm whitespace-pre-wrap bg-gray-50 rounded-xl p-3">{p.copy}</p> : p.tipo === 'historia' ? <p className="text-sm text-gray-500">Las historias salen sin texto.</p> : <p className="text-sm text-gray-500">Claude escribe el texto en la próxima revisión (7:30 a. m. o 3:00 p. m.).</p>}
        {p.nota && <p className="text-xs text-gray-500">Tu nota: {p.nota}</p>}
        {editable && <div className="rounded-xl border p-3 space-y-2"><b className="text-sm">Cambiar la fecha</b><div className="grid grid-cols-2 gap-2"><input type="date" value={fecha} onChange={ev => setFecha(ev.target.value)} /><input type="time" value={hora} onChange={ev => setHora(ev.target.value)} /></div>{err && <p className="text-xs text-red-600">{err}</p>}<button onClick={cambiarFecha} className="rounded-xl px-3 py-2 border font-semibold text-sm">Guardar fecha</button></div>}
        <div className="flex flex-wrap gap-2">
          {p.copy && <button onClick={async () => { try { await navigator.clipboard.writeText(p.copy); setCopiado(true) } catch (er) { } }} className="flex-1 rounded-xl py-2 border font-semibold">{copiado ? '✓ Copiado' : '📋 Copiar texto'}</button>}
          {p.estado === 'listo' && !p.ejemplo && <button onClick={async () => { await supabase.from('redes_piezas').update({ estado: 'publicado', confirmado_en: new Date().toISOString(), confirmacion: 'manual' }).eq('id', p.id); recargar() }} className="flex-1 rounded-xl py-2 text-white font-semibold" style={{ background: col }}>✓ Ya lo publiqué</button>}
          {p.planner_url && <a href={p.planner_url} target="_blank" rel="noreferrer" className="flex-1 text-center rounded-xl py-2 border font-semibold">Ver en Metricool</a>}
          {editable && <button onClick={async () => { await supabase.from('redes_piezas').update({ estado: 'descartado' }).eq('id', p.id); if (p.media_path) await supabase.storage.from('redes').remove([p.media_path]); recargar() }} className="flex-1 rounded-xl py-2 border text-red-600 font-semibold">Quitar</button>}
          <button onClick={cerrar} className="flex-1 rounded-xl py-2 bg-gray-900 text-white font-semibold">Cerrar</button>
        </div>
      </div>
    </div>
  )
}
