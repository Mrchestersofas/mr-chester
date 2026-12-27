import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { bogota, diaISO, horaTxt, hora12, subirHistoria } from '@/lib/redes'
import RedesCampanas from '@/components/RedesCampanas'

/* Redes sociales de Mr. Chester.
   Joseph (o Mónica) sube fotos y videos aquí. Claude, dos veces al día, escribe el copy,
   escoge la próxima hora libre y lo programa en Metricool (que publica solo en @mrchestersofas).
   Meta: 3 historias y 1 post al día, 3 reels a la semana. */

// Horario fijo, según las mejores horas de la audiencia (Metricool)
export const HORARIO = [
  { h: '09:00', tipo: 'historia' },
  { h: '10:00', tipo: 'post' },
  { h: '12:30', tipo: 'historia' },
  { h: '18:00', tipo: 'historia' },
]
const DIAS_REEL = [3, 4, 5] // miércoles, jueves, viernes a las 6:00 p. m.
const TIPOS = [['auto', '✨', 'Tú decides'], ['historia', '📸', 'Historia'], ['post', '🛋️', 'Post'], ['reel', '🎬', 'Reel']]
const ICONO = { historia: '📸', post: '🛋️', reel: '🎬', auto: '✨' }
const NOMBRE = { historia: 'Historia', post: 'Post', reel: 'Reel', auto: 'Tú decides' }
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

function cuposDelDia(iso) {
  const dow = new Date(iso + 'T12:00:00Z').getUTCDay()
  const c = [...HORARIO]
  if (DIAS_REEL.includes(dow)) c.push({ h: '18:00', tipo: 'reel' })
  return c.sort((a, b) => a.h.localeCompare(b.h))
}

