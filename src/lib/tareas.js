// Archivo: src/lib/tareas.js
// Utilidades del módulo Tareas (ERP) y del link compartido (/t/[token]).

const pad = n => String(n).padStart(2, '0')
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hoyKey = () => keyOf(new Date())
export function sumarDias(n, base = new Date()) { const d = new Date(base); d.setDate(d.getDate() + n); return keyOf(d) }
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export function fechaCorta(k) {
  if (!k) return ''
  const h = hoyKey()
  if (k === h) return 'Hoy'
  if (k === sumarDias(1)) return 'Mañana'
  if (k === sumarDias(-1)) return 'Ayer'
  const d = parse(k)
  return `${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`
}

/* Grupo de cada tarea pendiente según la fecha */
export function grupo(t) {
  if (t.estado === 'hecha') return 'hechas'
  if (!t.fecha) return 'sin'
  const h = hoyKey()
  if (t.fecha < h) return 'vencidas'
  if (t.fecha === h) return 'hoy'
  if (t.fecha <= sumarDias(7)) return 'semana'
  return 'despues'
}
export const GRUPOS = [
  ['vencidas', '🔴 Vencidas'], ['hoy', '🟡 Hoy'], ['semana', '📅 Próximos 7 días'], ['despues', '⚪ Más adelante'], ['sin', '📝 Sin fecha'],
]

const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const CLAVES = [
  ['fabrica_nueva', ['fabrica nueva', 'bodega nueva', 'nueva fabrica', 'traslado', 'trasteo']],
  ['ninos', ['ninos', 'jacky', 'stephanie', 'steffi', 'examen', 'examenes', 'estudiar', 'estudios', 'semestrales']],
  ['gunter', ['gunter', 'gunther', 'salchicha', 'salchichas']],
  ['nuts', ['nuts', 'nueces', 'mr nuts']],
  ['fabrica', ['fabrica', 'taller', 'esqueleto', 'esqueleteria', 'espumado', 'tapizado']],
  ['cch', ['colegio', 'cch', 'junta']],
  ['personal', ['casa', 'personal', 'gym']],
  ['chester', ['chester', 'tienda', 'cliente', 'pedido']],
]

/* "Anotar rápido": lee proyecto, responsable y fecha de lo que se escribe.
   Ej: "Llamar proveedor de salchichas el viernes Juan Pablo" → Günter · viernes · Juan Pablo */
export function leerTexto(texto, personas = []) {
  let t = ' ' + texto + ' '
  let n = sinTildes(t)
  const out = { proyecto: null, responsable_id: null, fecha: null }

  for (const [k, palabras] of CLAVES) if (palabras.some(w => new RegExp(`\\b${w}\\b`).test(n))) { out.proyecto = k; break }

  const quitar = re => { const m = n.match(re); if (!m) return false; const i = m.index; t = t.slice(0, i) + ' ' + t.slice(i + m[0].length); n = sinTildes(t); return m }

  // Responsable: nombre completo o primer nombre, con o sin "para"
  const ordenadas = [...personas].sort((a, b) => b.nombre.length - a.nombre.length)
  for (const p of ordenadas) {
    const full = sinTildes(p.nombre), first = full.split(' ')[0]
    if (quitar(new RegExp(`\\s(?:para |a |con )?${full}\\b`)) || (first.length > 2 && quitar(new RegExp(`\\s(?:para |a |con )?${first}\\b`)))) { out.responsable_id = p.id; break }
  }

  // Fecha
  let m
  if (quitar(/\s(?:para )?pasado manana\b/)) out.fecha = sumarDias(2)
  else if (quitar(/\s(?:para )?manana\b/)) out.fecha = sumarDias(1)
  else if (quitar(/\s(?:para )?hoy\b/)) out.fecha = hoyKey()
  else if (quitar(/\s(?:para )?(?:la )?(?:proxima )?semana(?: que viene)?\b/)) out.fecha = sumarDias(7)
  else if ((m = quitar(/\s(?:el |para el |este )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/))) {
    const objetivo = DIAS.map(sinTildes).indexOf(m[1]), hoy = new Date().getDay()
    out.fecha = sumarDias(((objetivo - hoy + 7) % 7) || 7)
  } else if ((m = quitar(/\s(?:el |para el )?(\d{1,2})[/-](\d{1,2})\b/))) {
    const d = new Date(); let y = d.getFullYear(); const mm = Number(m[2]), dd = Number(m[1])
    if (mm < d.getMonth() + 1 || (mm === d.getMonth() + 1 && dd < d.getDate())) y++
    out.fecha = `${y}-${pad(mm)}-${pad(dd)}`
  }

  out.titulo = t.replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase())
  return out
}

export function linkPersona(token) {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://mrchester-produccion.vercel.app'
  return `${base}/t/${token}`
}

/* 🎤 Dictar: usa el reconocimiento de voz del navegador (Chrome, Safari).
   Devuelve una función para parar, o null si el navegador no lo permite. */
export function puedeDictar() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}
export function dictar({ alTexto, alTerminar, alError }) {
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
  if (!SR) return null
  const r = new SR()
  r.lang = 'es-CO'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1
  r.onresult = e => { let t = ''; for (const res of e.results) t += res[0].transcript; alTexto(t, e.results[e.results.length - 1].isFinal) }
  r.onerror = e => alError && alError(e.error)
  r.onend = () => alTerminar && alTerminar()
  try { r.start() } catch (e) { alError && alError('no-start'); return null }
  return () => { try { r.stop() } catch (e) {} }
}
