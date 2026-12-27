// Campus 360 · Redes: igual que Redes de Mr. Chester. Se suben fotos o videos; Claude escribe el copy
// dos veces al día y los programa en Instagram con Metricool (cuando la cuenta de Campus 360 esté conectada).
// Las subidas usan un permiso temporal (c360_redes_token) porque aquí se entra con usuario y PIN.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { NOCHE, ORBITA, ORBITA_TXT, ORBITA_SUAVE, PULSO, MENTA, ALERTA, INK_MUTED, LINE } from '@/lib/campus'

export const HORARIO = [{ h: '09:00', tipo: 'historia' }, { h: '10:00', tipo: 'post' }, { h: '12:30', tipo: 'historia' }, { h: '18:00', tipo: 'historia' }]
const DIAS_REEL = [3, 4, 5]
const TIPOS = [['auto', '✨', 'Tú decides'], ['historia', '📸', 'Historia'], ['post', '🖼️', 'Post'], ['reel', '🎬', 'Reel']]
const ICONO = { historia: '📸', post: '🖼️', reel: '🎬', auto: '✨' }
const NOMBRE = { historia: 'Historia', post: 'Post', reel: 'Reel', auto: 'Tú decides' }
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const bogota = d => new Date(new Date(d).getTime() - 5 * 3600 * 1000)
const diaISO = d => bogota(d).toISOString().slice(0, 10)
const horaTxt = d => bogota(d).toISOString().slice(11, 16)
const hora12 = hhmm => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}` }
const BUCKET = 'c360redes'

function cuposDelDia(iso) {
  const dow = new Date(iso + 'T12:00:00Z').getUTCDay()
  const c = [...HORARIO]
  if (DIAS_REEL.includes(dow)) c.push({ h: '18:00', tipo: 'reel' })
  return c.sort((a, b) => a.h.localeCompare(b.h))
}
function cargarImagen(src) { return new Promise((ok, mal) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = mal; im.src = src }) }
// Versión vertical 9:16 para historias: la foto completa sobre un fondo azul noche con su propio difuminado
async function versionHistoria(src) {
  const im = await cargarImagen(src)
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  const mini = document.createElement('canvas'); mini.width = 27; mini.height = 48
  const m = mini.getContext('2d'), cubre = Math.max(27 / im.width, 48 / im.height)
  m.drawImage(im, (27 - im.width * cubre) / 2, (48 - im.height * cubre) / 2, im.width * cubre, im.height * cubre)
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(mini, 0, 0, W, H)
  g.fillStyle = 'rgba(13,27,76,0.55)'; g.fillRect(0, 0, W, H)
  const cabe = Math.min(W / im.width, H / im.height), w = im.width * cabe, h = im.height * cabe
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h)
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9))
}
async function subir(token, archivo, carpeta, ext, tipo) {
  const ruta = `${token}/${carpeta}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const up = await supabase.storage.from(BUCKET).upload(ruta, archivo, { contentType: tipo, upsert: false })
  if (up.error) throw up.error
  return { ruta, url: supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl }
}

