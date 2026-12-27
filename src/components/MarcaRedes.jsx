// Archivo: src/components/MarcaRedes.jsx
// Redes de Mr. Nuts, Günter y Campus 360 (mismo módulo que Redes de Mr. Chester): día a día + campañas.
// Se entra con usuario y PIN, así que todo pasa por funciones seguras rs_* y las subidas usan un permiso temporal (rs_token).
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { bogota, diaISO, horaTxt, hora12, versionHistoria } from '@/lib/redes'

const HORARIO = [{ h: '09:00', tipo: 'historia' }, { h: '10:00', tipo: 'post' }, { h: '12:30', tipo: 'historia' }, { h: '18:00', tipo: 'historia' }]
const DIAS_REEL = [3, 4, 5]
const TIPOS = [['auto', '✨', 'Tú decides'], ['historia', '📸', 'Historia'], ['post', '🖼️', 'Post'], ['reel', '🎬', 'Reel']]
const CANALES = [
  { k: 'post', ic: '🖼️', l: 'Post', media: true, ig: true }, { k: 'historia', ic: '📸', l: 'Historia', media: true, ig: true }, { k: 'reel', ic: '🎬', l: 'Reel', media: true, ig: true, video: true },
  { k: 'google', ic: '🔎', l: 'Google' }, { k: 'tiktok', ic: '🎵', l: 'TikTok', media: true, opcional: true }, { k: 'whatsapp', ic: '💬', l: 'WhatsApp' }, { k: 'correo', ic: '✉️', l: 'Correo' },
]
const canal = k => CANALES.find(c => c.k === k) || { k, ic: '✨', l: 'Tú decides' }
const ESTADO = {
  pendiente: ['⏳', 'Claude lo prepara en la próxima revisión', 'bg-amber-50 text-amber-800'], programado: ['📅', 'Programado en Instagram', 'bg-blue-50 text-blue-800'],
  listo: ['📣', 'Listo: publícalo a mano en su fecha', 'bg-violet-50 text-violet-800'], publicado: ['✅', 'Publicado', 'bg-green-50 text-green-800'], error: ['⚠️', 'Hay un problema', 'bg-red-50 text-red-700'],
}
const COLORES = ['#B54708', '#C2185B', '#1E7A4F', '#0B6E99', '#5B47F5', '#16132E']
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fechaCorta = iso => { const d = new Date(iso + 'T12:00:00Z'); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}` }
const hoyISO = () => diaISO(Date.now())
const sumar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const cuando = p => p.fecha_fija || p.programado_para
function cuposDelDia(iso) { const dow = new Date(iso + 'T12:00:00Z').getUTCDay(), c = [...HORARIO]; if (DIAS_REEL.includes(dow)) c.push({ h: '18:00', tipo: 'reel' }); return c.sort((a, b) => a.h.localeCompare(b.h)) }

export default function MarcaRedes({ marca, cred, color = '#B54708', esAdmin }) {
  const [d, setD] = useState(null)
  const [tab, setTab] = useState('semana')
  const [msg, setMsg] = useState('')
  const llamar = async (fn, args = {}) => { const { data, error } = await supabase.rpc(fn, { p_marca: marca, p_usuario: cred.u, p_pin: cred.k, ...args }); if (error) throw new Error(String(error.message).replace(/^.*?:\s*/, '')); return data }
  async function cargar() { try { setD(await llamar('rs_datos')) } catch (e) { setMsg(e.message) } }
  async function subir(archivo, carpeta, ext, tipo) {
    const token = await llamar('rs_token'), ruta = `${marca}/${token}/${carpeta}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const up = await supabase.storage.from('marcas-redes').upload(ruta, archivo, { contentType: tipo, upsert: false })
    if (up.error) throw up.error
    return { ruta, url: supabase.storage.from('marcas-redes').getPublicUrl(ruta).data.publicUrl }
  }
  useEffect(() => { cargar() }, [marca])
  // Historias de foto sin versión vertical: se la hacemos aquí
  const [preparando, setPreparando] = useState(0)
  useEffect(() => {
    if (!d) return
    const faltan = d.piezas.filter(p => !p.ejemplo && p.media_url && !p.es_video && !p.media_historia && ['historia', 'post', 'auto'].includes(p.tipo) && ['pendiente', 'programado'].includes(p.estado))
    if (!faltan.length) return
    let vivo = true
    ;(async () => { setPreparando(faltan.length)
      for (const p of faltan) { if (!vivo) break; try { const b = await versionHistoria(p.media_url); const s = await subir(b, 'historias/', 'jpg', 'image/jpeg'); await llamar('rs_editar', { p_id: p.id, p_accion: 'vertical', p_valor: s.url }) } catch (e) { } setPreparando(n => n - 1) }
      if (vivo) cargar() })()
    return () => { vivo = false }
  }, [d?.piezas?.length])

  if (!d) return <p className='text-gray-400'>{msg || 'Cargando…'}</p>
  const props = { d, llamar, subir, cargar, color, setMsg }
  return (
    <div className='space-y-4'>
      <p className='text-sm text-gray-500'>📱 Instagram {d.marca.instagram ? <b className='text-gray-900'>@{d.marca.instagram}</b> : `de ${d.marca.nombre}`} · Sube fotos o videos: Claude escribe el copy y los programa a la mejor hora.</p>
      {!d.marca.conectado && <Conexion d={d} llamar={llamar} cargar={cargar} />}
      {d.piezas.some(p => p.ejemplo) && <div className='rounded-xl p-3 text-sm bg-gray-50 flex flex-wrap gap-2 items-center justify-between'>🧪 Lo marcado “EJEMPLO” es de muestra y nunca se publica.{esAdmin && <button onClick={async () => { await llamar('rs_borrar_ejemplos'); cargar() }} className='rounded-lg px-3 py-1.5 font-bold text-white bg-red-600'>Borrar ejemplos</button>}</div>}
      <div className='flex gap-2'>{[['semana', '🗓️ Día a día'], ['campanas', '🎯 Campañas']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className='flex-1 rounded-xl py-2.5 font-bold border' style={tab === k ? { background: color, color: '#fff', borderColor: color } : { background: '#fff' }}>{l}</button>)}</div>
      {msg && <p className='text-sm'>{msg}</p>}
      {preparando > 0 && <p className='text-sm bg-amber-50 rounded-xl p-3'>🪄 Preparando {preparando} {preparando === 1 ? 'foto' : 'fotos'} en formato vertical para historias… deja esta página abierta un momento.</p>}
      {tab === 'semana' ? <Semana {...props} /> : <Campanas {...props} />}
    </div>
  )
}

