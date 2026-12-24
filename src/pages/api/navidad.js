// Archivo: src/pages/api/navidad.js
// Saludo de Navidad 2026 a los clientes con pedidos ya entregados.
// Solo con la sesión del ERP. No le manda dos veces al mismo cliente (tabla comunicados_cliente).
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { primerNombre, sesionERP } from '@/lib/correo-base'
import { TIPO_NAVIDAD, ASUNTO_NAVIDAD, htmlNavidad } from '@/lib/navidad'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const supabase = await sesionERP(req, createClient)
  if (!supabase) return res.status(401).json({ ok: false, detalle: 'Sesión no válida' })
  const { cliente_ids } = req.body || {}
  if (!Array.isArray(cliente_ids) || !cliente_ids.length || cliente_ids.length > 10) return res.status(400).json({ ok: false, detalle: 'Máximo 10 por envío' })
  const [{ data: clientes }, { data: ya }] = await Promise.all([
    supabase.from('clientes').select('id, nombre, email').in('id', cliente_ids),
    supabase.from('comunicados_cliente').select('cliente_id').eq('tipo', TIPO_NAVIDAD).in('cliente_id', cliente_ids),
  ])
  const yaSet = new Set((ya || []).map(x => x.cliente_id))
  const out = []
  for (const c of clientes || []) {
    const email = String(c.email || '').trim()
    if (yaSet.has(c.id)) { out.push({ id: c.id, ok: true, ya: true }); continue }
    if (!email) { out.push({ id: c.id, ok: false, detalle: 'Sin correo' }); continue }
    try {
      const { error } = await resend.emails.send({ from: FROM, reply_to: 'mrchestercolombia@gmail.com', to: [email], subject: ASUNTO_NAVIDAD, html: htmlNavidad(primerNombre(c.nombre)) })
      if (error) throw new Error(error.message || String(error))
      await supabase.from('comunicados_cliente').insert({ cliente_id: c.id, tipo: TIPO_NAVIDAD, email })
      out.push({ id: c.id, ok: true })
    } catch (e) { out.push({ id: c.id, ok: false, detalle: e.message }) }
    await new Promise(r => setTimeout(r, 600)) // Resend: no más de 2 correos por segundo
  }
  res.status(200).json({ ok: true, resultados: out })
}
