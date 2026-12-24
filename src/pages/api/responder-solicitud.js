// Archivo: src/pages/api/responder-solicitud.js
// Atención al cliente responde una solicitud: el cliente recibe la respuesta por correo.
// Solo con la sesión del ERP.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { correoBase, parrafo, esc, primerNombre, TEMAS, URL_SEGUIMIENTO, WHATSAPP, sesionERP } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const supabase = await sesionERP(req, createClient)
  if (!supabase) return res.status(401).json({ ok: false, detalle: 'Sesión no válida' })
  const { id, respuesta } = req.body || {}
  const texto = String(respuesta || '').trim()
  if (!id || texto.length < 2) return res.status(400).json({ ok: false, detalle: 'Escribe la respuesta' })
  const { data: s, error } = await supabase.from('solicitudes_cliente').select('*, cliente:clientes(nombre, email)').eq('id', id).single()
  if (error || !s) return res.status(200).json({ ok: false, detalle: 'No se encontró la solicitud' })
  const email = String(s.cliente?.email || '').trim()
  if (!email && !s.ejemplo) return res.status(200).json({ ok: false, detalle: 'El cliente no tiene correo registrado' })

  if (!s.ejemplo) {
    const html = correoBase({
      titulo: `Hola, ${esc(primerNombre(s.cliente?.nombre))}:`,
      cuerpo: parrafo(`Esta es la respuesta a tu solicitud <strong>#${esc(s.radicado)}</strong> (${esc((TEMAS[s.tema] || '').toLowerCase())}):`) +
        `<div style="background:#f8f5ee;border-left:4px solid #C9A84C;border-radius:6px;padding:16px 18px;margin:0 0 20px;color:#1a1a1a;font-size:15px;line-height:1.7;font-family:Arial,sans-serif;white-space:pre-line;">${esc(texto)}</div>` +
        parrafo(`Si necesitas algo más, escríbenos desde <a href="${URL_SEGUIMIENTO}" style="color:#8C6A1F;">seguimiento.mrchester.com.co</a> con tu cédula. Para coordinar el día de tu entrega, nuestro WhatsApp es el <strong>${WHATSAPP}</strong>.`),
    })
    try {
      const { error: e } = await resend.emails.send({ from: FROM, reply_to: 'mrchestercolombia@gmail.com', to: [email], subject: `Respuesta a tu solicitud #${s.radicado} — Mr. Chester`, html })
      if (e) throw new Error(e.message || String(e))
    } catch (e) { return res.status(200).json({ ok: false, detalle: 'No se pudo enviar: ' + e.message }) }
  }
  await supabase.from('solicitudes_cliente').update({ estado: 'respondida', respuesta: texto, respondida_at: new Date().toISOString() }).eq('id', id)
  return res.status(200).json({ ok: true, detalle: s.ejemplo ? 'Ejemplo: no se envió correo' : `Respuesta enviada a ${email}` })
}