export default function Redes() {
  const [tab, setTab] = useState('semana')
  const [piezas, setPiezas] = useState(null)
  const [nuevas, setNuevas] = useState([])
  const [subiendo, setSubiendo] = useState(false)
  const [msg, setMsg] = useState('')
  const [ver, setVer] = useState(null)

  async function cargar() {
    const desde = new Date(Date.now() - 3 * 86400000).toISOString()
    const { data } = await supabase.from('redes_piezas').select('*').or(`estado.eq.pendiente,programado_para.gte.${desde}`).order('programado_para', { ascending: true, nullsFirst: true }).limit(300)
    setPiezas((data || []).filter(p => !p.ejemplo))
  }
  useEffect(() => { cargar() }, [])
  // Las fotos que todavía no tienen versión vertical para historia, se la hacemos aquí
  const [preparando, setPreparando] = useState(0)
  useEffect(() => {
    if (!piezas) return
    const faltan = piezas.filter(p => p.media_url && !p.es_video && !p.media_historia && ['historia', 'post', 'auto'].includes(p.tipo) && ['pendiente', 'programado'].includes(p.estado))
    if (!faltan.length) return
    let vivo = true
    ;(async () => {
      setPreparando(faltan.length)
      for (const p of faltan) {
        if (!vivo) break
        try { const u = await subirHistoria(p.media_url); await supabase.from('redes_piezas').update({ media_historia: u }).eq('id', p.id) } catch (e) { }
        setPreparando(n => n - 1)
      }
      if (vivo) cargar()
    })()
    return () => { vivo = false }
  }, [piezas?.length])

  function elegir(e) {
    const fs = Array.from(e.target.files || [])
    setNuevas(n => [...n, ...fs.map(f => ({ f, url: URL.createObjectURL(f), video: f.type.startsWith('video'), tipo: f.type.startsWith('video') ? 'reel' : 'auto', nota: '', propio: false, copy: '' }))])
    e.target.value = ''
  }
  const cambiar = (i, k, v) => setNuevas(n => n.map((x, j) => j === i ? { ...x, [k]: v } : x))

  async function enviar() {
    setSubiendo(true); setMsg('')
    const { data: s } = await supabase.auth.getSession()
    let ok = 0
    for (const x of nuevas) {
      const ext = (x.f.name.split('.').pop() || (x.video ? 'mp4' : 'jpg')).toLowerCase()
      const ruta = `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const up = await supabase.storage.from('redes').upload(ruta, x.f, { contentType: x.f.type, upsert: false })
      if (up.error) { setMsg('No se pudo subir ' + x.f.name + ': ' + up.error.message); continue }
      const url = supabase.storage.from('redes').getPublicUrl(ruta).data.publicUrl
      const tipo = x.video && x.tipo === 'post' ? 'reel' : x.tipo
      const propio = x.propio && x.copy.trim() && tipo !== 'historia'
      let media_historia = null
      if (!x.video) { try { media_historia = await subirHistoria(x.url) } catch (e) { } }
      const r = await supabase.from('redes_piezas').insert({ tipo, media_url: url, media_path: ruta, media_historia, es_video: x.video, nota: x.nota || null, copy: propio ? x.copy.trim() : null, copy_propio: !!propio, creado_por: s.session?.user?.email })
      if (!r.error) ok++
    }
    setSubiendo(false); setNuevas([])
    setMsg(ok ? `✅ ${ok} ${ok === 1 ? 'pieza enviada' : 'piezas enviadas'}. Claude les escribe el copy y las programa en la próxima revisión (7:30 a. m. y 3:00 p. m.).` : '')
    cargar()
  }

  async function descartar(p) {
    if (p.estado !== 'pendiente') return
    await supabase.from('redes_piezas').update({ estado: 'descartado' }).eq('id', p.id)
    if (p.media_path) await supabase.storage.from('redes').remove([p.media_path])
    setVer(null); cargar()
  }

  if (!piezas) return <div className="p-6 text-gray-400">Cargando…</div>
  const pendientes = piezas.filter(p => p.estado === 'pendiente' && !p.campana_id)
  const programadas = piezas.filter(p => ['programado', 'publicado'].includes(p.estado) && p.programado_para && ['historia', 'post', 'reel'].includes(p.tipo_final || p.tipo))
  const errores = piezas.filter(p => p.estado === 'error')
  const hoy = diaISO(Date.now())
  const dias = Array.from({ length: 7 }, (_, k) => diaISO(Date.now() + k * 86400000))
  const enCupo = (iso, c) => programadas.find(p => diaISO(p.programado_para) === iso && (p.tipo_final || p.tipo) === c.tipo && Math.abs(new Date(`${iso}T${c.h}:00-05:00`) - new Date(p.programado_para)) < 50 * 60000)
  const extras = iso => programadas.filter(p => diaISO(p.programado_para) === iso && !cuposDelDia(iso).some(c => enCupo(iso, c)?.id === p.id))
  const hoyC = cuposDelDia(hoy), hoyLlenos = hoyC.filter(c => enCupo(hoy, c)).length
  const reelsSemana = programadas.filter(p => (p.tipo_final || p.tipo) === 'reel' && dias.includes(diaISO(p.programado_para))).length

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-5">
      <div>
        <h1 className="text-2xl font-bold">📱 Redes · @mrchestersofas</h1>
        <p className="text-sm text-gray-500">Sube fotos o videos. Claude escribe el copy y los programa a la mejor hora en Instagram.</p>
      </div>
      <div className="flex gap-2">
        {[['semana', '🗓️ Día a día'], ['campanas', '🎯 Campañas']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-xl py-2.5 font-bold border ${tab === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white'}`}>{l}</button>)}
      </div>
      {tab === 'campanas' ? <RedesCampanas /> : <>

      {/* Meta de hoy */}
      <div className="grid grid-cols-3 gap-3">
        <Meta t="Hoy" v={`${hoyLlenos}/${hoyC.length}`} ok={hoyLlenos >= hoyC.length} s="contenidos listos" />
        <Meta t="Por programar" v={pendientes.length} ok={pendientes.length === 0} s={pendientes.length === 1 ? 'pieza esperando' : 'piezas esperando'} neutro />
        <Meta t="Reels 7 días" v={`${reelsSemana}/3`} ok={reelsSemana >= 3} s="meta de la semana" />
      </div>

      {/* Subir */}
      <section className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
        <label className="flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 py-8 cursor-pointer text-center">
          <span className="text-4xl">📷</span>
          <b className="text-lg">Subir fotos o videos</b>
          <span className="text-sm text-gray-500">Puedes escoger varios a la vez</span>
          <input type="file" accept="image/*,video/*" multiple hidden onChange={elegir} />
        </label>
        {nuevas.length > 0 && <>
          <div className="grid gap-3 sm:grid-cols-2">
            {nuevas.map((x, i) => (
              <div key={i} className="flex gap-3 border rounded-xl p-2">
                {x.video ? <video src={x.url} className="w-24 h-24 rounded-lg object-cover bg-black" muted /> : <img src={x.url} alt="" className="w-24 h-24 rounded-lg object-cover" />}
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex flex-wrap gap-1">
                    {TIPOS.filter(([k]) => !(x.video && k === 'post')).filter(([k]) => !(!x.video && k === 'reel')).map(([k, ic, l]) => (
                      <button key={k} onClick={() => cambiar(i, 'tipo', k)} className={`text-xs rounded-full px-2.5 py-1 border ${x.tipo === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white'}`}>{ic} {l}</button>
                    ))}
                  </div>
                  {x.tipo !== 'historia' && <div className="flex gap-1">
                    <button onClick={() => cambiar(i, 'propio', false)} className={`flex-1 text-xs rounded-lg px-2 py-1.5 border ${!x.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>🤖 Copy: Claude</button>
                    <button onClick={() => cambiar(i, 'propio', true)} className={`flex-1 text-xs rounded-lg px-2 py-1.5 border ${x.propio ? 'bg-amber-100 border-amber-300 font-semibold' : 'bg-white'}`}>✍️ Escribo yo</button>
                  </div>}
                  {x.propio && x.tipo !== 'historia'
                    ? <textarea value={x.copy} onChange={e => cambiar(i, 'copy', e.target.value)} rows={4} placeholder="Escribe el copy tal como quieres que salga (máx. 5 hashtags)" className="w-full text-sm" />
                    : <input value={x.nota} onChange={e => cambiar(i, 'nota', e.target.value)} placeholder="Nota para Claude (opcional): ej. Cheers cuero vegano negro" className="w-full text-sm" />}
                  <button onClick={() => setNuevas(n => n.filter((_, j) => j !== i))} className="text-xs text-red-500">Quitar</button>
                </div>
              </div>
            ))}
          </div>
          <button disabled={subiendo} onClick={enviar} className="w-full rounded-xl py-3 font-bold text-white bg-gray-900 disabled:opacity-50">{subiendo ? 'Subiendo…' : `Enviar ${nuevas.length} a programar →`}</button>
        </>}
        {msg && <p className="text-sm">{msg}</p>}
      </section>

      {preparando > 0 && <p className="text-sm bg-amber-50 rounded-xl p-3">🪄 Preparando {preparando} {preparando === 1 ? 'foto' : 'fotos'} en formato vertical para historias… deja esta página abierta un momento.</p>}

      {/* Esperando */}
      {pendientes.length > 0 && <section className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-bold mb-2">⏳ Esperando copy y hora</h2>
        <div className="flex gap-2 overflow-x-auto pb-1">{pendientes.map(p => <Mini key={p.id} p={p} onClick={() => setVer(p)} />)}</div>
      </section>}

      {errores.length > 0 && <section className="bg-red-50 rounded-2xl p-4">
        <h2 className="font-bold mb-2 text-red-700">⚠️ No se pudieron programar</h2>
        {errores.map(p => <p key={p.id} className="text-sm text-red-700">{NOMBRE[p.tipo]} · {p.error}</p>)}
      </section>}

      {/* Semana */}
      <section className="space-y-3">
        <h2 className="font-bold text-lg">🗓️ Próximos 7 días</h2>
        {dias.map(iso => {
          const cupos = cuposDelDia(iso), d = new Date(iso + 'T12:00:00Z')
          return (
            <div key={iso} className="bg-white rounded-2xl p-3 shadow-sm">
              <div className="font-semibold mb-2">{iso === hoy ? 'Hoy' : DIAS[d.getUTCDay()]} <span className="text-gray-400 font-normal">{d.getUTCDate()}/{d.getUTCMonth() + 1}</span></div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {cupos.map(c => { const p = enCupo(iso, c); return p ? <Mini key={c.h + c.tipo} p={p} onClick={() => setVer(p)} /> : (
                  <div key={c.h + c.tipo} className="flex-none w-24 h-32 rounded-xl border-2 border-dashed border-red-200 bg-red-50 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl opacity-60">{ICONO[c.tipo]}</span><b className="text-xs text-red-600">Falta</b><span className="text-[11px] text-gray-500">{NOMBRE[c.tipo]}<br />{hora12(c.h)}</span>
                  </div>) })}
                {extras(iso).map(p => <Mini key={p.id} p={p} onClick={() => setVer(p)} />)}
              </div>
            </div>
          )
        })}
      </section>

      </>}
      {ver && <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" onClick={() => setVer(null)}>
        <div className="bg-white rounded-2xl p-4 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          {ver.es_video ? <video src={ver.media_url} controls className="w-full rounded-xl bg-black" /> : <img src={(ver.tipo_final || ver.tipo) === 'historia' && ver.media_historia ? ver.media_historia : ver.media_url} alt="" className={`rounded-xl ${(ver.tipo_final || ver.tipo) === 'historia' && ver.media_historia ? 'mx-auto max-h-[55vh]' : 'w-full'}`} />}
          <div className="flex justify-between items-center"><b>{ICONO[ver.tipo_final || ver.tipo]} {NOMBRE[ver.tipo_final || ver.tipo]}</b>
            <span className="text-sm text-gray-500">{ver.programado_para ? `${diaISO(ver.programado_para) === hoy ? 'Hoy' : DIAS[bogota(ver.programado_para).getUTCDay()]} · ${hora12(horaTxt(ver.programado_para))}` : 'Por programar'}</span></div>
          {ver.copy && !(ver.estado === 'pendiente' && !ver.copy_propio) ? <p className="text-sm whitespace-pre-wrap bg-gray-50 rounded-xl p-3">{ver.copy}</p> : (ver.tipo_final || ver.tipo) === 'historia' && ver.estado !== 'pendiente' ? <p className="text-sm text-gray-500">Las historias salen sin texto.</p> : <p className="text-sm text-gray-500">Claude le escribe el copy en la próxima revisión.</p>}
          {ver.copy_propio && <p className="text-xs text-gray-500">✍️ Copy escrito por ti</p>}
          {ver.nota && <p className="text-xs text-gray-500">Tu nota: {ver.nota}</p>}
          <div className="flex gap-2">
            {ver.planner_url && <a href={ver.planner_url} target="_blank" rel="noreferrer" className="flex-1 text-center rounded-xl py-2 border font-semibold">Ver en Metricool</a>}
            {ver.estado === 'pendiente' && <button onClick={() => descartar(ver)} className="flex-1 rounded-xl py-2 border text-red-600 font-semibold">Quitar</button>}
            <button onClick={() => setVer(null)} className="flex-1 rounded-xl py-2 bg-gray-900 text-white font-semibold">Cerrar</button>
          </div>
        </div>
      </div>}
    </div>
  )
}

function Meta({ t, v, s, ok, neutro }) {
  return <div className={`rounded-2xl p-3 text-center ${neutro ? 'bg-white' : ok ? 'bg-green-50' : 'bg-amber-50'} shadow-sm`}>
    <div className="text-xs text-gray-500">{t}</div><div className="text-2xl font-bold">{v}</div><div className="text-[11px] text-gray-500">{s}</div>
  </div>
}

function Mini({ p, onClick }) {
  const t = p.tipo_final || p.tipo
  return <button onClick={onClick} className="flex-none w-24 text-left">
    <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-gray-100">
      {p.es_video ? <video src={p.media_url} className="w-full h-full object-cover" muted /> : <img src={p.media_url} alt="" className="w-full h-full object-cover" />}
      <span className="absolute top-1 left-1 text-xs bg-white/90 rounded-full px-1.5">{ICONO[t]}</span>
      {p.estado === 'publicado' && <span className="absolute bottom-1 right-1 text-xs bg-green-600 text-white rounded-full px-1.5">✓</span>}
      {p.campana_id && <span className="absolute bottom-1 left-1 text-[10px] bg-gray-900 text-white rounded-full px-1.5">🎯</span>}
    </div>
    <div className="text-[11px] text-gray-600 mt-1 leading-tight">{p.programado_para ? hora12(horaTxt(p.programado_para)) : 'Por programar'}<br />{NOMBRE[t]}</div>
  </button>
}
