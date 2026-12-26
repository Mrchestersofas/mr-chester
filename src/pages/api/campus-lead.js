// Archivo: src/pages/api/campus-lead.js
// Recibe el formulario público de Campus 360 (/campus360): crea el colegio en el CRM (c360_lead_web)
// y avisa por correo a Joseph y al equipo con correo registrado.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = 'Campus 360 <hola@envios.mrchester.com.co>'
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const d = req.body || {}
  if (d.sitio) return res.status(200).json({ ok: true }) // trampa para robots
  const campos = ['colegio', 'ciudad', 'estudiantes', 'nombre', 'cargo', 'correo', 'whatsapp', 'interes', 'mensaje']
  const limpio = Object.fromEntries(campos.map(k => [k, String(d[k] ?? '').slice(0, k === 'mensaje' ? 2000 : 200)]))
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data, error } = await supabase.rpc('c360_lead_web', { p_d: limpio })
  if (error) return res.status(500).json({ ok: false, error: 'No pudimos enviar tu solicitud. Intenta de nuevo.' })
  if (!data?.ok) return res.status(400).json(data || { ok: false })
  if (data.repetido) return res.status(200).json({ ok: true })

  const para = [...new Set(['josephtoledo@gmail.com', ...(data.avisar || [])].map(x => String(x).toLowerCase()))]
  const fila = (l, v) => v ? `<tr><td style="padding:6px 12px 6px 0;color:#4A5678;font-size:13px;">${l}</td><td style="padding:6px 0;font-size:14px;color:#0D1B4C;"><b>${esc(v)}</b></td></tr>` : ''
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;">
    <div style="background:#0D1B4C;color:#fff;padding:18px 22px;border-radius:14px 14px 0 0;font-size:18px;font-weight:bold;">🆕 Nuevo colegio interesado</div>
    <div style="border:1px solid #DCE3F0;border-top:0;padding:18px 22px;border-radius:0 0 14px 14px;">
      <table>${fila('Colegio', limpio.colegio)}${fila('Ciudad', limpio.ciudad)}${fila('Estudiantes', limpio.estudiantes)}${fila('Contacto', limpio.nombre)}${fila('Cargo', limpio.cargo)}${fila('Correo', limpio.correo)}${fila('WhatsApp', limpio.whatsapp)}${fila('Le interesa', limpio.interes)}</table>
      ${limpio.mensaje ? `<p style="background:#F4F7FB;border-radius:10px;padding:12px;font-size:14px;white-space:pre-line;">${esc(limpio.mensaje)}</p>` : ''}
      <p style="font-size:14px;"><a href="https://mrchester-produccion.vercel.app/campus" style="background:#16B8D6;color:#0D1B4C;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:bold;">Abrir el CRM</a></p>
      <p style="font-size:12px;color:#4A5678;">Ya quedó en el CRM como “Nuevo”, con el siguiente paso para hoy.</p>
    </div></div>`
  await resend.emails.send({ from: FROM, to: para, reply_to: limpio.correo || undefined, subject: `🆕 Lead Campus 360 · ${limpio.colegio}${limpio.ciudad ? ' · ' + limpio.ciudad : ''}`, html }).catch(() => null)
  res.status(200).json({ ok: true })
}
