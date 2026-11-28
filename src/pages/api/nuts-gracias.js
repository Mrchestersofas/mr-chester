// Archivo: src/pages/api/nuts-gracias.js
// Mr. Nuts: correo de agradecimiento apenas el cliente compra en el POS (solo si dejó su correo).
// Tono con humor: "términos y condiciones de la ardilla" + bono del 5% si sube una foto comiendo y etiqueta @mr.nutscol.
// La función nuts_reclamar_correo exige usuario + PIN de la tienda y entrega cada venta una sola vez,
// así nadie puede usar esta ruta para mandar correos a cualquiera.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'

const resend = new Resend(process.env.RESEND_API_KEY)
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

const FROM = process.env.NUTS_FROM || 'Mr Nuts <hola@envios.mrchester.com.co>'
const SITIO = 'https://mrchester-produccion.vercel.app'
const LOGO = SITIO + '/nuts-logo.jpg'
const ARDILLA = SITIO + '/nuts-ardilla.jpg'
const IG = 'https://www.instagram.com/mr.nutscol'
const WEB = 'https://www.mrnuts.com.co'
const C = { cafe: '#663D1F', crema: '#F6EFE6', arena: '#FBF4EA', dorado: '#E8A23A', texto: '#3B2414', suave: '#8A6F5A' }

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')

const TERMINOS = [
  'Prohibido decir "solo una más". Nadie lo cumple.',
  'Si las compartes, que sea con alguien que se lo merezca.',
  'Esconderlas en la alacena no funciona. Ya lo intentamos.',
  'Si se acaban, ya sabes dónde estamos.',
]

