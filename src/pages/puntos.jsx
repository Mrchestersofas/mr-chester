// Archivo: src/pages/puntos.jsx
// ⭐ Puntos del taller (ERP): ranking del mes para decidir bonificaciones, llegadas y salidas,
// valores de los puntos y los códigos QR de cada puesto para imprimir.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const pad = n => String(n).padStart(2, '0')
const hoyBog = () => new Date(Date.now() - 5 * 36e5)
const rango = (y, m) => [`${y}-${pad(m + 1)}-01`, `${y}-${pad(m + 1)}-${pad(new Date(y, m + 1, 0).getDate())}`]
const hora = iso => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })
const SECC = { estructura: 'Esqueletería', espumado: 'Espumado', corte_tela: 'Corte y costura', tapizado: 'Tapizado', terminado: 'Terminado' }
const CAMPOS = [['sofa', '🛋️ Por cada sofá terminado'], ['a_tiempo', '⏱️ Extra si lo termina el día programado'], ['puntual', '🕗 Por llegar a tiempo'], ['orden_bien', '🧹 Puesto ordenado'], ['orden_regular', '🟡 Puesto regular']]

export default function Puntos() {
  const h = hoyBog()
  const [mes, setMes] = useState({ y: h.getUTCFullYear(), m: h.getUTCMonth() })
  const [tab, setTab] = useState('ranking')
  const [rank, setRank] = useState(null)
  const [asis, setAsis] = useState([])
  const [cfg, setCfg] = useState(null)
  const [puestos, setPuestos] = useState([])
  const [error, setError] = useState('')

  async function cargar() {
    const [a, b] = rango(mes.y, mes.m)
    const [r, x, c, p] = await Promise.all([
      supabase.rpc('taller_puntos', { p_desde: a, p_hasta: b }),
      supabase.from('taller_asistencia').select('*, puesto:taller_puestos(nombre)').gte('fecha', a).lte('fecha', b).order('at', { ascending: false }),
      supabase.from('taller_puntos_config').select('valores').eq('id', 1).maybeSingle(),
      supabase.from('taller_puestos').select('*').order('created_at'),
    ])
    if (r.error) setError(r.error.message)
    setRank(r.data || []); setAsis(x.data || []); setCfg(c.data?.valores || {}); setPuestos(p.data || [])
  }
  useEffect(() => { cargar() }, [mes])

  const cambiarMes = d => setMes(s => { const m = s.m + d; return { y: s.y + Math.floor(m / 12), m: (m + 12) % 12 } })
  const max = Math.max(1, ...(rank || []).map(r => Number(r.puntos)))

  return (
    <div className='p-4 md:p-6 space-y-4 max-w-5xl'>
      <div>
        <h1 className='text-2xl font-semibold text-gray-900'>⭐ Puntos del taller</h1>
        <p className='text-sm text-gray-500 mt-1'>Quién cumplió en el mes, para decidir las bonificaciones. Los operarios ven sus propios puntos en el Taller.</p>
      </div>
      <div className='flex flex-wrap gap-2 items-center'>
        <button className='btn' onClick={() => cambiarMes(-1)} aria-label='Mes anterior'>‹</button>
        <b className='text-lg min-w-[150px] text-center'>{MESES[mes.m]} {mes.y}</b>
        <button className='btn' onClick={() => cambiarMes(1)} aria-label='Mes siguiente'>›</button>
        <div className='flex gap-2 ml-auto flex-wrap'>
          {[['ranking', '🏆 Ranking'], ['asistencia', '🕗 Llegadas y salidas'], ['puestos', '📍 Puestos y QR'], ['valores', '⚙️ Valores']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`btn ${tab === k ? 'btn-primary' : ''}`}>{l}</button>
          ))}
        </div>
      </div>
      {error && <p className='text-sm text-red-600'>{error}</p>}

      {tab === 'ranking' && (!rank ? <p className='text-sm text-gray-400'>Cargando…</p> : (
        <div className='space-y-3'>
          {rank.map((r, i) => (
            <div key={r.usuario} className='card p-4 space-y-2'>
              <div className='flex items-center gap-3'>
                <div className='text-2xl w-10 text-center'>{['🥇', '🥈', '🥉'][i] || `${i + 1}.`}</div>
                <div className='flex-1 min-w-0'><b>{r.nombre}</b><div className='text-xs text-gray-500'>{SECC[r.seccion] || r.seccion || ''}</div></div>
                <div className='text-right'><div className='text-2xl font-bold' style={{ color: 'var(--chester-purple)' }}>{Math.round(r.puntos)}</div><div className='text-xs text-gray-500'>puntos</div></div>
              </div>
              <div className='h-2 rounded-full bg-gray-100 overflow-hidden'><div className='h-full rounded-full' style={{ width: `${Number(r.puntos) / max * 100}%`, background: 'var(--chester-purple)' }} /></div>
              <div className='grid grid-cols-2 md:grid-cols-5 gap-2 text-xs'>
                {[['🛋️', 'Sofás', r.sofas], ['⏱️', 'A tiempo', r.a_tiempo], ['🕗', 'Llegó a tiempo', `${r.puntuales} de ${r.dias} días`], ['🧹', 'Ordenado', r.orden_bien], ['🟡', 'Regular', r.orden_regular]].map(([e, t, v]) => (
                  <div key={t} className='rounded-lg p-2 bg-gray-50'>{e} {t}<br /><b className='text-sm'>{Number.isFinite(Number(v)) ? Number(v) : v}</b></div>
                ))}
              </div>
            </div>
          ))}
          <p className='text-xs text-gray-500'>Los sofás solo cuentan cuando el operario toca ✓ Terminé en su app del Taller. Lo que se mueve desde el ERP no suma puntos a nadie.</p>
        </div>
      ))}

      {tab === 'asistencia' && (
        <div className='card p-4 space-y-1'>
          {asis.length ? asis.map(a => (
            <div key={a.id} className='flex flex-wrap gap-2 items-center text-sm rounded-lg p-2 bg-gray-50'>
              <b className='w-24'>{a.fecha.slice(8)}/{a.fecha.slice(5, 7)}</b>
              <span className='flex-1'>{(rank || []).find(r => r.usuario === a.usuario)?.nombre || a.usuario}</span>
              <span>{a.tipo === 'entrada' ? '🟢 Llegó' : '🔴 Salió'} {hora(a.at)}</span>
              <span className='text-xs text-gray-500'>📍 {a.puesto?.nombre || '—'}</span>
            </div>
          )) : <p className='text-sm text-gray-500'>Nadie ha marcado este mes. Imprime los códigos QR en “Puestos y QR”.</p>}
        </div>
      )}

      {tab === 'puestos' && <PuestosQR puestos={puestos} recargar={cargar} />}
      {tab === 'valores' && cfg && <Valores cfg={cfg} listo={cargar} />}
    </div>
  )
}

