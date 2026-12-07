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

const ARDILLA = SITIO + '/nuts-ardilla.jpg'
const LETRA_PEQUENA = [
  'Precios en pesos colombianos. Aceptamos casi todo, menos pago en nueces.',
  'Tostamos en pequeños lotes: confirma con tiempo y la ardilla separa tu fecha.',
  'Advertencia: produce el síndrome de "solo una más". No nos hacemos responsables.',
  'Si las vas a regalar, cómprate una para ti. Nadie quiere ver a alguien triste en la oficina.',
]
const p = (txt, extra = '') => `<p style="margin:0;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.texto};${extra}">${txt}</p>`

function marco(cuerpo, pie = true) {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Mr Nuts</title></head>
<body style="margin:0;padding:0;background:${C.crema};">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${C.crema};padding:24px 12px;"><tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;">
  ${cuerpo}
  ${pie ? `<tr><td style="padding:6px 28px 26px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.arena};border-radius:16px;"><tr>
      <td width="70" style="padding:14px 0 14px 16px;"><img src="${ARDILLA}" width="54" alt="" style="display:block;border-radius:12px;"></td>
      <td style="padding:14px 16px;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:${C.texto};"><b>Dato de la ardilla:</b> nuestras nueces se tuestan y caramelizan a mano, en pequeños lotes, para que lleguen crujiendo. Lo de "solo una más" va por tu cuenta. 😏</td>
    </tr></table>
  </td></tr>` : ''}
  <tr><td style="background:${C.cafe};padding:20px 24px;text-align:center;">
    <p style="margin:0;font-family:Georgia,serif;font-size:16px;color:#ffffff;">Con cariño (y canela),</p>
    <p style="margin:4px 0 0;font-family:Georgia,serif;font-size:16px;color:#ffffff;">la ardilla y el equipo de Mr Nuts 🐿️</p>
    <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:12px;"><a href="${WEB}" style="color:${C.dorado};text-decoration:none;font-weight:700;">mrnuts.com.co</a> &nbsp;·&nbsp; <a href="${IG}" style="color:${C.dorado};text-decoration:none;font-weight:700;">@mr.nutscol</a></p>
  </td></tr>
</table></td></tr></table>
</body></html>`
}

function boton(c, texto) {
  const asunto = encodeURIComponent(`¡La quiero! Cotización ${c.numero}`)
  const cuerpo = encodeURIComponent(`Hola ardilla 🐿️, confirmo la cotización ${c.numero}. `)
  return `<a href="mailto:${COPIA}?subject=${asunto}&body=${cuerpo}" style="display:inline-block;background:${C.dorado};color:${C.cafe};text-decoration:none;font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-size:18px;padding:16px 34px;border-radius:999px;">${texto}</a>`
}

function html(c) {
  const primer = esc((c.cliente?.nombre || '').trim().split(' ')[0])
  const fotos = c.fotos || {}
  const sub = (c.items || []).reduce((s, it) => s + it.precio * it.cantidad, 0)
  const fila = it => {
    const f = it.producto_id && fotos[it.producto_id]
    return `
    <tr>
      <td width="60" style="padding:10px 0;vertical-align:top;">${f ? `<img src="${esc(f)}" width="52" height="52" alt="" style="display:block;width:52px;height:52px;border-radius:14px;object-fit:cover;">` : `<div style="width:52px;height:52px;border-radius:14px;background:${C.dorado};text-align:center;line-height:52px;font-size:26px;">🥜</div>`}</td>
      <td style="padding:10px 8px;font-family:Arial,sans-serif;font-size:15px;line-height:1.4;color:${C.texto};vertical-align:top;"><b>${Number(it.cantidad)} ×</b> ${esc(it.nombre)}${it.detalle ? `<br><span style="color:${C.suave};font-size:13px;">${esc(it.detalle)}</span>` : ''}${it.cantidad > 1 ? `<br><span style="color:${C.suave};font-size:13px;">${pesos(it.precio)} c/u</span>` : ''}</td>
      <td style="padding:10px 0;font-family:Arial,sans-serif;font-size:15px;color:${C.texto};text-align:right;white-space:nowrap;vertical-align:top;">${pesos(it.precio * it.cantidad)}</td>
    </tr>`
  }
  return marco(`
  <tr><td style="background:${C.cafe};padding:24px 24px 0;text-align:center;">
    <img src="${LOGO}" alt="Mr Nuts" width="110" style="display:block;margin:0 auto 18px;border-radius:12px;max-width:110px;">
  </td></tr>
  <tr><td style="background:${C.cafe};text-align:center;padding:0 24px 30px;">
    <div style="display:inline-block;background:${C.dorado};color:${C.cafe};font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-size:34px;letter-spacing:1px;padding:10px 26px;border-radius:999px;">¡CRUNCH TIME!</div>
    <h1 style="margin:20px 0 0;color:#ffffff;font-family:Georgia,serif;font-weight:normal;font-size:27px;line-height:1.3;">${primer ? primer + ', la' : 'La'} ardilla ya<br>hizo las cuentas 🐿️🧮</h1>
  </td></tr>

  <tr><td style="padding:26px 28px 6px;">
    ${p(`Hola${primer ? ' ' + primer : ''} 👋`)}
    ${p(`Nos pediste una cotización y la ardilla se puso seria (duró 5 minutos, es un récord). Aquí está, con todo el crunch incluido.`, 'margin-top:10px;')}
    ${c.empresa ? p(`Regalar Mr Nuts en <b>${esc(c.empresa)}</b> es de esas decisiones que nadie discute. En serio: nunca nos han devuelto una caja. 🎁`, 'margin-top:10px;') : ''}
  </td></tr>

  <tr><td style="padding:16px 28px 6px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.arena};border-radius:18px;"><tr><td style="padding:16px 18px;text-align:center;">
      <div style="font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">TU COTIZACIÓN</div>
      <div style="font-family:Georgia,serif;font-size:34px;color:${C.cafe};margin-top:2px;">${esc(c.numero)}</div>
    </td></tr></table>
  </td></tr>

  <tr><td style="padding:18px 28px 4px;">
    <p style="margin:0 0 4px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">LO QUE VA EN LA BOLSA 🛍️</p>
    <table width="100%" cellpadding="0" cellspacing="0">${(c.items || []).map(fila).join('')}
      ${Number(c.descuento) > 0 ? `
      <tr><td colspan="2" style="padding:8px 0 2px;border-top:2px solid ${C.arena};font-family:Arial,sans-serif;font-size:14px;color:${C.suave};">Subtotal</td><td style="padding:8px 0 2px;border-top:2px solid ${C.arena};font-family:Arial,sans-serif;font-size:14px;color:${C.suave};text-align:right;">${pesos(sub)}</td></tr>
      <tr><td colspan="2" style="padding:2px 0;font-family:Arial,sans-serif;font-size:15px;color:#1F6B3F;">🎁 Descuento de la ardilla</td><td style="padding:2px 0;font-family:Arial,sans-serif;font-size:15px;color:#1F6B3F;text-align:right;font-weight:700;">−${pesos(c.descuento)}</td></tr>` : ''}
    </table>
  </td></tr>

  <tr><td style="padding:12px 28px 6px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.cafe};border-radius:18px;"><tr>
      <td style="padding:18px 20px;font-family:Arial,sans-serif;font-size:14px;letter-spacing:3px;font-weight:700;color:${C.dorado};">TOTAL</td>
      <td style="padding:18px 20px;font-family:Georgia,serif;font-size:30px;color:#ffffff;text-align:right;white-space:nowrap;">${pesos(c.total)}</td>
    </tr></table>
  </td></tr>

  <tr><td style="padding:12px 28px 4px;">
    ${p(`⏳ Válida hasta el <b>${fecha(venceEl(c))}</b>. Después de esa fecha la ardilla se pone nerviosa… y los precios también.`, 'font-size:15px;text-align:center;')}
  </td></tr>

  ${c.observaciones ? `<tr><td style="padding:14px 28px 4px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:2px solid ${C.arena};border-radius:16px;"><tr><td style="padding:14px 18px;">
      <p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">LO QUE ACORDAMOS 📝</p>
      ${p(esc(c.observaciones).replace(/\n/g, '<br>'), 'font-size:15px;')}
    </td></tr></table>
  </td></tr>` : ''}

  <tr><td style="padding:14px 28px 4px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.arena};border-radius:16px;border:2px dashed ${C.dorado};"><tr><td style="padding:16px 20px;">
      <p style="margin:0 0 10px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">LA LETRA PEQUEÑA DE LA ARDILLA 🐿️</p>
      ${LETRA_PEQUENA.map((t, i) => `<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:${C.texto};"><b style="color:${C.cafe};">${i + 1}.</b> ${t}</p>`).join('')}
    </td></tr></table>
  </td></tr>

  <tr><td style="padding:22px 28px 8px;text-align:center;">
    <div style="font-size:40px;line-height:1;">🐿️🥜✨</div>
    <p style="margin:10px 0 16px;font-family:Georgia,serif;font-size:22px;line-height:1.3;color:${C.cafe};">¿Le damos crunch a este pedido?</p>
    ${boton(c, '¡La quiero! 🐿️')}
    ${p(`O responde este correo y cuéntanos qué ajustamos: cantidades, empaque, tarjetas, fecha… la ardilla es flexible (menos con el precio de las macadamias).`, 'font-size:13px;color:' + C.suave + ';margin-top:14px;')}
  </td></tr>`)
}

function htmlSeguimiento(c, mensaje) {
  const items = (c.items || []).map(it => `${Number(it.cantidad)} × ${esc(it.nombre)}`).join(' · ')
  return marco(`
  <tr><td style="background:${C.cafe};padding:22px 24px;text-align:center;">
    <img src="${ARDILLA}" alt="" width="64" style="display:block;margin:0 auto 10px;border-radius:12px;">
    <div style="display:inline-block;background:${C.dorado};color:${C.cafe};font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-size:22px;padding:8px 22px;border-radius:999px;">TOC, TOC… ¡LA ARDILLA! 🐿️</div>
  </td></tr>
  <tr><td style="padding:26px 28px 6px;">
    ${p(esc(mensaje).replace(/\n/g, '<br>'), 'font-size:17px;line-height:1.7;')}
  </td></tr>
  <tr><td style="padding:14px 28px 6px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.arena};border-radius:16px;"><tr><td style="padding:16px 18px;font-family:Arial,sans-serif;color:${C.texto};">
      <div style="font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">TU COTIZACIÓN ${esc(c.numero)}</div>
      <div style="font-size:14px;margin-top:6px;">${items}</div>
      <div style="font-size:15px;margin-top:8px;">Total: <b style="color:${C.cafe};">${pesos(c.total)}</b> · válida hasta el ${fecha(venceEl(c))}</div>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:20px 28px 8px;text-align:center;">${boton(c, '¡La quiero! 🐿️')}</td></tr>`)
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