export default function C360Redes({ rpc, yo }) {
  const [d, setD] = useState(null)
  const [nuevas, setNuevas] = useState([])
  const [subiendo, setSubiendo] = useState(false)
  const [msg, setMsg] = useState('')
  const [ver, setVer] = useState(null)
  const [preparando, setPreparando] = useState(0)

  async function cargar() { try { setD(await rpc('c360_redes_lista', {}, false)) } catch (e) { setMsg(e.message) } }
  useEffect(() => { cargar() }, [])
  const piezas = d?.piezas || []

  // Historias de foto que aún no tienen versión vertical: se la hacemos aquí
  useEffect(() => {
    const faltan = piezas.filter(p => !p.ejemplo && !p.es_video && !p.media_historia && ['pendiente', 'programado'].includes(p.estado))
    if (!faltan.length) return
    let vivo = true
    ;(async () => {
      setPreparando(faltan.length)
      try {
        const token = await rpc('c360_redes_token', {}, false)
        for (const p of faltan) {
          if (!vivo) break
          try { const b = await versionHistoria(p.media_url); const s = await subir(token, b, 'historias/', 'jpg', 'image/jpeg'); await rpc('c360_redes_editar', { p_id: p.id, p_accion: 'vertical', p_valor: s.url }, false) } catch (e) {}
          setPreparando(n => n - 1)
        }
      } catch (e) {}
      if (vivo) cargar()
    })()
    return () => { vivo = false }
  }, [piezas.length])

  function elegir(e) {
    const fs = Array.from(e.target.files || [])
    setNuevas(n => [...n, ...fs.map(f => ({ f, url: URL.createObjectURL(f), video: f.type.startsWith('video'), tipo: f.type.startsWith('video') ? 'reel' : 'auto', nota: '', propio: false, copy: '' }))])
    e.target.value = ''
  }
  const cambiar = (i, k, v) => setNuevas(n => n.map((x, j) => j === i ? { ...x, [k]: v } : x))

  async function enviar() {
    setSubiendo(true); setMsg('')
    let ok = 0
    try {
      const token = await rpc('c360_redes_token', {}, false)
      for (const x of nuevas) {
        try {
          const ext = (x.f.name.split('.').pop() || (x.video ? 'mp4' : 'jpg')).toLowerCase()
          const s = await subir(token, x.f, '', ext, x.f.type)
          let media_historia = ''
          if (!x.video) { try { media_historia = (await subir(token, await versionHistoria(x.url), 'historias/', 'jpg', 'image/jpeg')).url } catch (e) {} }
          const tipo = x.video && x.tipo === 'post' ? 'reel' : x.tipo
          await rpc('c360_redes_crear', { p_x: { tipo, media_url: s.url, media_path: s.ruta, media_historia, es_video: x.video, nota: x.nota, copy: x.copy, copy_propio: x.propio && tipo !== 'historia' } }, false)
          ok++
        } catch (e) { setMsg('No se pudo subir ' + x.f.name + ': ' + e.message) }
      }
    } catch (e) { setMsg(e.message) }
    setSubiendo(false); setNuevas([])
    if (ok) setMsg(`✅ ${ok} ${ok === 1 ? 'pieza enviada' : 'piezas enviadas'}. Claude les escribe el copy y las programa en la próxima revisión (7:40 a. m. y 2:40 p. m.).`)
    cargar()
  }
  async function accion(p, a) { await rpc('c360_redes_editar', { p_id: p.id, p_accion: a }, false); setVer(null); cargar() }

  if (!d) return <p style={{ color: INK_MUTED }}>Cargando…</p>
  const pendientes = piezas.filter(p => p.estado === 'pendiente')
  const programadas = piezas.filter(p => ['programado', 'publicado'].includes(p.estado) && p.programado_para)
  const errores = piezas.filter(p => p.estado === 'error')
  const hoy = diaISO(Date.now())
  const dias = Array.from({ length: 7 }, (_, k) => diaISO(Date.now() + k * 86400000))
  const enCupo = (iso, c) => programadas.find(p => diaISO(p.programado_para) === iso && (p.tipo_final || p.tipo) === c.tipo && Math.abs(new Date(`${iso}T${c.h}:00-05:00`) - new Date(p.programado_para)) < 50 * 60000)
  const extras = iso => programadas.filter(p => diaISO(p.programado_para) === iso && !cuposDelDia(iso).some(c => enCupo(iso, c)?.id === p.id))
  const hoyC = cuposDelDia(hoy), hoyLlenos = hoyC.filter(c => enCupo(hoy, c)).length
  const reelsSemana = programadas.filter(p => (p.tipo_final || p.tipo) === 'reel' && dias.includes(diaISO(p.programado_para))).length
  const caja = { background: '#fff', border: `1px solid ${LINE}` }
  const chip = on => on ? { background: NOCHE, color: '#fff', borderColor: NOCHE } : { background: '#fff', borderColor: LINE }

  return (
    <div className='space-y-5'>
      <p className='text-sm' style={{ color: INK_MUTED }}>📱 Instagram {d.instagram ? <b style={{ color: NOCHE }}>@{d.instagram}</b> : 'de Campus 360'} · Sube fotos o videos. Claude escribe el copy y los programa a la mejor hora.</p>
      {!d.conectado && <div className='rounded-2xl p-3 text-sm' style={{ background: '#FFF4E8', color: '#8A4B12' }}>⏳ Todavía falta conectar el Instagram de Campus 360 a Metricool. Puedes ir subiendo contenido: queda en espera y se programa apenas se conecte.</div>}
      {piezas.some(p => p.ejemplo) && <div className='rounded-2xl p-3 text-sm flex flex-wrap gap-2 items-center justify-between' style={{ background: '#F4F7FB' }}>🧪 Las piezas marcadas “EJEMPLO” son de muestra (nunca se publican).{yo.rol === 'admin' && <button onClick={async () => { await rpc('c360_redes_borrar_ejemplos', {}, false); cargar() }} className='rounded-xl px-3 py-1.5 font-bold text-white' style={{ background: ALERTA }}>Borrar ejemplos</button>}</div>}

      <div className='grid grid-cols-3 gap-3'>
        <Meta t='Hoy' v={`${hoyLlenos}/${hoyC.length}`} ok={hoyLlenos >= hoyC.length} s='contenidos listos' />
        <Meta t='Por programar' v={pendientes.length} neutro s={pendientes.length === 1 ? 'pieza esperando' : 'piezas esperando'} />
        <Meta t='Reels 7 días' v={`${reelsSemana}/3`} ok={reelsSemana >= 3} s='meta de la semana' />
      </div>

      <section className='rounded-3xl p-4 space-y-3' style={caja}>
        <label className='flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed py-8 cursor-pointer text-center' style={{ borderColor: ORBITA, background: ORBITA_SUAVE }}>
          <span className='text-4xl'>📷</span><b className='text-lg'>Subir fotos o videos</b><span className='text-sm' style={{ color: INK_MUTED }}>Puedes escoger varios a la vez</span>
          <input type='file' accept='image/*,video/*' multiple hidden onChange={elegir} />
        </label>
        {nuevas.length > 0 && <>
          <div className='grid gap-3 sm:grid-cols-2'>
            {nuevas.map((x, i) => (
              <div key={i} className='flex gap-3 border rounded-2xl p-2' style={{ borderColor: LINE }}>
                {x.video ? <video src={x.url} className='w-24 h-24 rounded-xl object-cover bg-black' muted /> : <img src={x.url} alt='' className='w-24 h-24 rounded-xl object-cover' />}
                <div className='flex-1 space-y-2 min-w-0'>
                  <div className='flex flex-wrap gap-1'>{TIPOS.filter(([k]) => !(x.video && k === 'post') && !(!x.video && k === 'reel')).map(([k, ic, l]) => <button key={k} onClick={() => cambiar(i, 'tipo', k)} className='text-xs rounded-full px-2.5 py-1 border' style={chip(x.tipo === k)}>{ic} {l}</button>)}</div>
                  {x.tipo !== 'historia' && <div className='flex gap-1'>
                    <button onClick={() => cambiar(i, 'propio', false)} className='flex-1 text-xs rounded-lg px-2 py-1.5 border' style={!x.propio ? { background: ORBITA_SUAVE, borderColor: ORBITA, fontWeight: 700 } : { borderColor: LINE }}>🤖 Copy: Claude</button>
                    <button onClick={() => cambiar(i, 'propio', true)} className='flex-1 text-xs rounded-lg px-2 py-1.5 border' style={x.propio ? { background: ORBITA_SUAVE, borderColor: ORBITA, fontWeight: 700 } : { borderColor: LINE }}>✍️ Escribo yo</button>
                  </div>}
                  {x.propio && x.tipo !== 'historia'
                    ? <textarea value={x.copy} onChange={e => cambiar(i, 'copy', e.target.value)} rows={4} placeholder='Escribe el copy tal como quieres que salga (máx. 5 hashtags)' className='w-full text-sm' />
                    : <input value={x.nota} onChange={e => cambiar(i, 'nota', e.target.value)} placeholder='Nota para Claude (opcional): ej. portería con QR' className='w-full text-sm' />}
                  <button onClick={() => setNuevas(n => n.filter((_, j) => j !== i))} className='text-xs' style={{ color: ALERTA }}>Quitar</button>
                </div>
              </div>
            ))}
          </div>
          <button disabled={subiendo} onClick={enviar} className='w-full rounded-2xl py-3 font-bold text-white disabled:opacity-50' style={{ background: NOCHE }}>{subiendo ? 'Subiendo…' : `Enviar ${nuevas.length} a programar →`}</button>
        </>}
        {msg && <p className='text-sm'>{msg}</p>}
      </section>

      {preparando > 0 && <p className='text-sm rounded-2xl p-3' style={{ background: ORBITA_SUAVE }}>🪄 Preparando {preparando} {preparando === 1 ? 'foto' : 'fotos'} en formato vertical para historias… deja esta página abierta un momento.</p>}

      {pendientes.length > 0 && <section className='rounded-3xl p-4' style={caja}>
        <h2 className='font-bold mb-2'>⏳ Esperando copy y hora</h2>
        <div className='flex gap-2 overflow-x-auto pb-1'>{pendientes.map(p => <Mini key={p.id} p={p} onClick={() => setVer(p)} />)}</div>
      </section>}

      {errores.length > 0 && <section className='rounded-3xl p-4 space-y-1' style={{ background: '#FDECEC' }}>
        <h2 className='font-bold' style={{ color: ALERTA }}>⚠️ No se pudieron programar</h2>
        {errores.map(p => <div key={p.id} className='flex justify-between gap-2 text-sm' style={{ color: '#9B1C1C' }}><span>{NOMBRE[p.tipo_final || p.tipo]} · {p.error}</span><button className='underline' onClick={() => accion(p, 'reintentar')}>Reintentar</button></div>)}
      </section>}

      <section className='space-y-3'>
        <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>🗓️ Próximos 7 días</h2>
        {dias.map(iso => {
          const cupos = cuposDelDia(iso), dd = new Date(iso + 'T12:00:00Z')
          return (
            <div key={iso} className='rounded-3xl p-3' style={caja}>
              <div className='font-semibold mb-2'>{iso === hoy ? 'Hoy' : DIAS[dd.getUTCDay()]} <span className='font-normal' style={{ color: INK_MUTED }}>{dd.getUTCDate()}/{dd.getUTCMonth() + 1}</span></div>
              <div className='flex gap-2 overflow-x-auto pb-1'>
                {cupos.map(c => { const p = enCupo(iso, c); return p ? <Mini key={c.h + c.tipo} p={p} onClick={() => setVer(p)} /> : (
                  <div key={c.h + c.tipo} className='flex-none w-24 h-32 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center' style={{ borderColor: '#F5C2B0', background: '#FFF6F2' }}>
                    <span className='text-2xl opacity-60'>{ICONO[c.tipo]}</span><b className='text-xs' style={{ color: PULSO }}>Falta</b><span className='text-[11px]' style={{ color: INK_MUTED }}>{NOMBRE[c.tipo]}<br />{hora12(c.h)}</span>
                  </div>) })}
                {extras(iso).map(p => <Mini key={p.id} p={p} onClick={() => setVer(p)} />)}
              </div>
            </div>
          )
        })}
      </section>

      {ver && <div className='fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3' style={{ background: 'rgba(13,27,76,.5)' }} onClick={() => setVer(null)}>
        <div className='bg-white rounded-3xl p-4 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto' onClick={e => e.stopPropagation()}>
          {ver.es_video ? <video src={ver.media_url} controls className='w-full rounded-2xl bg-black' /> : <img src={(ver.tipo_final || ver.tipo) === 'historia' && ver.media_historia ? ver.media_historia : ver.media_url} alt='' className='w-full rounded-2xl' />}
          <div className='flex justify-between items-center'><b>{ICONO[ver.tipo_final || ver.tipo]} {NOMBRE[ver.tipo_final || ver.tipo]}</b>
            <span className='text-sm' style={{ color: INK_MUTED }}>{ver.programado_para ? `${diaISO(ver.programado_para) === hoy ? 'Hoy' : DIAS[bogota(ver.programado_para).getUTCDay()]} · ${hora12(horaTxt(ver.programado_para))}` : 'Por programar'}</span></div>
          {ver.copy && !(ver.estado === 'pendiente' && !ver.copy_propio) ? <p className='text-sm whitespace-pre-wrap rounded-2xl p-3' style={{ background: '#F4F7FB' }}>{ver.copy}</p>
            : (ver.tipo_final || ver.tipo) === 'historia' && ver.estado !== 'pendiente' ? <p className='text-sm' style={{ color: INK_MUTED }}>Las historias salen sin texto.</p> : <p className='text-sm' style={{ color: INK_MUTED }}>Claude le escribe el copy en la próxima revisión.</p>}
          {ver.copy_propio && <p className='text-xs' style={{ color: INK_MUTED }}>✍️ Copy escrito por ti</p>}
          {ver.nota && <p className='text-xs' style={{ color: INK_MUTED }}>Nota: {ver.nota}</p>}
          {ver.estado === 'publicado' && <p className='text-sm font-semibold' style={{ color: MENTA }}>✓ Publicado</p>}
          <div className='flex gap-2'>
            {ver.planner_url && <a href={ver.planner_url} target='_blank' rel='noreferrer' className='flex-1 text-center rounded-xl py-2 border font-semibold' style={{ borderColor: LINE }}>Ver en Metricool</a>}
            {ver.estado === 'pendiente' && <button onClick={() => accion(ver, 'quitar')} className='flex-1 rounded-xl py-2 border font-semibold' style={{ borderColor: LINE, color: ALERTA }}>Quitar</button>}
            <button onClick={() => setVer(null)} className='flex-1 rounded-xl py-2 text-white font-semibold' style={{ background: NOCHE }}>Cerrar</button>
          </div>
        </div>
      </div>}
    </div>
  )
}

