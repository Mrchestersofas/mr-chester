// Archivo: src/pages/api/enviar-disculpa.js
// Correo de disculpa a clientes con pedidos atrasados (dic 2026).
// Con saldo: 10% de descuento sobre el saldo. Sin saldo: transporte gratis.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { sesionERP, correoMarca, parrafo, destacado, nota } from '@/lib/correo-base'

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
  const p = parrafo

  const beneficio = conSaldo
    ? destacado('10% DE DESCUENTO SOBRE TU SALDO', pesos(nuevoSaldo), `Antes <span style="text-decoration:line-through;">${pesos(saldo)}</span> · Ahorras ${pesos(descuento)}`)
    : destacado('UN DETALLE PARA TI', 'Transporte gratis', 'El transporte de tu sofá va por nuestra cuenta.')

  const cuerpo = (nombre ? p(`<strong>Hola, ${esc(nombre)}:</strong>`) : '') + (correccion
    ? p('Te escribimos de nuevo para <strong>corregir la fecha de entrega</strong> que te enviamos en nuestro último correo. Nos equivocamos al ponerla y queremos darte una fecha real, que sí vamos a cumplir.') +
      (fecha ? destacado('TU NUEVA FECHA DE ENTREGA', fLarga(fecha), '') : '') +
      p('Lo que te ofrecimos sigue en pie:') + beneficio +
      p('Te pedimos disculpas por la confusión. Si tienes cualquier duda, escríbenos a nuestro WhatsApp <strong>323 245 2121</strong>.')
    : p('Queremos empezar por lo más importante: <strong>pedirte disculpas de corazón.</strong>') +
      p('Sabemos que este año no estuvimos a la altura. Hubo demoras, respuestas que no llegaron a tiempo y momentos en los que no te sentiste atendido como merecías. Lamentamos mucho la frustración y las molestias que esto te pudo causar. Confiaste en nosotros, y eso vale muchísimo.') +
      p('Por eso queremos ser honestos contigo: tu sofá no alcanza a llegar antes de terminar el año.') +
      p('No queremos que esto se quede en una disculpa. Estamos reestructurando la empresa de fondo:') +
      nota('<strong>La fábrica:</strong> nos pasamos a una planta nueva, más grande y mejor organizada, para cumplir los tiempos y cuidar cada detalle. Tu sofá es de los primeros que vamos a hacer allí.') +
      nota('<strong>La atención al cliente:</strong> sabemos que es donde más te fallamos. Estamos cambiando cómo te respondemos y cómo te mantenemos informado, para que nunca tengas que preguntar dos veces cómo va tu pedido.') +
      p(conSaldo ? 'Como muestra de agradecimiento por tu paciencia, te damos un <strong>10% de descuento sobre el saldo pendiente</strong> de tu pedido' + (numero ? ' <strong>' + esc(numero) + '</strong>' : '') + ':' : 'Como tu pedido ya está pago, queremos agradecerte la paciencia de otra forma:') +
      beneficio +
      (fecha ? p(`Tu nueva fecha de entrega es el <strong>${fLarga(fecha)}</strong>. Te vamos a ir contando cómo avanza.`) : '') +
      p('Si tienes cualquier duda, escríbenos a nuestro WhatsApp <strong>323 245 2121</strong>: te vamos a responder.') +
      p('Gracias por tu paciencia y por seguir creyendo en nosotros. Te prometemos que la espera va a valer la pena.'))

  const html = correoMarca({
    eyebrow: numero ? `PEDIDO ${esc(numero)}` : '',
    titulo: correccion ? 'Corregimos<br>tu fecha.' : 'Te debemos<br>una disculpa.',
    subtitulo: correccion ? 'Nos equivocamos en el correo anterior. Aquí va la fecha real.' : 'Y queremos dártela bien, con hechos.',
    cuerpo,
    firma: 'Con respeto y cariño,',
  })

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
