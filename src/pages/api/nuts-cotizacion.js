// Archivo: src/pages/api/nuts-cotizacion.js
// Mr. Nuts: envía la cotización al cliente por correo (con copia a Joseph), o un mensaje de seguimiento.
// La función nuts_cot_correo exige usuario + PIN de la tienda o admin, así nadie puede usar esta ruta
// para mandar correos a cualquiera: solo sale a la dirección guardada en la cotización.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'

const resend = new Resend(process.env.RESEND_API_KEY)
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

const FROM = process.env.NUTS_FROM || 'Mr Nuts <hola@envios.mrchester.com.co>'
const COPIA = 'josephtoledo@gmail.com'
const SITIO = 'https://mrchester-produccion.vercel.app'
const LOGO = SITIO + '/nuts-logo.jpg'
const IG = 'https://www.instagram.com/mr.nutscol'
const WEB = 'https://www.mrnuts.com.co'
const C = { cafe: '#663D1F', crema: '#F6EFE6', arena: '#FBF4EA', dorado: '#E8A23A', texto: '#3B2414', suave: '#8A6F5A' }
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
const hoyBogota = d => new Date(d.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10)
const fecha = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MES[m - 1]} de ${y}` }
function venceEl(c) {
  const b = new Date(hoyBogota(new Date(c.created_at || Date.now())) + 'T12:00:00Z')
  b.setUTCDate(b.getUTCDate() + Number(c.vigencia_dias || 8))
  return b.toISOString().slice(0, 10)
}

function marco(cuerpo) {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Mr Nuts</title></head>
<body style="margin:0;padding:0;background:${C.crema};">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${C.crema};padding:24px 12px;"><tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;">
  <tr><td style="background:${C.cafe};padding:24px;text-align:center;">
    <img src="${LOGO}" alt="Mr Nuts" width="110" style="display:block;margin:0 auto;border-radius:12px;max-width:110px;">
  </td></tr>
  ${cuerpo}
  <tr><td style="background:${C.cafe};padding:20px 24px;text-align:center;">
    <p style="margin:0;font-family:Georgia,serif;font-size:15px;color:#ffffff;">Mr Nuts · Fresh roasted nuts 🐿️</p>
    <p style="margin:8px 0 0;font-family:Arial,sans-serif;font-size:12px;"><a href="${WEB}" style="color:${C.dorado};text-decoration:none;font-weight:700;">mrnuts.com.co</a> &nbsp;·&nbsp; <a href="${IG}" style="color:${C.dorado};text-decoration:none;font-weight:700;">@mr.nutscol</a></p>
  </td></tr>
</table></td></tr></table>
</body></html>`
}

