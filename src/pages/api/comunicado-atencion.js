// Archivo: src/pages/api/comunicado-atencion.js
// Comunicado a clientes: la nueva forma de atención al cliente (dic 2026).
// Solo con la sesión del ERP. No le manda dos veces al mismo cliente (tabla comunicados_cliente).
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { correoBase, parrafo, esc, primerNombre, URL_SEGUIMIENTO, WHATSAPP, boton, sesionERP } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const TIPO = 'nueva_atencion_2026'

const paso = (n, titulo, texto) => `<tr><td style="width:44px;vertical-align:top;padding:0 0 16px;"><div style="width:32px;height:32px;border-radius:50%;background:#C9EE3A;color:#161616;font-weight:900;text-align:center;line-height:32px;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;">${n}</div></td><td style="vertical-align:top;padding:4px 0 16px;color:#2A2A2A;font-size:15px;line-height:1.6;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;"><strong style="color:#161616;">${titulo}</strong><br>${texto}</td></tr>`

function html(nombre, recibioDisculpa) {
  return correoBase({
    titulo: `Hola${nombre ? ', ' + esc(nombre) : ''}:`,
    cuerpo:
      parrafo('Queremos ser muy honestos contigo: <strong>uno de los grandes problemas de Mr. Chester ha sido nuestra comunicación con los clientes.</strong> Sabemos que te hemos fallado: mensajes sin respuesta, información que no llegaba a tiempo y la sensación de no saber qué pasaba con tu sofá. Lo sentimos de verdad.') +
      parrafo('Por eso nos sentamos a buscar soluciones, y hoy tenemos una buena noticia: <strong>estrenamos una nueva forma de atenderte</strong>, más clara, más ordenada y más rápida.') +
      `<table width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 10px;">
        ${paso(1, '📦 Sigue tu pedido cuando quieras', `Entra con tu cédula a <a href="${URL_SEGUIMIENTO}" style="color:#1F3B32;font-weight:700;">seguimiento.mrchester.com.co</a> y mira en qué etapa va tu sofá, tu fecha de entrega y las novedades. Disponible las 24 horas.`)}
        ${paso(2, '📧 Te avisamos cada avance', 'Cada vez que tu pedido cambie de estado (en fabricación, listo, en camino) te llega un correo. No vas a tener que preguntar.')}
        ${paso(3, '💬 ¿Tienes una pregunta?', 'Escríbenos desde tu página de seguimiento con el botón <strong>"Tengo una pregunta"</strong>. Te damos un número de radicado y te respondemos <strong>por correo en máximo 1 día hábil</strong>.')}
        ${paso(4, '📱 Para coordinar tu entrega', `Nuestro WhatsApp es el <strong>${WHATSAPP}</strong>. Lo usamos para acordar contigo el día y la hora de la entrega.`)}
      </table>` +
      boton(URL_SEGUIMIENTO, 'Ver cómo va mi pedido') +
      (recibioDisculpa ? parrafo(`<em>Si recibiste nuestro correo anterior: el número de WhatsApp que te compartimos ahí tenía un error. El número correcto es el <strong>${WHATSAPP}</strong>. Te pedimos disculpas por la confusión. Tu fecha de entrega y tu beneficio siguen en pie.</em>`) : '') +
      parrafo('Gracias por tu paciencia y por seguir confiando en nosotros. Este cambio es para ti.'),
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const supabase = await sesionERP(req, createClient)
  if (!supabase) return res.status(401).json({ ok: false, detalle: 'Sesión no válida' })
  const { cliente_ids, disculpa_ids } = req.body || {}
  if (!Array.isArray(cliente_ids) || !cliente_ids.length || cliente_ids.length > 10) return res.status(400).json({ ok: false, detalle: 'Máximo 10 por envío' })
  const conDisculpa = new Set(disculpa_ids || [])
  const [{ data: clientes }, { data: ya }] = await Promise.all([
    supabase.from('clientes').select('id, nombre, email').in('id', cliente_ids),
    supabase.from('comunicados_cliente').select('cliente_id').eq('tipo', TIPO).in('cliente_id', cliente_ids),
  ])
  const yaSet = new Set((ya || []).map(x => x.cliente_id))
  const out = []
  for (const c of clientes || []) {
    const email = String(c.email || '').trim()
    if (yaSet.has(c.id)) { out.push({ id: c.id, ok: true, ya: true }); continue }
    if (!email) { out.push({ id: c.id, ok: false, detalle: 'Sin correo' }); continue }
    try {
      const { error } = await resend.emails.send({ from: FROM, reply_to: 'mrchestercolombia@gmail.com', to: [email], subject: 'Una buena noticia: así te vamos a atender desde hoy — Mr. Chester', html: html(primerNombre(c.nombre), conDisculpa.has(c.id)) })
      if (error) throw new Error(error.message || String(error))
      await supabase.from('comunicados_cliente').insert({ cliente_id: c.id, tipo: TIPO, email })
      out.push({ id: c.id, ok: true })
    } catch (e) { out.push({ id: c.id, ok: false, detalle: e.message }) }
    await new Promise(r => setTimeout(r, 600)) // Resend: no más de 2 correos por segundo
  }
  res.status(200).json({ ok: true, resultados: out })
}