function correo({ nombre, items, total, descuento, compras }) {
  const primer = esc((nombre || '').trim().split(' ')[0])
  const volvio = Number(compras) > 1
  const intro = volvio
    ? 'Otra vez por aquí. Ya eres oficialmente parte de la familia (y de la adicción). 🤝 Por si se te olvidaron, te recordamos los términos y condiciones de la ardilla:'
    : 'Al comprar estas nueces aceptaste, sin leer, los términos y condiciones de la ardilla. Aquí van, por si acaso. 👇'
  const fila = x => `
    <tr>
      <td width="56" style="padding:8px 0;">${x.foto ? `<img src="${esc(x.foto)}" width="48" height="48" alt="" style="display:block;width:48px;height:48px;border-radius:12px;object-fit:cover;">` : `<div style="width:48px;height:48px;border-radius:12px;background:${C.dorado};text-align:center;line-height:48px;font-size:24px;">🥜</div>`}</td>
      <td style="padding:8px 8px;font-family:Arial,sans-serif;font-size:15px;color:${C.texto};"><b>${Number(x.cant)} ×</b> ${esc(x.nombre)}</td>
      <td style="padding:8px 0;font-family:Arial,sans-serif;font-size:15px;color:${C.texto};text-align:right;white-space:nowrap;">${pesos(x.precio * x.cant)}</td>
    </tr>`
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Mr Nuts</title></head>
<body style="margin:0;padding:0;background:${C.crema};">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${C.crema};padding:24px 12px;"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;">

  <tr><td style="background:${C.cafe};padding:22px 24px 0;text-align:center;">
    <img src="${LOGO}" alt="Mr Nuts" width="120" style="display:block;margin:0 auto 18px;border-radius:12px;max-width:120px;">
  </td></tr>
  <tr><td style="background:${C.cafe};text-align:center;padding:0 24px 30px;">
    <div style="display:inline-block;background:${C.dorado};color:${C.cafe};font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-size:44px;letter-spacing:1px;padding:10px 28px;border-radius:999px;">¡CRUNCH!</div>
    <h1 style="margin:20px 0 0;color:#ffffff;font-family:Georgia,serif;font-weight:normal;font-size:28px;line-height:1.25;">${primer ? primer + ', bienvenid@ al' : 'Bienvenid@ al'}<br>club del crunch</h1>
  </td></tr>

  <tr><td style="padding:26px 28px 10px;">
    <p style="margin:0;font-family:Arial,sans-serif;font-size:17px;line-height:1.6;color:${C.texto};">Hola${primer ? ' ' + primer : ''} 👋</p>
    <p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:17px;line-height:1.6;color:${C.texto};">${intro}</p>
  </td></tr>

  <tr><td style="padding:8px 28px 4px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.arena};border-radius:16px;border:2px dashed ${C.dorado};">
      <tr><td style="padding:18px 20px;">
        <p style="margin:0 0 10px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">TÉRMINOS Y CONDICIONES DE LA ARDILLA 🐿️</p>
        ${TERMINOS.map((t, i) => `<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:${C.texto};"><b style="color:${C.cafe};">${i + 1}.</b> ${t}</p>`).join('')}
      </td></tr>
    </table>
  </td></tr>

  <tr><td style="padding:22px 28px 6px;">
    <p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.suave};">LA EVIDENCIA 🧾</p>
    <table width="100%" cellpadding="0" cellspacing="0">${(items || []).map(fila).join('')}
      ${Number(descuento) > 0 ? `<tr><td colspan="2" style="padding:6px 0;font-family:Arial,sans-serif;font-size:15px;color:#1F6B3F;">📸 Bono foto (5%)</td><td style="padding:6px 0;font-family:Arial,sans-serif;font-size:15px;color:#1F6B3F;text-align:right;">−${pesos(descuento)}</td></tr>` : ''}
      <tr><td colspan="2" style="padding:12px 0 0;border-top:2px solid ${C.arena};font-family:Arial,sans-serif;font-size:17px;font-weight:700;color:${C.cafe};">Total</td>
          <td style="padding:12px 0 0;border-top:2px solid ${C.arena};font-family:Arial,sans-serif;font-size:17px;font-weight:700;color:${C.cafe};text-align:right;">${pesos(total)}</td></tr>
    </table>
  </td></tr>

  <tr><td style="padding:24px 28px 8px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.cafe};border-radius:20px;">
      <tr><td style="padding:24px 22px;text-align:center;">
        <div style="font-size:40px;line-height:1;">📸🥜😋</div>
        <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:12px;letter-spacing:3px;font-weight:700;color:${C.dorado};">RETO DEL CRUNCH</p>
        <p style="margin:8px 0 0;font-family:Georgia,serif;font-size:24px;line-height:1.3;color:#ffffff;">Tómate una foto comiendo<br>tus Mr Nuts</p>
        <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#F1E6D8;">Súbela a tus historias, etiquétanos en <b style="color:#ffffff;">@mr.nutscol</b> y en tu próxima compra te damos:</p>
        <div style="display:inline-block;margin:16px 0 0;background:#ffffff;border:3px dashed ${C.dorado};border-radius:16px;padding:12px 26px;">
          <div style="font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-size:40px;line-height:1;color:${C.cafe};">5% OFF</div>
          <div style="font-family:Arial,sans-serif;font-size:12px;color:${C.suave};margin-top:4px;">muestra tu historia en la tienda</div>
        </div>
        <div style="margin-top:20px;"><a href="${IG}" style="display:inline-block;background:${C.dorado};color:${C.cafe};text-decoration:none;font-family:Arial,sans-serif;font-weight:700;font-size:16px;padding:14px 28px;border-radius:999px;">Abrir Instagram</a></div>
        <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#C9A07A;">Bonus: si sales con cara de "solo una más", mejor. 😏</p>
      </td></tr>
    </table>
  </td></tr>

  <tr><td style="padding:18px 28px 28px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.arena};border-radius:16px;"><tr>
      <td width="70" style="padding:14px 0 14px 16px;"><img src="${ARDILLA}" width="54" alt="" style="display:block;border-radius:12px;"></td>
      <td style="padding:14px 16px;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:${C.texto};"><b>Tip de la ardilla:</b> guárdalas bien tapadas, lejos del calor y la humedad, para que sigan crujiendo… si es que sobran. 😏</td>
    </tr></table>
  </td></tr>

  <tr><td style="background:${C.cafe};padding:20px 24px;text-align:center;">
    <p style="margin:0;font-family:Georgia,serif;font-size:16px;color:#ffffff;">Con cariño (y canela),</p>
    <p style="margin:4px 0 0;font-family:Georgia,serif;font-size:16px;color:#ffffff;">la ardilla y el equipo de Mr Nuts 🐿️</p>
    <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:12px;"><a href="${WEB}" style="color:${C.dorado};text-decoration:none;font-weight:700;">mrnuts.com.co</a></p>
  </td></tr>

</table></td></tr></table>
</body></html>`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const { u, k, venta } = req.body || {}
  if (!u || !k || !venta) return res.status(400).json({ ok: false })

  const { data, error } = await supabase.rpc('nuts_reclamar_correo', { p_usuario: u, p_pin: k, p_venta: venta })
  if (error || !data?.email) return res.status(200).json({ ok: false })

  const primer = (data.nombre || '').trim().split(' ')[0]
  const subject = primer ? `${primer}, bienvenid@ al club del crunch 🐿️` : 'Bienvenid@ al club del crunch 🐿️'
  try {
    const { error: e } = await resend.emails.send({ from: FROM, to: [data.email], subject, html: correo(data) })
    if (e) throw new Error(e.message || String(e))
    return res.status(200).json({ ok: true })
  } catch (e) {
    await supabase.rpc('nuts_correo_fallo', { p_usuario: u, p_pin: k, p_venta: venta })
    return res.status(200).json({ ok: false, error: e.message })
  }
}
