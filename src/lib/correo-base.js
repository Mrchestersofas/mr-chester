// Plantilla de correo de Mr. Chester · NUEVA IMAGEN 2027 (verde inglés, crema y lima)
// "British by design. Rebel by nature." — todos los correos al cliente salen de aquí.
import { MARCA } from './marca'

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const primerNombre = n => { const x = String(n || '').trim().split(/\s+/)[0] || ''; return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() }
export const URL_SEGUIMIENTO = MARCA.seguimiento
export const WHATSAPP = MARCA.whatsapp
export const TEMAS = { entrega: 'Fecha o día de entrega', pagos: 'Pagos y saldo', direccion: 'Cambio de dirección o datos', garantia: 'Garantía o arreglo', otro: 'Otro tema' }

const { verde: V, crema: C, lima: L, negro: N, tintaSuave: T, linea: LN } = MARCA.color
const F = MARCA.fuenteCorreo

// Texto normal
export const parrafo = t => `<p style="margin:0 0 18px;color:#2A2A2A;font-size:16px;line-height:1.6;font-family:${F};">${t}</p>`

// Botón verde con flecha lima
export function boton(href, texto) {
  return `<table cellpadding="0" cellspacing="0" role="presentation" style="margin:6px 0 24px;"><tr><td style="background:${V};border-radius:999px;"><a href="${href}" style="display:inline-block;padding:15px 26px;color:${C};font-weight:800;font-size:16px;text-decoration:none;font-family:${F};">${texto} <span style="color:${L};">&rarr;</span></a></td></tr></table>`
}

// Tarjeta con filas (etiqueta, valor) y total opcional
export function tarjeta(titulo, filas, total) {
  const fila = ([k, v], fuerte) => `<tr><td style="padding:10px 0;border-top:1px solid ${LN};font-family:${F};font-size:${fuerte ? 16 : 14}px;color:${fuerte ? N : T};font-weight:${fuerte ? 800 : 400};">${k}</td><td align="right" style="padding:10px 0;border-top:1px solid ${LN};font-family:${F};font-size:${fuerte ? 20 : 14}px;color:${N};font-weight:${fuerte ? 900 : 700};">${v}</td></tr>`
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:2px solid ${V};border-radius:16px;margin:0 0 22px;"><tr><td style="padding:18px 20px 8px;">
    <p style="margin:0 0 8px;font-family:${F};font-weight:800;font-size:13px;letter-spacing:2.6px;color:${V};">${titulo}</p>
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">${filas.filter(Boolean).map(f => fila(f)).join('')}${total ? fila(total, true) : ''}</table>
  </td></tr></table>`
}

// Bloque verde destacado (ej. "ABONO RECIBIDO · $2.400.000")
export function destacado(etiqueta, grande, texto) {
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 22px;"><tr><td style="background:${V};border-radius:16px;padding:22px 24px;">
    <p style="margin:0;font-family:${F};font-weight:800;font-size:12px;letter-spacing:2.4px;color:${L};">${etiqueta}</p>
    <p style="margin:6px 0 0;font-family:${F};font-weight:900;font-size:32px;letter-spacing:-0.5px;color:${C};">${grande}</p>
    ${texto ? `<p style="margin:6px 0 0;font-family:${F};font-size:14px;line-height:1.5;color:${C};">${texto}</p>` : ''}
  </td></tr></table>`
}

// Lista con numeritos lima
export function lista(titulo, items) {
  return `${titulo ? `<p style="margin:0 0 10px;font-family:${F};font-weight:800;font-size:16px;color:${N};">${titulo}</p>` : ''}<table cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 22px;">${items.filter(Boolean).map((t, i) => `<tr><td valign="top" style="padding:3px 10px 7px 0;"><div style="width:22px;height:22px;line-height:22px;border-radius:50%;background:${L};text-align:center;font-family:${F};font-weight:900;font-size:12px;color:${N};">${i + 1}</div></td><td style="padding:3px 0 7px;font-family:${F};font-size:15px;line-height:1.5;color:#2A2A2A;">${t}</td></tr>`).join('')}</table>`
}

// Ruta del pedido: pasos [['Confirmado'], ...] y el índice del paso actual
export function ruta(pasos, actual) {
  const w = Math.floor(100 / pasos.length)
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 22px;"><tr>${pasos.map((p, i) => {
    const hecho = i < actual, ahora = i === actual
    const bg = hecho ? V : ahora ? L : LN
    const col = hecho ? C : N
    return `<td align="center" valign="top" style="width:${w}%;"><div style="width:32px;height:32px;line-height:32px;border-radius:50%;margin:0 auto;background:${bg};color:${col};font-family:${F};font-weight:900;font-size:14px;">${hecho ? '&#10003;' : i + 1}</div><div style="margin-top:7px;font-family:${F};font-size:11px;line-height:1.3;font-weight:${ahora ? 800 : 600};color:${hecho || ahora ? N : T};">${p}</div></td>`
  }).join('')}</tr></table>`
}

// Nota en crema (P.D. o avisos)
export function nota(html, etiqueta) {
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 22px;"><tr><td style="background:${C};border-radius:14px;padding:16px 18px;font-family:${F};font-size:15px;line-height:1.55;color:${N};">${etiqueta ? `<b>${etiqueta}</b> ` : ''}${html}</td></tr></table>`
}
export const pd = t => nota(t, 'P.D.:')

