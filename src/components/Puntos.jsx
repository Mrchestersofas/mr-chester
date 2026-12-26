// Archivo: src/components/Puntos.jsx
// Taller: marcar llegada y salida con el código QR del puesto, ver mis puntos del mes,
// y (solo el jefe de taller) calificar el orden de cada puesto.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const ORO = '#C9A84C', NEGRO = '#1a1a1a'
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const NOTAS = { bien: ['✅', 'Ordenado'], regular: ['🟡', 'Regular'], mal: ['❌', 'Desordenado'] }
const fechaCorta = iso => { const [y, m, d] = iso.split('-').map(Number); return `${DIAS[new Date(y, m - 1, d).getDay()]} ${d}` }

// Saca el código del puesto de lo que dice el QR (puede ser el enlace completo o solo el código)
export function tokenDeQR(texto) {
  const t = String(texto || '').trim()
  try { const u = new URL(t); return u.searchParams.get('marcar') || '' } catch (e) {}
  return /^[a-f0-9]{12,40}$/i.test(t) ? t : ''
}

// Lee el QR de una foto tomada con el celular
async function leerQR(file) {
  const jsQR = (await import('jsqr')).default
  const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = URL.createObjectURL(file) })
  for (const lado of [1200, 800, 1600]) {
    const k = Math.min(1, lado / Math.max(img.width, img.height))
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height)
    const d = x.getImageData(0, 0, c.width, c.height)
    const r = jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })
    if (r?.data) return r.data
  }
  return ''
}

export async function marcar(cred, token) {
  const { data, error } = await supabase.rpc('taller_marcar', { p_usuario: cred.u, p_clave: cred.k, p_token: token })
  if (error) return { ok: false, error: 'No se pudo registrar: ' + error.message }
  return data
}

// Tarjeta de arriba: cómo voy hoy + botón para tomar la foto del QR
export function MarcarHoy({ cred, resultado, setResultado, recargar }) {
  const [hoy, setHoy] = useState(null)
  const [leyendo, setLeyendo] = useState(false)
  async function cargarHoy() {
    const { data } = await supabase.rpc('taller_mis_puntos', { p_usuario: cred.u, p_clave: cred.k })
    setHoy(data?.hoy || {})
  }
  useEffect(() => { cargarHoy() }, [resultado])

  async function foto(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setLeyendo(true)
    let texto = ''
    try { texto = await leerQR(f) } catch (er) {}
    const token = tokenDeQR(texto)
    if (!token) { setLeyendo(false); setResultado({ ok: false, error: 'No se pudo leer el código. Toma la foto de cerca, derecha y con buena luz.' }); return }
    const r = await marcar(cred, token)
    setLeyendo(false); setResultado(r); recargar && recargar()
  }

  const falta = !hoy?.entrada ? 'llegada' : !hoy?.salida ? 'salida' : null
  return (
    <>
      <div className='rounded-2xl p-4 mb-4 flex items-center gap-3' style={{ background: NEGRO, color: '#fff' }}>
        <div className='flex-1 min-w-0'>
          <div className='text-xs' style={{ color: ORO, letterSpacing: 1 }}>HOY</div>
          <div className='text-sm mt-0.5'>{hoy === null ? '…' : <>🟢 Llegada: <b>{hoy.entrada || '—'}</b> · 🔴 Salida: <b>{hoy.salida || '—'}</b></>}</div>
        </div>
        <label className='rounded-xl px-4 py-3 font-bold text-sm cursor-pointer text-center' style={{ background: ORO, color: NEGRO }}>
          {leyendo ? 'Leyendo…' : falta === 'salida' ? '📷 Marcar salida' : falta ? '📷 Marcar llegada' : '📷 Marcar'}
          <input type='file' accept='image/*' capture='environment' className='hidden' onChange={foto} disabled={leyendo} />
        </label>
      </div>
      {resultado && <Resultado r={resultado} cerrar={() => setResultado(null)} />}
    </>
  )
}

function Resultado({ r, cerrar }) {
  const bien = r.ok && r.tipo !== 'ya'
  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center p-6' style={{ background: 'rgba(0,0,0,.75)' }} onClick={cerrar}>
      <div className='w-full max-w-sm rounded-3xl p-6 text-center space-y-3' style={{ background: '#fff' }} onClick={e => e.stopPropagation()}>
        <div style={{ fontSize: 64, lineHeight: 1 }}>{!r.ok ? '⚠️' : r.tipo === 'entrada' ? '👋' : r.tipo === 'salida' ? '🏁' : 'ℹ️'}</div>
        {!r.ok ? <p className='text-base font-semibold text-red-700'>{r.error}</p> : r.tipo === 'ya' ? (
          <p className='text-base'>Ya marcaste tu llegada a las <b>{r.hora}</b>. La salida se marca al final del día.</p>
        ) : (
          <>
            <p className='text-2xl font-bold'>{r.tipo === 'entrada' ? `¡Buenos días, ${String(r.nombre).split(' ')[0]}!` : '¡Buen trabajo hoy!'}</p>
            <p className='text-base'>{r.tipo === 'entrada' ? 'Llegada' : 'Salida'} registrada a las <b>{r.hora}</b></p>
            <p className='text-sm text-gray-500'>📍 {r.puesto}</p>
            {r.tipo === 'entrada' && (r.a_tiempo
              ? <p className='rounded-xl py-2 font-bold' style={{ background: '#E8F5E9', color: '#1E7A4F' }}>⭐ +{r.puntos} puntos por llegar a tiempo</p>
              : <p className='rounded-xl py-2 text-sm' style={{ background: '#FFF4DC', color: '#8A5A00' }}>Hoy no sumaste puntos de llegada. ¡Mañana sí!</p>)}
          </>
        )}
        <button className='w-full rounded-xl py-3 font-bold' style={{ background: NEGRO, color: ORO }} onClick={cerrar}>{bien ? 'Listo' : 'Cerrar'}</button>
      </div>
    </div>
  )
}