function PuestosQR({ puestos, recargar }) {
  const [qrs, setQrs] = useState({})
  const [nuevo, setNuevo] = useState('')
  useEffect(() => {
    (async () => {
      const QR = (await import('qrcode')).default
      const o = {}
      for (const p of puestos) o[p.id] = await QR.toDataURL(`${window.location.origin}/taller?marcar=${p.token}`, { width: 600, margin: 1, errorCorrectionLevel: 'M' })
      setQrs(o)
    })()
  }, [puestos])
  async function agregar(e) {
    e.preventDefault(); if (!nuevo.trim()) return
    const { error } = await supabase.from('taller_puestos').insert({ nombre: nuevo.trim() })
    if (error) alert(error.message); setNuevo(''); recargar()
  }
  async function cambiar(p, campos) { const { error } = await supabase.from('taller_puestos').update(campos).eq('id', p.id); if (error) alert(error.message); recargar() }
  function imprimir() {
    const w = window.open('', '_blank'); if (!w) { alert('Permite las ventanas emergentes para imprimir.'); return }
    const tarjetas = puestos.filter(p => p.activo).map(p => `<div class="t"><div class="m">MR. CHESTER</div><img src="${qrs[p.id]}"/><div class="n">${p.nombre.replace(/</g, '&lt;')}</div><div class="i">📷 Tómale una foto al llegar y al salir</div></div>`).join('')
    w.document.write(`<html><head><title>Códigos QR de los puestos</title><style>body{font-family:Arial,sans-serif;margin:0}.t{page-break-after:always;height:96vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}.m{font-family:Georgia,serif;font-weight:700;letter-spacing:6px;font-size:28px;color:#1a1a1a}img{width:70vmin;height:70vmin}.n{font-size:44px;font-weight:800}.i{font-size:22px;color:#555}</style></head><body>${tarjetas}<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`)
    w.document.close()
  }
  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap gap-2 items-center'>
        <button className='btn btn-primary' onClick={imprimir} disabled={!Object.keys(qrs).length}>🖨️ Imprimir los códigos (uno por hoja)</button>
        <form onSubmit={agregar} className='flex gap-2 flex-1 min-w-[240px]'><input value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder='Nuevo puesto (ej.: Enlonado)' className='flex-1' /><button className='btn'>➕ Agregar</button></form>
      </div>
      <div className='grid gap-3 grid-cols-2 md:grid-cols-3'>
        {puestos.map(p => (
          <div key={p.id} className={`card p-3 space-y-2 text-center ${p.activo ? '' : 'opacity-50'}`}>
            {qrs[p.id] ? <img src={qrs[p.id]} alt={`Código QR de ${p.nombre}`} className='w-full max-w-[180px] mx-auto' /> : <div className='h-[180px]' />}
            <input defaultValue={p.nombre} onBlur={e => e.target.value.trim() && e.target.value !== p.nombre && cambiar(p, { nombre: e.target.value.trim() })} className='text-center font-semibold' aria-label='Nombre del puesto' />
            <button className='text-xs text-gray-500 underline' onClick={() => cambiar(p, { activo: !p.activo })}>{p.activo ? 'Desactivar' : 'Activar'}</button>
          </div>
        ))}
      </div>
      <p className='text-xs text-gray-500'>Cada operario abre el Taller en su celular y toca “📷 Marcar llegada”: le toma una foto al código de su puesto. También sirve escanearlo con la cámara del celular, si ahí tiene abierto el Taller.</p>
    </div>
  )
}

