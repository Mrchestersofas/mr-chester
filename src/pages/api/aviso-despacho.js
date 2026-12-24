// Archivo: src/pages/api/aviso-despacho.js
// Se llama MANUAL desde Despachos (botón ✉️ Correo). El envío automático al pasar a "despacho" está apagado.
// Le manda al cliente un correo avisando que su sofá está listo, con copia a Joseph.
// La función reclamar_aviso_despacho garantiza que cada pedido se avise una sola vez.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { correoMarca, parrafo, tarjeta, lista, boton, URL_SEGUIMIENTO } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const COPIA = 'josephtoledo@gmail.com'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function fecha(iso) {
  if (!iso) return ''
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return `${d} de ${MES[m - 1]} de ${y}`
}

function esc(t) {
  return String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

function correo(p) {
  const nombre = esc((p.nombre || '').split(' ')[0] || '')
  return correoMarca({
    eyebrow: `PEDIDO ${esc(p.numero)} · LISTO`,
    titulo: '¡Está listo!<br>Abre espacio.',
    subtitulo: 'Terminamos tu sofá y pasó nuestro control de calidad.',
    cuerpo:
      parrafo(`${nombre ? 'Hola, ' + nombre + '. ' : ''}Tu sofá ya está listo para despacho. <strong>Muy pronto te contactamos para coordinar el día y la hora de entrega.</strong>`) +
      tarjeta('TU SOFÁ', [
        ['Pedido', esc(p.numero)],
        ['Modelo', esc(p.sofa) + (p.cantidad > 1 ? ' × ' + p.cantidad : '')],
        p.material ? ['Material', esc(p.material)] : null,
        p.fecha_entrega ? ['Entrega estimada', fecha(p.fecha_entrega)] : null,
      ]) +
      lista('Antes de la entrega:', [
        'El saldo debe estar cancelado antes del despacho.',
        '<strong>El valor del envío no está incluido</strong> y se paga directamente al transportador.',
        'Verifica que el sofá pueda entrar por puertas, escaleras y ascensor.',
      ]) +
      boton(URL_SEGUIMIENTO, 'Ver mi sofá'),
    posdata: 'Si el sofá viejo se pone celoso, es normal. Ya se le pasará.',
    firma: 'rebelde',
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const pedidoId = req.body?.pedido_id
  if (!pedidoId) return res.status(200).json({ ok: false, motivo: 'Falta pedido_id' })

  const { data: p, error } = await supabase.rpc('reclamar_aviso_despacho', { p_pedido: pedidoId })
  if (error) return res.status(200).json({ ok: false, motivo: error.message })
  if (!p) return res.status(200).json({ ok: false, motivo: 'No está en despacho o ya se avisó' })

  const html = correo(p)
  const subject = `¡Tu sofá está listo! Pedido ${p.numero} — Mr. Chester`
  let cliente_ok = false
  let detalle = 'El cliente no tiene correo registrado.'

  if (p.email) {
    try {
      const { error: e } = await resend.emails.send({ from: FROM, to: [p.email], subject, html })
      cliente_ok = !e
      detalle = e ? (e.message || String(e)) : `Enviado a ${p.email}`
    } catch (e) { detalle = e.message }
  }

  // Copia a Joseph, diciendo si al cliente sí le llegó
  try {
    const nota = `<p style="font-family:Arial,sans-serif;font-size:13px;background:#fff3cd;padding:10px;margin:0;">Aviso de despacho (enviado desde Despachos) · ${esc(p.nombre)} · ${cliente_ok ? '✅ ' : '⚠️ No se pudo enviar al cliente: '}${esc(detalle)}</p>`
    await resend.emails.send({ from: FROM, to: [COPIA], subject: `[Copia] ${subject}`, html: nota + html })
  } catch (e) { /* la copia no es crítica */ }

  res.status(200).json({ ok: cliente_ok, detalle })
}
