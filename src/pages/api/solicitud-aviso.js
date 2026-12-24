// Archivo: src/pages/api/solicitud-aviso.js
// Lo llama la página pública de seguimiento después de crear una solicitud.
// Confirma al cliente que la recibimos (máximo 1 día hábil) y avisa al ERP por correo.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { correoBase, parrafo, esc, primerNombre, TEMAS, URL_SEGUIMIENTO } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const AVISO_A = 'josephtoledo@gmail.com'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const { radicado, cedula } = req.body || {}
  if (!radicado || !cedula) return res.status(400).json({ ok: false })
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data: s } = await supabase.rpc('solicitud_para_aviso', { p_radicado: Number(radicado), p_cedula: String(cedula) })
  if (!s) return res.status(200).json({ ok: false })

  const tema = TEMAS[s.tema] || 'Solicitud'
  const enviados = []
  if (s.email) {
    const html = correoBase({
      titulo: `Hola, ${esc(primerNombre(s.nombre))}:`,
      cuerpo: parrafo(`Recibimos tu solicitud <strong>#${esc(s.radicado)}</strong> sobre <strong>${esc(tema.toLowerCase())}</strong>${s.pedido ? ` de tu pedido <strong>${esc(s.pedido)}</strong>` : ''}.`) +
        `<div style="background:#f8f5ee;border-left:4px solid #C9A84C;border-radius:6px;padding:14px 18px;margin:0 0 20px;color:#444;font-size:14px;line-height:1.6;font-family:Arial,sans-serif;white-space:pre-line;">${esc(s.mensaje)}</div>` +
        parrafo('Te vamos a responder <strong>por correo en máximo 1 día hábil</strong>. Mientras tanto, puedes ver cómo va tu pedido en cualquier momento en <a href="' + URL_SEGUIMIENTO + '" style="color:#8C6A1F;">seguimiento.mrchester.com.co</a>.'),
    })
    const r = await resend.emails.send({ from: FROM, reply_to: 'mrchestercolombia@gmail.com', to: [s.email], subject: `Recibimos tu solicitud #${s.radicado} — Mr. Chester`, html }).catch(e => ({ error: e }))
    if (!r?.error) enviados.push('cliente')
  }
  const aviso = `<p style="font-family:Arial,sans-serif;font-size:14px;">Nueva solicitud <b>#${esc(s.radicado)}</b> de <b>${esc(s.nombre)}</b>${s.pedido ? ` (pedido ${esc(s.pedido)})` : ''}<br>Tema: ${esc(tema)}</p><p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-line;">${esc(s.mensaje)}</p><p style="font-family:Arial,sans-serif;font-size:13px;color:#666;">Respóndela en el ERP: Atención al cliente → Solicitudes.</p>`
  const r2 = await resend.emails.send({ from: FROM, to: [AVISO_A], subject: `📨 Solicitud #${s.radicado} · ${s.nombre} · ${tema}`, html: aviso }).catch(e => ({ error: e }))
  if (!r2?.error) enviados.push('erp')
  res.status(200).json({ ok: true, enviados })
}