function Valores({ cfg, listo }) {
  const [v, setV] = useState(cfg)
  const [ok, setOk] = useState(false)
  async function guardar() {
    const { error } = await supabase.from('taller_puntos_config').update({ valores: v }).eq('id', 1)
    if (error) alert(error.message); else { setOk(true); setTimeout(() => setOk(false), 2000); listo() }
  }
  return (
    <div className='card p-4 space-y-3 max-w-lg'>
      {CAMPOS.map(([k, t]) => (
        <label key={k} className='flex items-center gap-3 text-sm'><span className='flex-1'>{t}</span><input type='number' min='0' value={v[k] ?? 0} onChange={e => setV(s => ({ ...s, [k]: Number(e.target.value) }))} className='w-24 text-right' /><span className='text-gray-500 w-14'>puntos</span></label>
      ))}
      <label className='flex items-center gap-3 text-sm'><span className='flex-1'>🕗 Hora de entrada</span><input type='time' value={v.hora_entrada || '08:00'} onChange={e => setV(s => ({ ...s, hora_entrada: e.target.value }))} className='w-32' /></label>
      <label className='flex items-center gap-3 text-sm'><span className='flex-1'>⏳ Minutos de espera antes de contar tarde</span><input type='number' min='0' value={v.gracia_min ?? 5} onChange={e => setV(s => ({ ...s, gracia_min: Number(e.target.value) }))} className='w-24 text-right' /><span className='text-gray-500 w-14'>min</span></label>
      <button className='btn btn-primary' onClick={guardar}>{ok ? '✓ Guardado' : 'Guardar valores'}</button>
      <p className='text-xs text-gray-500'>Los cambios recalculan los puntos de todo el mes.</p>
    </div>
  )
}
