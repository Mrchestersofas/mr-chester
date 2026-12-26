/* Campus 360: colores de la marca, etapas del CRM, formatos y cálculo de propuestas */

export const NOCHE = '#0D1B4C'
export const ORBITA = '#16B8D6'
export const ORBITA_TXT = '#0B7C93'
export const ORBITA_SUAVE = '#E3F6FA'
export const PULSO = '#FF7A45'
export const SURFACE = '#F4F7FB'
export const INK_MUTED = '#4A5678'
export const LINE = '#DCE3F0'
export const MENTA = '#167A52'
export const ALERTA = '#D93A3A'

export const ETAPAS = [
  { k: 'nuevo', l: 'Nuevo', i: '🆕', c: '#5B6BC8' },
  { k: 'contactado', l: 'Contactado', i: '💬', c: '#0B7C93' },
  { k: 'reunion', l: 'Reunión o demo', i: '🖥️', c: '#7C5CD6' },
  { k: 'propuesta', l: 'Propuesta enviada', i: '📄', c: '#C77700' },
  { k: 'negociacion', l: 'Negociación', i: '🤝', c: '#D0532A' },
  { k: 'ganado', l: 'Cliente', i: '🎉', c: MENTA },
  { k: 'perdido', l: 'Perdido', i: '✖️', c: '#8A93AD' },
]
export const ABIERTAS = ['nuevo', 'contactado', 'reunion', 'propuesta', 'negociacion']
export const etapa = k => ETAPAS.find(e => e.k === k) || ETAPAS[0]

export const FUENTES = [
  { k: 'web', l: 'Página web', i: '🌐' },
  { k: 'referido', l: 'Referido', i: '🤝' },
  { k: 'feria', l: 'Feria o evento', i: '🎪' },
  { k: 'linkedin', l: 'LinkedIn', i: '💼' },
  { k: 'whatsapp', l: 'WhatsApp', i: '💚' },
  { k: 'otro', l: 'Otro', i: '📌' },
]
export const fuente = k => FUENTES.find(f => f.k === k) || FUENTES[FUENTES.length - 1]

export const PLANES = [
  { k: 'familias', l: 'Familias', d: 'Todo el mundo de padres' },
  { k: 'seguro', l: 'Seguro', d: 'Familias + Seguridad' },
  { k: 'campus', l: 'Campus 360', d: 'Familias + Seguridad + Comunidad' },
]
export const plan = k => PLANES.find(p => p.k === k) || PLANES[1]

export const ACTIVIDADES = [
  { k: 'llamada', l: 'Llamada', i: '📞' },
  { k: 'whatsapp', l: 'WhatsApp', i: '💚' },
  { k: 'correo', l: 'Correo', i: '✉️' },
  { k: 'reunion', l: 'Reunión', i: '🖥️' },
  { k: 'linkedin', l: 'LinkedIn', i: '💼' },
  { k: 'nota', l: 'Nota', i: '📝' },
]
export const actividad = k => ACTIVIDADES.find(a => a.k === k) || { k: 'sistema', l: 'Sistema', i: '⚙️' }

export const PASOS_IMPL = [
  ['contrato', '✍️ Contrato firmado'], ['kickoff', '🚀 Reunión de arranque'], ['datos', '🗂️ Datos del colegio cargados'],
  ['config', '⚙️ App configurada con logo y colores'], ['capacitacion', '🎓 Capacitación (1 semana)'], ['lanzamiento', '📣 Lanzamiento a las familias'], ['factura', '🧾 Primera factura'],
]

export const pesos = n => { const v = Math.round(Number(n || 0)); return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-CO') }
export const millones = n => { const v = Number(n || 0); return v >= 1e6 ? `$${(v / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : pesos(v) }
export const hoyISO = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10)
export const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const fechaCorta = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} ${MESES[m - 1]}` }
export const hace = iso => {
  const min = (Date.now() - new Date(iso).getTime()) / 6e4
  if (min < 60) return `hace ${Math.max(1, Math.round(min))} min`
  if (min < 1440) return `hace ${Math.round(min / 60)} h`
  const d = Math.round(min / 1440); return d === 1 ? 'ayer' : `hace ${d} días`
}
export const soloNumeros = t => String(t || '').replace(/\D/g, '')
export const linkWhatsApp = (tel, texto = '') => { let n = soloNumeros(tel); if (n.length === 10) n = '57' + n; return n ? `https://wa.me/${n}${texto ? '?text=' + encodeURIComponent(texto) : ''}` : '' }

// Valor mensual estimado según plan y estudiantes (o el fijo si no hay número de estudiantes)
export function valorEstimado(c, cfg) {
  if (c.valor_mensual) return Number(c.valor_mensual)
  const p = cfg?.planes?.[c.plan || cfg?.plan_defecto || 'seguro'] || 0
  return c.estudiantes ? c.estudiantes * p : Number(cfg?.fijo || 0)
}

export function mensaje(e) {
  const m = String(e?.message || e || '')
  if (m.startsWith('acceso')) return 'Usuario o PIN incorrecto.'
  if (m.includes('sesion_erp')) return 'Para crear el primer administrador abre esta página con tu sesión del ERP de Mr. Chester abierta.'
  return m.replace(/^.*?:\s*/, '') || 'Algo salió mal. Intenta de nuevo.'
}
