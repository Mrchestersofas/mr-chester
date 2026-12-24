// Archivo: src/pages/api/enviar-disculpa.js
// Correo de disculpa a clientes con pedidos atrasados (dic 2026).
// Con saldo: 10% de descuento sobre el saldo. Sin saldo: transporte gratis.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { sesionERP } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const fLarga = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${y}` }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!(await sesionERP(req, createClient))) return res.status(401).json({ ok: false, cliente_ok: false, error: 'Sesión no válida' })
  const { cliente, numero, saldo, descuento, nuevoSaldo, fecha, correccion } = req.body || {}
  if (!cliente?.email) return res.status(200).json({ ok: false, cliente_ok: false, error: 'El cliente no tiene correo.' })

  const nombre = String(cliente.nombre || '').trim().split(/\s+/)[0] || ''
  const conSaldo = Number(saldo) > 0
  const p = t => `<p style="margin:0 0 18px;color:#444;font-size:15px;line-height:1.75;font-family:Arial,sans-serif;">${t}</p>`

  const beneficio = conSaldo
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 26px;"><tr><td style="background:#1a1a1a;border-left:4px solid #C9A84C;border-radius:6px;padding:22px 24px;text-align:center;">
        <p style="margin:0 0 8px;color:#C9A84C;font-size:11px;letter-spacing:3px;font-family:Arial,sans-serif;font-weight:700;">10% DE DESCUENTO SOBRE TU SALDO</p>
        <p style="margin:0;color:#aaa;font-size:15px;font-family:Arial,sans-serif;"><span style="text-decoration:line-through;">${pesos(saldo)}</span></p>
        <p style="margin:6px 0 0;color:#ffffff;font-size:30px;font-weight:700;font-family:Georgia,serif;">${pesos(nuevoSaldo)}</p>
        <p style="margin:6px 0 0;color:#C9A84C;font-size:13px;font-family:Arial,sans-serif;">Ahorras ${pesos(descuento)}</p>
      </td></tr></table>`
    : `<table width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 26px;"><tr><td style="background:#1a1a1a;border-left:4px solid #C9A84C;border-radius:6px;padding:22px 24px;text-align:center;">
        <p style="margin:0 0 8px;color:#C9A84C;font-size:11px;letter-spacing:3px;font-family:Arial,sans-serif;font-weight:700;">UN DETALLE PARA TI</p>
        <p style="margin:0;color:#ffffff;font-size:24px;font-weight:700;font-family:Georgia,serif;">El transporte de tu sofá va por nuestra cuenta</p>
      </td></tr></table>`

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Una disculpa de Mr. Chester</title></head>
<body style="margin:0;padding:0;background-color:#f4f1eb;font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f1eb;padding:40px 20px;"><tr><td align="center">
<table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;">
  <tr><td style="background-color:#1a1a1a;padding:36px 40px 28px;text-align:center;border-radius:8px 8px 0 0;">
    <h1 style="margin:0;color:#C9A84C;font-size:30px;font-weight:700;letter-spacing:6px;font-family:Georgia,serif;">MR. CHESTER</h1>
    <p style="margin:6px 0 0;color:#C9A84C;font-size:11px;letter-spacing:4px;font-family:Arial,sans-serif;">SOFÁS QUE HABLAN DE TI.</p>
  </td></tr>
  <tr><td style="background-color:#ffffff;padding:44px 40px 36px;">
    <h2 style="margin:0 0 22px;color:#1a1a1a;font-size:24px;font-family:Georgia,serif;font-weight:normal;">Hola${nombre ? ', ' + esc(nombre) : ''}:</h2>
    ${correccion ? `
    ${p('Te escribimos de nuevo de Mr. Chester para <strong>corregir la fecha de entrega</strong> que te enviamos en nuestro último correo. Nos equivocamos al ponerla y queremos darte una fecha real, que sí vamos a cumplir.')}
    ${fecha ? p(`Tu nueva fecha de entrega es el <strong>${fLarga(fecha)}</strong>.`) : ''}
    ${p('Lo que te ofrecimos sigue en pie:')}
    ${beneficio}
    ${p('Te pedimos disculpas por la confusión. Si tienes cualquier duda, escríbenos a nuestro WhatsApp <strong>323 245 2121</strong>.')}
    ` : `
    ${p('Te escribimos de Mr. Chester, y queremos empezar por lo más importante: <strong>pedirte disculpas de corazón.</strong>')}
    ${p('Sabemos que este año no estuvimos a la altura. Hubo demoras, respuestas que no llegaron a tiempo y momentos en los que no te sentiste atendido como merecías. Lamentamos mucho la frustración y las molestias que esto te pudo causar. Confiaste en nosotros, y eso para nosotros vale muchísimo.')}
    ${p('Por eso queremos ser honestos contigo: tu sofá no alcanza a llegar antes de terminar el año.')}
    ${p('No queremos que esto se quede en una disculpa. Estamos reestructurando la empresa de fondo:')}
    <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">
      <tr><td style="padding:0 0 12px;color:#444;font-size:15px;line-height:1.7;font-family:Arial,sans-serif;"><strong style="color:#1a1a1a;">La fábrica:</strong> nos pasamos a una planta nueva, más grande y mejor organizada, para cumplir los tiempos y cuidar cada detalle. Tu sofá es de los primeros que vamos a hacer allí.</td></tr>
      <tr><td style="color:#444;font-size:15px;line-height:1.7;font-family:Arial,sans-serif;"><strong style="color:#1a1a1a;">La atención al cliente:</strong> sabemos que es donde más te fallamos. Estamos cambiando cómo te respondemos y cómo te mantenemos informado, para que nunca tengas que preguntar dos veces cómo va tu pedido.</td></tr>
    </table>
    ${p(conSaldo ? 'Como muestra de agradecimiento por tu paciencia, te damos un <strong>10% de descuento sobre el saldo pendiente</strong> de tu pedido' + (numero ? ' <strong>' + esc(numero) + '</strong>' : '') + ':' : 'Como tu pedido ya está pago, queremos agradecerte la paciencia de otra forma:')}
    ${beneficio}
    ${fecha ? p(`Tu nueva fecha de entrega es el <strong>${fLarga(fecha)}</strong>. Te vamos a ir contando cómo avanza.`) : ''}
    ${p('Si tienes cualquier duda, escríbenos a nuestro WhatsApp <strong>323 245 2121</strong>: te vamos a responder.')}
    ${p('Gracias por tu paciencia y por seguir creyendo en nosotros. Te prometemos que la espera va a valer la pena.')}
    `}
    <p style="margin:26px 0 0;color:#1a1a1a;font-size:16px;font-family:Georgia,serif;">Con cariño,<br><strong>El equipo de Mr. Chester</strong></p>
  </td></tr>
  <tr><td style="background-color:#111;padding:20px 40px;text-align:center;border-radius:0 0 8px 8px;">
    <p style="margin:0 0 4px;color:#C9A84C;font-size:11px;letter-spacing:2px;font-family:Arial,sans-serif;">MR. CHESTER · CENTRO DE EXPERIENCIA: CRA 19A #85-69, BOGOTÁ</p>
    <p style="margin:6px 0 0;color:#666;font-size:11px;font-family:Arial,sans-serif;">WhatsApp 323 245 2121 · @mrchestersofas</p>
  </td></tr>
</table></td></tr></table></body></html>`

  const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
  const FROM_PRUEBA = 'Mr. Chester Sofás <onboarding@resend.dev>'
  const COPIA = 'josephtoledo@gmail.com'
  const subject = correccion ? 'Corrección de tu fecha de entrega — Mr. Chester' : 'Una disculpa y un detalle para ti — Mr. Chester'

  async function enviar(to, from) {
    try {
      const { data, error } = await resend.emails.send({ from, to: [to], subject, html })
      if (error) return { ok: false, error: error.message || String(error) }
      return { ok: true, id: data?.id }
    } catch (e) { return { ok: false, error: e.message } }
  }

  const r = await enviar(cliente.email, FROM)
  let copia = await enviar(COPIA, FROM)
  if (!copia.ok) copia = await enviar(COPIA, FROM_PRUEBA)
  const error = r.ok ? null : (/domain|verify|not verified/i.test(r.error || '') ? 'El dominio de envío todavía no está verificado en Resend.' : r.error)
  res.status(200).json({ ok: r.ok, cliente_ok: r.ok, copia_ok: copia.ok, error })
}