function html(c) {
  const primer = esc((c.cliente?.nombre || '').trim().split(' ')[0])
  const td = `padding:12px 0;border-bottom:1px solid ${C.arena};font-family:Arial,sans-serif;font-size:15px;color:${C.texto};`
  const filas = (c.items || []).map(it => `
    <tr>
      <td style="${td}"><b>${Number(it.cantidad)} ×</b> ${esc(it.nombre)}${it.detalle ? `<br><span style="color:${C.suave};font-size:13px;">${esc(it.detalle)}</span>` : ''}${it.cantidad > 1 ? `<br><span style="color:${C.suave};font-size:13px;">${pesos(it.precio)} c/u</span>` : ''}</td>
      <td style="${td}text-align:right;vertical-align:top;white-space:nowrap;">${pesos(it.precio * it.cantidad)}</td>
    </tr>`).join('')
  const sub = (c.items || []).reduce((s, it) => s + it.precio * it.cantidad, 0)
  return marco(`
  <tr><td style="padding:28px 28px 8px;">
    <p style="margin:0;font-family:Arial,sans-serif;font-size:17px;color:${C.texto};">Hola${primer ? ' ' + primer : ''} 👋</p>
    <p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.texto};">Gracias por pensar en Mr Nuts${c.empresa ? ` para <b>${esc(c.empresa)}</b>` : ''}. Esta es la cotización que preparamos para ti: nueces tostadas y caramelizadas a mano, en pequeños lotes.</p>
  </td></tr>
  <tr><td style="padding:12px 28px;">
    <div style="background:${C.cafe};border-radius:16px;padding:16px;text-align:center;">
      <div style="font-family:Arial,sans-serif;font-size:11px;letter-spacing:3px;color:${C.dorado};font-weight:700;">COTIZACIÓN</div>
      <div style="font-family:Georgia,serif;font-size:30px;color:#ffffff;margin-top:4px;">${esc(c.numero)}</div>
    </div>
  </td></tr>
  <tr><td style="padding:8px 28px;">
    <table width="100%" cellpadding="0" cellspacing="0">${filas}
      ${Number(c.descuento) > 0 ? `
      <tr><td style="${td}color:${C.suave};">Subtotal</td><td style="${td}text-align:right;">${pesos(sub)}</td></tr>
      <tr><td style="${td}color:#1F6B3F;">Descuento</td><td style="${td}text-align:right;color:#1F6B3F;font-weight:700;">−${pesos(c.descuento)}</td></tr>` : ''}
      <tr><td style="padding:14px 0 0;font-family:Arial,sans-serif;font-size:17px;font-weight:700;color:${C.cafe};">Total</td>
          <td style="padding:14px 0 0;font-family:Georgia,serif;font-size:24px;font-weight:700;color:${C.cafe};text-align:right;">${pesos(c.total)}</td></tr>
    </table>
    <p style="margin:6px 0 0;font-family:Arial,sans-serif;font-size:12px;color:${C.suave};text-align:right;">Precios en pesos colombianos</p>
  </td></tr>
  <tr><td style="padding:14px 28px;">
    <div style="background:${C.arena};border:2px dashed ${C.dorado};border-radius:16px;padding:14px;text-align:center;font-family:Arial,sans-serif;font-size:15px;color:${C.texto};">⏳ Válida hasta el <b>${fecha(venceEl(c))}</b></div>
  </td></tr>
  ${c.observaciones ? `<tr><td style="padding:4px 28px 10px;"><p style="margin:0 0 4px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;font-weight:700;color:${C.suave};">OBSERVACIONES</p><p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:${C.texto};">${esc(c.observaciones).replace(/\n/g, '<br>')}</p></td></tr>` : ''}
  <tr><td style="padding:10px 28px 28px;text-align:center;">
    <p style="margin:0 0 12px;font-family:Arial,sans-serif;font-size:15px;color:${C.texto};">¿La confirmamos o ajustamos algo? Responde este correo y la ardilla se pone manos a la obra. 🐿️</p>
  </td></tr>`)
}

function htmlSeguimiento(c, mensaje) {
  const items = (c.items || []).map(it => `${Number(it.cantidad)} × ${esc(it.nombre)}`).join(' · ')
  return marco(`
  <tr><td style="padding:28px;">
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:16px;line-height:1.7;color:${C.texto};">${esc(mensaje).replace(/\n/g, '<br>')}</p>
    <div style="background:${C.arena};border-radius:16px;padding:16px;font-family:Arial,sans-serif;color:${C.texto};">
      <div style="font-size:11px;letter-spacing:2px;font-weight:700;color:${C.suave};">TU COTIZACIÓN ${esc(c.numero)}</div>
      <div style="font-size:14px;margin-top:6px;">${items}</div>
      <div style="font-size:14px;margin-top:6px;">Total: <b>${pesos(c.total)}</b> · válida hasta el ${fecha(venceEl(c))}</div>
    </div>
  </td></tr>`)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const { u, k, id, seguimiento } = req.body || {}
  if (!u || !k || !id) return res.status(400).json({ ok: false, error: 'Sin datos' })

  const { data: c, error } = await supabase.rpc('nuts_cot_correo', { p_usuario: u, p_pin: k, p_id: id })
  if (error || !c) return res.status(200).json({ ok: false, error: 'No autorizado' })

  const cuerpo = seguimiento ? htmlSeguimiento(c, String(seguimiento).slice(0, 2000)) : html(c)
  const subject = seguimiento ? `Tu cotización ${c.numero} · Mr Nuts 🐿️` : `Cotización ${c.numero} · Mr Nuts 🐿️`
  async function enviar(to, subj) {
    try {
      const { error: e } = await resend.emails.send({ from: FROM, to: [to], reply_to: COPIA, subject: subj, html: cuerpo })
      return e ? { ok: false, error: e.message || String(e) } : { ok: true }
    } catch (e) { return { ok: false, error: e.message } }
  }

  let cliente_ok = false, err = null
  if (c.cliente?.email) { const r = await enviar(c.cliente.email, subject); cliente_ok = r.ok; err = r.error || null }
  else err = 'El cliente no tiene correo.'
  const copia = seguimiento ? { ok: false } : await enviar(COPIA, `[Copia] ${subject} · ${c.cliente?.nombre || ''}`)
  return res.status(200).json({ ok: cliente_ok, cliente_ok, copia_ok: copia.ok, error: err })
}