function Conexion({ d, llamar, cargar }) {
  const [ig, setIg] = useState(d.marca.instagram || '')
  const [ok, setOk] = useState(false)
  return <div className='rounded-xl p-3 text-sm bg-amber-50 text-amber-900 space-y-2'>
    <p>⏳ Falta conectar el Instagram de {d.marca.nombre} a Metricool. Puedes ir subiendo contenido: queda en espera y se programa apenas se conecte.</p>
    <div className='flex gap-2 flex-wrap'><input value={ig} onChange={e => setIg(e.target.value)} placeholder='Usuario de Instagram (sin @)' className='flex-1 min-w-[180px]' autoCapitalize='none' /><button onClick={async () => { await llamar('rs_instagram', { p_ig: ig }); setOk(true); cargar() }} className='rounded-lg px-3 py-2 font-bold bg-white border'>Guardar</button></div>
    {ok && <p className='text-green-700'>✓ Guardado.</p>}
  </div>
}

function Semana({ d, llamar, subir, cargar, color, setMsg }) {
  const [nuevas, setNuevas] = useState([]), [subiendo, setSubiendo] = useState(false), [ver, setVer] = useState(null)
  const piezas = d.piezas.filter(p => !p.campana_id || ['programado', 'publicado'].includes(p.estado))
  function elegir(e) { const fs = Array.from(e.target.files || []); setNuevas(n => [...n, ...fs.map(f => ({ f, url: URL.createObjectURL(f), video: f.type.startsWith('video'), tipo: f.type.startsWith('video') ? 'reel' : 'auto', nota: '', propio: false, copy: '' }))]); e.target.value = '' }
  const cambiar = (i, k, v) => setNuevas(n => n.map((x, j) => j === i ? { ...x, [k]: v } : x))
  async function enviar() {
    setSubiendo(true); setMsg(''); let ok = 0
    for (const x of nuevas) {
      try {
        const ext = (x.f.name.split('.').pop() || (x.video ? 'mp4' : 'jpg')).toLowerCase(), s = await subir(x.f, '', ext, x.f.type)
        let media_historia = ''; if (!x.video) { try { media_historia = (await subir(await versionHistoria(x.url), 'historias/', 'jpg', 'image/jpeg')).url } catch (e) { } }
        const tipo = x.video && x.tipo === 'post' ? 'reel' : x.tipo
        await llamar('rs_crear', { p_x: { tipo, media_url: s.url, media_path: s.ruta, media_historia, es_video: x.video, nota: x.nota, copy: x.copy, copy_propio: x.propio } }); ok++
      } catch (e) { setMsg('No se pudo subir ' + x.f.name + ': ' + e.message) }
    }
    setSubiendo(false); setNuevas([])
    if (ok) setMsg(`✅ ${ok} ${ok === 1 ? 'pieza enviada' : 'piezas enviadas'}. Claude les escribe el copy y las programa en la próxima revisión (7:40 a. m. y 2:40 p. m.).`)
    cargar()
  }
  const pendientes = piezas.filter(p => p.estado === 'pendiente' && !p.campana_id)
  const programadas = piezas.filter(p => ['programado', 'publicado'].includes(p.estado) && p.programado_para && ['historia', 'post', 'reel'].includes(p.tipo_final || p.tipo))
  const errores = piezas.filter(p => p.estado === 'error' && !p.campana_id)
  const hoy = hoyISO(), dias = Array.from({ length: 7 }, (_, k) => diaISO(Date.now() + k * 86400000))
  const enCupo = (iso, c) => programadas.find(p => diaISO(p.programado_para) === iso && (p.tipo_final || p.tipo) === c.tipo && Math.abs(new Date(`${iso}T${c.h}:00-05:00`) - new Date(p.programado_para)) < 50 * 60000)
  const extras = iso => programadas.filter(p => diaISO(p.programado_para) === iso && !cuposDelDia(iso).some(c => enCupo(iso, c)?.id === p.id))
  const hoyC = cuposDelDia(hoy), hoyLlenos = hoyC.filter(c => enCupo(hoy, c)).length
  const reels = programadas.filter(p => (p.tipo_final || p.tipo) === 'reel' && dias.includes(diaISO(p.programado_para))).length
  return (
    <div className='space-y-4'>
      <div className='grid grid-cols-3 gap-3'>
        <Meta t='Hoy' v={`${hoyLlenos}/${hoyC.length}`} ok={hoyLlenos >= hoyC.length} s='contenidos listos' />
        <Meta t='Por programar' v={pendientes.length} neutro s={pendientes.length === 1 ? 'pieza esperando' : 'piezas esperando'} />
        <Meta t='Reels 7 días' v={`${reels}/3`} ok={reels >= 3} s='meta de la semana' />
      </div>
      <section className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
        <label className='flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed py-8 cursor-pointer text-center' style={{ borderColor: color, background: '#FFFBF5' }}>
          <span className='text-4xl'>📷</span><b className='text-lg'>Subir fotos o videos</b><span className='text-sm text-gray-500'>Puedes escoger varios a la vez</span>
          <input type='file' accept='image/*,video/*' multiple hidden onChange={elegir} />
        </label>
        {nuevas.length > 0 && <>
          <div className='grid gap-3 sm:grid-cols-2'>{nuevas.map((x, i) => (
            <div key={i} className='flex gap-3 border rounded-xl p-2'>
              {x.video ? <video src={x.url} className='w-24 h-24 rounded-lg object-cover bg-black' muted /> : <img src={x.url} alt='' className='w-24 h-24 rounded-lg object-cover' />}
              <div className='flex-1 space-y-2 min-w-0'>
                <div className='flex flex-wrap gap-1'>{TIPOS.filter(([k]) => !(x.video && k === 'post') && !(!x.video && k === 'reel')).map(([k, ic, l]) => <button key={k} onClick={() => cambiar(i, 'tipo', k)} className={`text-xs rounded-full px-2.5 py-1 border ${x.tipo === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white'}`}>{ic} {l}</button>)}</div>
                {x.tipo !== 'historia' && <div className='flex gap-1'>
                  <button onClick={() => cambiar(i, 'propio', false)} className={`flex-1 text-xs rounded-lg px-2 py-1.5 border ${!x.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>🤖 Copy: Claude</button>
                  <button onClick={() => cambiar(i, 'propio', true)} className={`flex-1 text-xs rounded-lg px-2 py-1.5 border ${x.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>✍️ Escribo yo</button></div>}
                {x.propio && x.tipo !== 'historia' ? <textarea value={x.copy} onChange={e => cambiar(i, 'copy', e.target.value)} rows={4} placeholder='Escribe el copy tal como quieres que salga (máx. 5 hashtags)' className='w-full text-sm' />
                  : <input value={x.nota} onChange={e => cambiar(i, 'nota', e.target.value)} placeholder='Nota para Claude (opcional)' className='w-full text-sm' />}
                <button onClick={() => setNuevas(n => n.filter((_, j) => j !== i))} className='text-xs text-red-500'>Quitar</button>
              </div></div>))}</div>
          <button disabled={subiendo} onClick={enviar} className='w-full rounded-xl py-3 font-bold text-white disabled:opacity-50' style={{ background: color }}>{subiendo ? 'Subiendo…' : `Enviar ${nuevas.length} a programar →`}</button>
        </>}
      </section>
      {pendientes.length > 0 && <section className='bg-white rounded-2xl p-4 shadow-sm'><h2 className='font-bold mb-2'>⏳ Esperando copy y hora</h2><div className='flex gap-2 overflow-x-auto pb-1'>{pendientes.map(p => <Mini key={p.id} p={p} onClick={() => setVer(p)} />)}</div></section>}
      {errores.length > 0 && <section className='bg-red-50 rounded-2xl p-4 space-y-1'><h2 className='font-bold text-red-700'>⚠️ No se pudieron programar</h2>{errores.map(p => <div key={p.id} className='flex justify-between gap-2 text-sm text-red-700'><span>{canal(p.tipo_final || p.tipo).l} · {p.error}</span><button className='underline' onClick={async () => { await llamar('rs_editar', { p_id: p.id, p_accion: 'reintentar' }); cargar() }}>Reintentar</button></div>)}</section>}
      <section className='space-y-3'><h2 className='font-bold text-lg'>🗓️ Próximos 7 días</h2>
        {dias.map(iso => { const cupos = cuposDelDia(iso), dd = new Date(iso + 'T12:00:00Z'); return (
          <div key={iso} className='bg-white rounded-2xl p-3 shadow-sm'>
            <div className='font-semibold mb-2'>{iso === hoy ? 'Hoy' : DIAS[dd.getUTCDay()]} <span className='text-gray-400 font-normal'>{dd.getUTCDate()}/{dd.getUTCMonth() + 1}</span></div>
            <div className='flex gap-2 overflow-x-auto pb-1'>
              {cupos.map(c => { const p = enCupo(iso, c); return p ? <Mini key={c.h + c.tipo} p={p} onClick={() => setVer(p)} /> : (
                <div key={c.h + c.tipo} className='flex-none w-24 h-32 rounded-xl border-2 border-dashed border-red-200 bg-red-50 flex flex-col items-center justify-center text-center'><span className='text-2xl opacity-60'>{canal(c.tipo).ic}</span><b className='text-xs text-red-600'>Falta</b><span className='text-[11px] text-gray-500'>{canal(c.tipo).l}<br />{hora12(c.h)}</span></div>) })}
              {extras(iso).map(p => <Mini key={p.id} p={p} onClick={() => setVer(p)} />)}
            </div></div>) })}
      </section>
      {ver && <Detalle p={ver} color={color} llamar={llamar} cerrar={() => setVer(null)} recargar={() => { setVer(null); cargar() }} />}
    </div>
  )
}

function Campanas({ d, llamar, subir, cargar, color }) {
  const [sel, setSel] = useState(null), [nueva, setNueva] = useState(false), [editar, setEditar] = useState(false), [agregar, setAgregar] = useState(false), [ver, setVer] = useState(null)
  const c = d.campanas.find(x => x.id === sel), piezasDe = id => d.piezas.filter(p => p.campana_id === id)
  if (c && editar) return <FormCampana inicial={c} cancelar={() => setEditar(false)} guardar={async f => { await llamar('rs_campana', { p_x: { ...f, id: c.id } }); setEditar(false); cargar() }} />
  if (c) {
    const ps = piezasDe(c.id), col = c.color || color, dias = []
    if (c.inicio) { let x = c.inicio; for (let i = 0; x <= (c.fin || c.inicio) && i < 120; i++) { dias.push(x); x = sumar(x, 1) } }
    ps.forEach(p => { const x = cuando(p) && diaISO(cuando(p)); if (x && !dias.includes(x)) dias.push(x) }); dias.sort()
    const deDia = x => ps.filter(p => cuando(p) && diaISO(cuando(p)) === x).sort((a, b) => cuando(a).localeCompare(cuando(b)))
    return (
      <div className='space-y-4'>
        <button onClick={() => { setSel(null); setAgregar(false) }} className='text-sm font-semibold'>‹ Campañas</button>
        <div className='bg-white rounded-2xl p-4 shadow-sm space-y-1 border-t-8' style={{ borderTopColor: col }}>
          <div className='flex justify-between gap-2 items-start'><h2 className='text-xl font-bold leading-tight'>{c.nombre}</h2>{!c.ejemplo && <button onClick={() => setEditar(true)} className='text-sm underline text-gray-500'>Editar</button>}</div>
          <div className='text-sm text-gray-500'>{c.inicio ? `${fechaCorta(c.inicio)} → ${fechaCorta(c.fin || c.inicio)}` : 'Sin fechas'}</div>
          {c.objetivo && <div className='text-sm'>🎯 {c.objetivo}</div>}{c.nota && <div className='text-sm bg-amber-50 rounded-xl p-2 mt-1'>📝 Para Claude: {c.nota}</div>}
        </div>
        {!c.ejemplo && (!agregar ? <button onClick={() => setAgregar(true)} className='w-full rounded-xl py-3 font-bold text-white' style={{ background: col }}>➕ Agregar pieza</button>
          : <FormPieza c={c} llamar={llamar} subir={subir} cerrar={() => setAgregar(false)} listo={() => { setAgregar(false); cargar() }} />)}
        <section className='space-y-2'><h3 className='font-bold text-lg'>🗓️ Calendario de la campaña</h3>
          {!dias.length && <p className='text-sm text-gray-500'>Agrega piezas o define las fechas de la campaña.</p>}
          {dias.map(x => { const l = deDia(x); return (
            <div key={x} className={`rounded-2xl p-3 ${l.length ? 'bg-white shadow-sm' : 'bg-gray-50'}`}>
              <div className='flex justify-between items-center'><b className={l.length ? '' : 'text-gray-400 font-normal'}>{x === hoyISO() ? 'Hoy' : fechaCorta(x)}</b>{!l.length && <span className='text-xs text-gray-400'>Sin piezas</span>}</div>
              {l.length > 0 && <div className='flex gap-2 overflow-x-auto pt-2 pb-1'>{l.map(p => <Ficha key={p.id} p={p} col={col} onClick={() => setVer(p)} />)}</div>}
            </div>) })}
        </section>
        {ver && <Detalle p={ver} color={col} llamar={llamar} cerrar={() => setVer(null)} recargar={() => { setVer(null); cargar() }} />}
      </div>)
  }
  return (
    <div className='space-y-4'>
      <p className='text-sm text-gray-500'>Una campaña junta varias piezas con fecha y hora exactas: Instagram sale solo, y Google, TikTok, WhatsApp y correo quedan listos para publicar a mano el día que toca.</p>
      {!nueva ? <button onClick={() => setNueva(true)} className='w-full rounded-xl py-3 font-bold text-white' style={{ background: color }}>➕ Nueva campaña</button>
        : <FormCampana cancelar={() => setNueva(false)} guardar={async f => { const id = await llamar('rs_campana', { p_x: f }); setNueva(false); await cargar(); setSel(id) }} />}
      <div className='grid gap-3 sm:grid-cols-2'>{d.campanas.map(x => { const ps = piezasDe(x.id), h = ps.filter(p => ['publicado', 'programado'].includes(p.estado)).length; return (
        <button key={x.id} onClick={() => setSel(x.id)} className='text-left bg-white rounded-2xl p-4 shadow-sm space-y-2 border-t-8' style={{ borderTopColor: x.color || color }}>
          <div className='flex justify-between gap-2 items-start'><b className='text-lg leading-tight'>{x.nombre}</b>{x.ejemplo && <span className='text-[11px] rounded-full px-2 py-0.5 bg-amber-100 text-amber-800 font-bold'>EJEMPLO</span>}</div>
          <div className='text-sm text-gray-500'>{x.inicio ? `${fechaCorta(x.inicio)} → ${fechaCorta(x.fin || x.inicio)}` : 'Sin fechas'}</div>
          <div className='flex flex-wrap gap-1.5'>{CANALES.map(k => [k, ps.filter(p => p.tipo === k.k).length]).filter(z => z[1]).map(([k, n]) => <span key={k.k} className='text-xs rounded-full bg-gray-100 px-2 py-0.5'>{k.ic} {n}</span>)}{!ps.length && <span className='text-xs text-gray-400'>Sin piezas todavía</span>}</div>
          {ps.length > 0 && <div className='text-xs text-gray-500'>{h} de {ps.length} programadas o publicadas</div>}
        </button>) })}</div>
    </div>)
}

function FormCampana({ inicial, cancelar, guardar }) {
  const [f, setF] = useState(() => ({ nombre: '', objetivo: '', nota: '', inicio: hoyISO(), fin: sumar(hoyISO(), 14), color: COLORES[0], ...(inicial || {}) }))
  const [g, setG] = useState(false), [err, setErr] = useState(''), set = (k, v) => setF(s => ({ ...s, [k]: v }))
  return (
    <form onSubmit={async e => { e.preventDefault(); setG(true); setErr(''); try { await guardar({ nombre: f.nombre, objetivo: f.objetivo, nota: f.nota, inicio: f.inicio, fin: f.fin, color: f.color }) } catch (er) { setErr(er.message); setG(false) } }} className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
      <b>{inicial ? '✏️ Editar campaña' : '🎯 Nueva campaña'}</b>
      <input value={f.nombre} onChange={e => set('nombre', e.target.value)} placeholder='Nombre de la campaña' className='w-full' required />
      <input value={f.objetivo || ''} onChange={e => set('objetivo', e.target.value)} placeholder='Objetivo' className='w-full' />
      <div className='grid grid-cols-2 gap-2'><label className='text-sm font-semibold'>Empieza<input type='date' value={f.inicio || ''} onChange={e => set('inicio', e.target.value)} className='w-full mt-1' /></label><label className='text-sm font-semibold'>Termina<input type='date' value={f.fin || ''} onChange={e => set('fin', e.target.value)} className='w-full mt-1' /></label></div>
      <textarea value={f.nota || ''} onChange={e => set('nota', e.target.value)} rows={3} placeholder='Para Claude: el tono, la promoción, lo que NO se debe decir…' className='w-full' />
      <div className='flex gap-2 items-center'><span className='text-sm font-semibold'>Color</span>{COLORES.map(c => <button type='button' key={c} onClick={() => set('color', c)} aria-label={`Color ${c}`} className='w-8 h-8 rounded-full border-4' style={{ background: c, borderColor: f.color === c ? '#FFD08A' : 'white' }} />)}</div>
      {err && <p className='text-sm text-red-600'>{err}</p>}
      <div className='flex gap-2'><button disabled={g} className='flex-1 rounded-xl py-3 font-bold text-white bg-gray-900'>{g ? 'Guardando…' : 'Guardar'}</button><button type='button' onClick={cancelar} className='rounded-xl px-4 py-3 border'>Cancelar</button></div>
    </form>)
}

function FormPieza({ c, llamar, subir, cerrar, listo }) {
  const hoy = hoyISO()
  const [f, setF] = useState(() => ({ tipo: 'post', fecha: c.inicio && c.inicio > hoy ? c.inicio : hoy, hora: '10:00', titulo: '', nota: '', propio: false, copy: '', archivo: null, url: '', video: false }))
  const [g, setG] = useState(false), [err, setErr] = useState(''), set = (k, v) => setF(s => ({ ...s, [k]: v })), k = canal(f.tipo)
  async function guardar(e) {
    e.preventDefault(); setErr('')
    if (k.media && !k.opcional && !f.archivo) { setErr('Sube la foto o el video de esta pieza.'); return }
    setG(true)
    try {
      let media_url = '', media_path = '', media_historia = ''
      if (f.archivo) { const ext = (f.archivo.name.split('.').pop() || 'jpg').toLowerCase(), s = await subir(f.archivo, 'campanas/', ext, f.archivo.type); media_url = s.url; media_path = s.ruta
        if (!f.video && f.tipo === 'historia') { try { media_historia = (await subir(await versionHistoria(f.url), 'historias/', 'jpg', 'image/jpeg')).url } catch (er) { } } }
      const tipo = f.video && f.tipo === 'post' ? 'reel' : f.tipo
      await llamar('rs_crear', { p_x: { campana_id: c.id, tipo, titulo: f.titulo, fecha_fija: new Date(`${f.fecha}T${f.hora}:00-05:00`).toISOString(), media_url, media_path, media_historia, es_video: f.video, nota: f.nota, copy: f.copy, copy_propio: f.propio } })
      listo()
    } catch (er) { setErr(er.message); setG(false) }
  }
  return (
    <form onSubmit={guardar} className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
      <b>➕ Nueva pieza</b>
      <div className='grid grid-cols-4 sm:grid-cols-7 gap-1.5'>{CANALES.map(x => <button type='button' key={x.k} onClick={() => set('tipo', x.k)} className={`rounded-xl py-2 text-xs font-semibold border ${f.tipo === x.k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white'}`}><span className='text-xl block'>{x.ic}</span>{x.l}</button>)}</div>
      <p className='text-xs text-gray-500'>{k.ig ? '📲 Sale sola en Instagram en la fecha y hora exactas.' : f.tipo === 'google' ? '🔎 Claude escribe los titulares y descripciones del anuncio. Tú lo publicas en Google Ads.' : '📣 Claude deja el texto listo y te recuerda publicarlo ese día.'}</p>
      <div className='grid grid-cols-2 gap-2'><label className='text-sm font-semibold'>Día<input type='date' value={f.fecha} min={hoy} onChange={e => set('fecha', e.target.value)} className='w-full mt-1' required /></label><label className='text-sm font-semibold'>Hora<input type='time' value={f.hora} onChange={e => set('hora', e.target.value)} className='w-full mt-1' required /></label></div>
      <input value={f.titulo} onChange={e => set('titulo', e.target.value)} placeholder='Nombre de la pieza' className='w-full' />
      {k.media && <label className='flex items-center gap-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-3 cursor-pointer'>
        {f.url ? (f.video ? <video src={f.url} className='w-16 h-16 rounded-lg object-cover bg-black' muted /> : <img src={f.url} alt='' className='w-16 h-16 rounded-lg object-cover' />) : <span className='text-3xl'>📷</span>}
        <span className='text-sm font-semibold'>{f.archivo ? 'Cambiar archivo' : `Subir ${k.video ? 'el video' : 'la foto o el video'}${k.opcional ? ' (opcional)' : ''}`}</span>
        <input type='file' accept={k.video ? 'video/*' : 'image/*,video/*'} hidden onChange={e => { const a = e.target.files?.[0]; if (a) setF(s => ({ ...s, archivo: a, url: URL.createObjectURL(a), video: a.type.startsWith('video') })) }} /></label>}
      {f.tipo !== 'historia' && <div className='flex gap-1'>
        <button type='button' onClick={() => set('propio', false)} className={`flex-1 text-xs rounded-lg px-2 py-2 border ${!f.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>🤖 El texto lo escribe Claude</button>
        <button type='button' onClick={() => set('propio', true)} className={`flex-1 text-xs rounded-lg px-2 py-2 border ${f.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>✍️ Lo escribo yo</button></div>}
      {f.propio && f.tipo !== 'historia' ? <textarea value={f.copy} onChange={e => set('copy', e.target.value)} rows={4} placeholder='El texto tal como quieres que salga' className='w-full text-sm' />
        : <input value={f.nota} onChange={e => set('nota', e.target.value)} placeholder='Nota para Claude (opcional)' className='w-full text-sm' />}
      {err && <p className='text-sm text-red-600'>{err}</p>}
      <div className='flex gap-2'><button disabled={g} className='flex-1 rounded-xl py-3 font-bold text-white bg-gray-900'>{g ? 'Guardando…' : 'Agregar a la campaña'}</button><button type='button' onClick={cerrar} className='rounded-xl px-4 py-3 border'>Cancelar</button></div>
    </form>)
}

function Detalle({ p, color, llamar, cerrar, recargar }) {
  const k = canal(p.tipo_final || p.tipo), e = ESTADO[p.estado] || ESTADO.pendiente, w = cuando(p)
  const [fecha, setFecha] = useState(w ? diaISO(w) : hoyISO()), [hora, setHora] = useState(w ? horaTxt(w) : '10:00'), [copiado, setCopiado] = useState(false), [err, setErr] = useState('')
  const editable = ['pendiente', 'error'].includes(p.estado) && !p.ejemplo
  const accion = async (a, v) => { try { await llamar('rs_editar', { p_id: p.id, p_accion: a, p_valor: v || null }); recargar() } catch (er) { setErr(er.message) } }
  return (
    <div className='fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3' onClick={cerrar}>
      <div className='bg-white rounded-2xl p-4 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto' onClick={ev => ev.stopPropagation()}>
        {p.media_url && (p.es_video ? <video src={p.media_url} controls className='w-full rounded-xl bg-black' /> : <img src={(p.tipo_final || p.tipo) === 'historia' && p.media_historia ? p.media_historia : p.media_url} alt='' className='w-full rounded-xl' />)}
        <div className='flex justify-between items-center gap-2'><b>{k.ic} {k.l}{p.titulo ? ` · ${p.titulo}` : ''}</b>{p.ejemplo && <span className='text-[11px] rounded-full px-2 py-0.5 bg-amber-100 text-amber-800 font-bold'>EJEMPLO</span>}</div>
        <div className={`text-sm rounded-xl px-3 py-2 ${e[2]}`}>{e[0]} {e[1]}{p.estado === 'error' && p.error ? `: ${p.error}` : ''}</div>
        {w && <div className='text-sm text-gray-600'>📅 {fechaCorta(diaISO(w))} · {hora12(horaTxt(w))}</div>}
        {p.copy ? <p className='text-sm whitespace-pre-wrap bg-gray-50 rounded-xl p-3'>{p.copy}</p> : (p.tipo_final || p.tipo) === 'historia' ? <p className='text-sm text-gray-500'>Las historias salen sin texto.</p> : <p className='text-sm text-gray-500'>Claude escribe el texto en la próxima revisión.</p>}
        {p.nota && <p className='text-xs text-gray-500'>Tu nota: {p.nota}</p>}
        {editable && p.fecha_fija && <div className='rounded-xl border p-3 space-y-2'><b className='text-sm'>Cambiar la fecha</b><div className='grid grid-cols-2 gap-2'><input type='date' value={fecha} onChange={ev => setFecha(ev.target.value)} /><input type='time' value={hora} onChange={ev => setHora(ev.target.value)} /></div><button onClick={() => accion('fecha', new Date(`${fecha}T${hora}:00-05:00`).toISOString())} className='rounded-xl px-3 py-2 border font-semibold text-sm'>Guardar fecha</button></div>}
        {err && <p className='text-sm text-red-600'>{err}</p>}
        <div className='flex flex-wrap gap-2'>
          {p.copy && <button onClick={async () => { try { await navigator.clipboard.writeText(p.copy); setCopiado(true) } catch (er) { } }} className='flex-1 rounded-xl py-2 border font-semibold'>{copiado ? '✓ Copiado' : '📋 Copiar texto'}</button>}
          {p.estado === 'listo' && !p.ejemplo && <button onClick={() => accion('publicado')} className='flex-1 rounded-xl py-2 text-white font-semibold' style={{ background: color }}>✓ Ya lo publiqué</button>}
          {p.planner_url && <a href={p.planner_url} target='_blank' rel='noreferrer' className='flex-1 text-center rounded-xl py-2 border font-semibold'>Ver en Metricool</a>}
          {editable && <button onClick={() => accion('quitar')} className='flex-1 rounded-xl py-2 border text-red-600 font-semibold'>Quitar</button>}
          <button onClick={cerrar} className='flex-1 rounded-xl py-2 bg-gray-900 text-white font-semibold'>Cerrar</button>
        </div>
      </div>
    </div>)
}

function Meta({ t, v, s, ok, neutro }) {
  return <div className={`rounded-2xl p-3 text-center shadow-sm ${neutro ? 'bg-white' : ok ? 'bg-green-50' : 'bg-amber-50'}`}><div className='text-xs text-gray-500'>{t}</div><div className='text-2xl font-bold'>{v}</div><div className='text-[11px] text-gray-500'>{s}</div></div>
}
function Mini({ p, onClick }) {
  const t = p.tipo_final || p.tipo
  return <button onClick={onClick} className='flex-none w-24 text-left'>
    <div className='relative w-24 h-24 rounded-xl overflow-hidden bg-gray-100'>
      {p.es_video ? <video src={p.media_url} className='w-full h-full object-cover' muted /> : <img src={p.media_url} alt='' className='w-full h-full object-cover' />}
      <span className='absolute top-1 left-1 text-xs bg-white/90 rounded-full px-1.5'>{canal(t).ic}</span>
      {p.estado === 'publicado' && <span className='absolute bottom-1 right-1 text-xs bg-green-600 text-white rounded-full px-1.5'>✓</span>}
      {p.campana_id && <span className='absolute bottom-1 left-1 text-[10px] bg-gray-900 text-white rounded-full px-1.5'>🎯</span>}
      {p.ejemplo && <span className='absolute top-1 right-1 text-[9px] font-bold bg-amber-100 text-amber-800 rounded px-1'>EJ</span>}
    </div>
    <div className='text-[11px] text-gray-600 mt-1 leading-tight'>{p.programado_para ? hora12(horaTxt(p.programado_para)) : 'Por programar'}<br />{canal(t).l}</div>
  </button>
}
function Ficha({ p, col, onClick }) {
  const k = canal(p.tipo), e = ESTADO[p.estado] || ESTADO.pendiente
  return <button onClick={onClick} className='flex-none w-28 text-left'>
    <div className='relative w-28 h-28 rounded-xl overflow-hidden bg-gray-100 flex items-center justify-center' style={{ border: `2px solid ${col}` }}>
      {p.media_url ? (p.es_video ? <video src={p.media_url} className='w-full h-full object-cover' muted /> : <img src={p.media_url} alt='' className='w-full h-full object-cover' />) : <span className='text-4xl'>{k.ic}</span>}
      <span className='absolute top-1 left-1 text-xs bg-white/90 rounded-full px-1.5'>{k.ic}</span><span className='absolute bottom-1 right-1 text-xs bg-white/90 rounded-full px-1.5'>{e[0]}</span>
      {p.ejemplo && <span className='absolute top-1 right-1 text-[9px] font-bold bg-amber-100 text-amber-800 rounded px-1'>EJ</span>}
    </div>
    <div className='text-[11px] text-gray-600 mt-1 leading-tight'><b>{hora12(horaTxt(cuando(p)))}</b> · {k.l}<br /><span className='line-clamp-2'>{p.titulo || ''}</span></div>
  </button>
}