// Mis puntos del mes
export function MisPuntos({ cred }) {
  const [d, setD] = useState(null)
  useEffect(() => { supabase.rpc('taller_mis_puntos', { p_usuario: cred.u, p_clave: cred.k }).then(({ data }) => setD(data || {})) }, [])
  if (!d) return <p className='text-gray-500'>Cargando…</p>
  const c = d.config || {}, y = d.yo || { sofas: 0, a_tiempo: 0, puntuales: 0, orden_bien: 0, orden_regular: 0, puntos: 0, dias: 0 }
  const mes = MESES[new Date(Date.now() - 5 * 36e5).getUTCMonth()]
  const filas = [
    ['🛋️', 'Sofás terminados', y.sofas, c.sofa],
    ['⏱️', 'Terminados el día programado', y.a_tiempo, c.a_tiempo],
    ['🕗', 'Días que llegaste a tiempo', y.puntuales, c.puntual],
    ['🧹', 'Puesto ordenado', y.orden_bien, c.orden_bien],
    ['🟡', 'Puesto regular', y.orden_regular, c.orden_regular],
  ]
  return (
    <div className='space-y-4'>
      <div className='rounded-3xl p-6 text-center' style={{ background: NEGRO, color: '#fff' }}>
        <div className='text-xs' style={{ color: ORO, letterSpacing: 2 }}>MIS PUNTOS DE {mes.toUpperCase()}</div>
        <div style={{ fontSize: 64, fontWeight: 800, color: ORO, lineHeight: 1.1 }}>{Math.round(y.puntos)}</div>
        <div className='text-sm opacity-80'>⭐ Al final del mes se revisan para las bonificaciones</div>
      </div>
      <div className='card space-y-2'>
        {filas.map(([e, t, n, p]) => (
          <div key={t} className='flex items-center gap-3 rounded-xl p-3' style={{ background: '#F6F3EE' }}>
            <span style={{ fontSize: 26 }}>{e}</span>
            <span className='flex-1 text-sm'><b>{t}</b><br /><span className='text-gray-500'>{p} puntos cada uno</span></span>
            <span className='text-right'><b className='text-lg'>{Number(n) || 0}</b><br /><span className='text-xs text-gray-500'>+{Math.round((Number(n) || 0) * (p || 0))}</span></span>
          </div>
        ))}
      </div>
      <div className='card space-y-2'>
        <h3 className='font-semibold'>📅 Mis días</h3>
        {(d.dias || []).length ? d.dias.map(x => (
          <div key={x.fecha} className='flex items-center gap-2 text-sm rounded-lg p-2' style={{ background: '#F6F3EE' }}>
            <b className='w-16'>{fechaCorta(x.fecha)}</b>
            <span className='flex-1'>🟢 {x.entrada || '—'} · 🔴 {x.salida || '—'}</span>
            {x.orden && <span title={NOTAS[x.orden][1]}>{NOTAS[x.orden][0]}</span>}
          </div>
        )) : <p className='text-sm text-gray-500'>Todavía no hay días este mes. Marca tu llegada con el código QR de tu puesto.</p>}
      </div>
      <p className='text-xs text-gray-500 text-center'>Los sofás cuentan cuando tocas ✓ Terminé en Mi trabajo.</p>
    </div>
  )
}

// Solo el jefe de taller: calificar el orden de cada puesto hoy
export function OrdenPuestos({ cred }) {
  const [eq, setEq] = useState(null)
  const [guardando, setGuardando] = useState('')
  async function cargar() { const { data } = await supabase.rpc('taller_mis_puntos', { p_usuario: cred.u, p_clave: cred.k }); setEq(data?.equipo || []) }
  useEffect(() => { cargar() }, [])
  async function calificar(op, nota) {
    setGuardando(op)
    const { error } = await supabase.rpc('taller_calificar', { p_usuario: cred.u, p_clave: cred.k, p_operario: op, p_nota: nota })
    if (error) alert('No se pudo guardar: ' + error.message)
    setGuardando(''); cargar()
  }
  if (!eq) return <p className='text-gray-500'>Cargando…</p>
  return (
    <div className='space-y-3'>
      <p className='text-sm text-gray-600'>Antes de que se vayan, califica cómo quedó el puesto de cada uno. Ordenado suma puntos.</p>
      {eq.map(p => (
        <div key={p.usuario} className='card space-y-2'>
          <div className='flex justify-between items-center gap-2'><b>{p.nombre}</b><span className='text-xs text-gray-500'>{p.entrada ? `🟢 llegó ${p.entrada}` : 'sin marcar llegada'}</span></div>
          <div className='grid grid-cols-3 gap-2'>
            {Object.entries(NOTAS).map(([k, [e, l]]) => (
              <button key={k} disabled={guardando === p.usuario} onClick={() => calificar(p.usuario, k)} className='rounded-xl py-3 text-sm font-semibold' style={p.orden === k ? { background: NEGRO, color: ORO } : { background: '#F6F3EE' }}>{e}<br />{l}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