// Plantilla completa.
// eyebrow: línea pequeña lima (ej. "PEDIDO MC-162 · CONFIRMADO")
// titulo: titular grande (se puede usar <br>); subtitulo: frase debajo
// cuerpo: HTML del contenido; posdata: texto de la P.D. (opcional)
// firma: 'cariño' (por defecto), 'rebelde' o un texto propio
export function correoMarca({ eyebrow = '', titulo = '', subtitulo = '', cuerpo = '', posdata = '', firma = 'cariño', pie = '' }) {
  const despedida = firma === 'rebelde' ? 'Con cariño (y un poquito de rebeldía),' : firma === 'cariño' ? 'Con cariño,' : firma
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Mr. Chester</title>
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;700;800;900&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background-color:#E9E4D9;">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#E9E4D9;padding:32px 12px;"><tr><td align="center">
<table width="620" cellpadding="0" cellspacing="0" role="presentation" style="max-width:620px;width:100%;background:#FFFFFF;border-radius:20px;overflow:hidden;">
  <tr><td style="background:${V};padding:32px 30px 26px;text-align:center;">
    <p style="margin:0;font-family:${F};font-weight:900;font-size:36px;letter-spacing:-1px;line-height:1;color:${C};">MR. CHESTER<span style="color:${L};">.</span></p>
    <p style="margin:10px 0 0;font-family:${F};font-weight:700;font-size:10px;letter-spacing:4px;color:${C};">THE SOFA COMPANY</p>
  </td></tr>
  ${titulo ? `<tr><td style="background:${V};padding:22px 34px 40px;border-top:1px solid #2E5045;">
    ${eyebrow ? `<p style="margin:0;font-family:${F};font-weight:800;font-size:12px;letter-spacing:2.8px;color:${L};">${eyebrow}</p>` : ''}
    <h1 style="margin:12px 0 0;font-family:${F};font-weight:900;font-size:42px;line-height:1;letter-spacing:-1.5px;color:${C};">${titulo}</h1>
    ${subtitulo ? `<p style="margin:14px 0 0;font-family:${F};font-size:17px;line-height:1.45;color:${C};">${subtitulo}</p>` : ''}
  </td></tr>` : ''}
  <tr><td style="padding:32px 34px 6px;">
    ${cuerpo}
    ${posdata ? pd(posdata) : ''}
    <p style="margin:6px 0 26px;font-family:${F};font-size:16px;line-height:1.5;color:${N};">${despedida}<br><b>El equipo de Mr. Chester</b></p>
  </td></tr>
  <tr><td style="background:${N};padding:24px 30px;text-align:center;">
    <p style="margin:0;font-family:${F};font-weight:800;font-size:11px;letter-spacing:3px;color:${C};">BRITISH BY DESIGN. <span style="color:${L};">REBEL BY NATURE.</span></p>
    <p style="margin:10px 0 0;font-family:${F};font-size:12px;line-height:1.6;color:#A9A9A3;">Sofás Chesterfield hechos a mano en Bogotá<br>Tienda 85: Cra 19A #85-69 · seguimiento.mrchester.com.co · @mrchestersofas</p>
    ${pie ? `<p style="margin:10px 0 0;font-family:${F};font-size:11px;line-height:1.5;color:#7A7A74;">${pie}</p>` : ''}
  </td></tr>
</table></td></tr></table></body></html>`
}

// Compatibilidad: los correos que ya usaban correoBase({ titulo, cuerpo }) salen con la nueva imagen.
// Aquí el "titulo" es un saludo corto (ej. "Hola, Andrea:"), así que va dentro del cuerpo.
export function correoBase({ titulo, cuerpo, firma }) {
  const saludo = titulo ? `<p style="margin:0 0 18px;font-family:${F};font-weight:800;font-size:18px;color:${N};">${titulo}</p>` : ''
  return correoMarca({ cuerpo: saludo + cuerpo, firma: firma || 'cariño' })
}

// Verifica la sesión del ERP. Devuelve el cliente de Supabase con esa sesión, o null.
export async function sesionERP(req, createClient) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) return null
  return supabase
}
