// Archivo: src/pages/api/responder-solicitud.js
// Atención al cliente responde una solicitud: el cliente recibe la respuesta por correo.
// Solo con la sesión del ERP.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { correoMarca, parrafo, nota, boton, esc, primerNombre, TEMAS, URL_SEGUIMIENTO, WHATSAPP, sesionERP } from '@/lib/correo-base'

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
    const html = correoMarca({
      eyebrow: `SOLICITUD #${esc(s.radicado)} · RESPONDIDA`,
      titulo: 'Preguntaste.<br>Respondimos.',
      subtitulo: 'En menos de un día hábil, como prometimos.',
      cuerpo: parrafo(`Hola, ${esc(primerNombre(s.cliente?.nombre))}. Esta es la respuesta a tu solicitud sobre <strong>${esc((TEMAS[s.tema] || '').toLowerCase())}</strong>:`) +
        (s.mensaje ? nota(`<span style="font-size:12px;font-weight:800;letter-spacing:2px;color:#5B6B63;">TU PREGUNTA</span><br>${esc(s.mensaje).replace(/\n/g, '<br>')}`) : '') +
        `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 22px;"><tr><td style="border:2px solid #1F3B32;border-radius:14px;padding:16px 18px;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#161616;"><span style="font-size:12px;font-weight:800;letter-spacing:2px;color:#1F3B32;">NUESTRA RESPUESTA</span><br>${esc(texto).replace(/\n/g, '<br>')}</td></tr></table>` +
        parrafo(`¿Algo más? Escríbenos desde tu página de seguimiento con el botón <strong>"Tengo una pregunta"</strong>. Para coordinar el día de tu entrega, nuestro WhatsApp es el <strong>${WHATSAPP}</strong>.`) +
        boton(URL_SEGUIMIENTO, 'Ir a mi seguimiento'),
    })
    try {
      const { error: e } = await resend.emails.send({ from: FROM, reply_to: 'mrchestercolombia@gmail.com', to: [email], subject: `Respuesta a tu solicitud #${s.radicado} — Mr. Chester`, html })
      if (e) throw new Error(e.message || String(e))
    } catch (e) { return res.status(200).json({ ok: false, detalle: 'No se pudo enviar: ' + e.message }) }
  }
  await supabase.from('solicitudes_cliente').update({ estado: 'respondida', respuesta: texto, respondida_at: new Date().toISOString() }).eq('id', id)
  return res.status(200).json({ ok: true, detalle: s.ejemplo ? 'Ejemplo: no se envió correo' : `Respuesta enviada a ${email}` })
}