function Meta({ t, v, s, ok, neutro }) {
  return <div className='rounded-2xl p-3 text-center' style={{ background: neutro ? '#fff' : ok ? '#E8F5EE' : '#FFF4E8', border: `1px solid ${LINE}` }}>
    <div className='text-xs' style={{ color: INK_MUTED }}>{t}</div><div className='text-2xl font-bold' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>{v}</div><div className='text-[11px]' style={{ color: INK_MUTED }}>{s}</div>
  </div>
}

function Mini({ p, onClick }) {
  const t = p.tipo_final || p.tipo
  return <button onClick={onClick} className='flex-none w-24 text-left'>
    <div className='relative w-24 h-24 rounded-2xl overflow-hidden' style={{ background: '#EEF2F8' }}>
      {p.es_video ? <video src={p.media_url} className='w-full h-full object-cover' muted /> : <img src={p.media_url} alt='' className='w-full h-full object-cover' />}
      <span className='absolute top-1 left-1 text-xs bg-white/90 rounded-full px-1.5'>{ICONO[t]}</span>
      {p.estado === 'publicado' && <span className='absolute bottom-1 right-1 text-xs text-white rounded-full px-1.5' style={{ background: MENTA }}>✓</span>}
      {p.ejemplo && <span className='absolute bottom-1 left-1 text-[9px] font-bold rounded px-1' style={{ background: '#FFF4E8', color: '#8A4B12' }}>EJEMPLO</span>}
    </div>
    <div className='text-[11px] mt-1 leading-tight' style={{ color: INK_MUTED }}>{p.programado_para ? hora12(horaTxt(p.programado_para)) : 'Por programar'}<br />{NOMBRE[t]}</div>
  </button>
}
