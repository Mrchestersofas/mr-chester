// Archivo: src/pages/api/enviar-cotizacion.js
// Envía la cotización al cliente por correo, con copia a Joseph.
import { Resend } from 'resend'
import { correoMarca, parrafo, tarjeta, lista, boton, nota, destacado } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const COPIA = 'josephtoledo@gmail.com'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function hoyBogota(d) { return new Date(d.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10) }
function fecha(iso) { const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MES[m - 1]} de ${y}` }
function venceEl(c) {
  const base = new Date(hoyBogota(new Date(c.created_at || Date.now())) + 'T12:00:00Z')
  base.setUTCDate(base.getUTCDate() + Number(c.vigencia_dias || 8))
  return base.toISOString().slice(0, 10)
}

function html(c, cliente) {
  const filas = (c.items || []).map(it => [
    `<b style="color:#161616;">${esc(it.referencia)}</b>${it.cantidad > 1 ? ` × ${it.cantidad}` : ''}${it.tela ? `<br><span style="font-size:12px;">Tela: ${esc(it.tela)}</span>` : ''}${it.detalle ? `<br><span style="font-size:12px;">${esc(it.detalle)}</span>` : ''}${it.cantidad > 1 ? `<br><span style="font-size:12px;">${pesos(it.precio)} c/u</span>` : ''}`,
    pesos(it.precio * it.cantidad),
  ])
  const subtotal = (c.items || []).reduce((s, it) => s + it.precio * it.cantidad, 0)
  if (Number(c.descuento) > 0) filas.push(['Subtotal', pesos(subtotal)], ['Descuento', '− ' + pesos(c.descuento)])
  const nombre = esc((cliente?.nombre || '').split(' ')[0])
  const wa = `https://wa.me/573232452121?text=${encodeURIComponent(`Hola, quiero confirmar la cotización ${c.numero}`)}`
  return correoMarca({
    eyebrow: `COTIZACIÓN ${esc(c.numero)} · VÁLIDA HASTA EL ${fecha(venceEl(c)).toUpperCase()}`,
    titulo: 'Tu próximo<br>clásico.',
    subtitulo: 'Aquí está tu cotización. Tu sofá ya lo estamos imaginando en tu sala.',
    cuerpo:
      parrafo(`${nombre ? 'Hola, ' + nombre + '. ' : ''}Gracias por tu interés en Mr. Chester. Este es el sofá que armamos para ti, hecho a mano y a tu medida:`) +
      tarjeta('LO QUE COTIZASTE', filas, ['Total', pesos(c.total)]) +
      (c.observaciones ? nota(esc(c.observaciones).replace(/\n/g, '<br>'), 'Observaciones:') : '') +
      lista('Para arrancar es así de fácil:', [
        'Confirmas con el anticipo y tu sofá entra a fabricación.',
        'Te contamos cada etapa, con fotos.',
        'El envío <strong>no está incluido</strong>, salvo que se indique.',
        'Garantía de <strong>5 años</strong> sobre estructura y defectos de fabricación.',
      ]) +
      boton(wa, 'Quiero mi sofá'),
    posdata: 'Los precios no son eternos, pero los sofás sí. Esta cotización vale hasta el ' + fecha(venceEl(c)) + '.',
    firma: 'cariño',
    pie: 'Precios en pesos colombianos · WhatsApp Pedidos 323 245 2121',
  })
}

// Correo corto de seguimiento: el mensaje escrito por Mr. Chester + resumen de la cotización
function htmlSeguimiento(c, mensaje) {
  const items = (c.items || []).map(it => `${esc(it.referencia)}${it.cantidad > 1 ? ' × ' + it.cantidad : ''}`).join(' · ')
  return correoMarca({
    cuerpo:
      parrafo(esc(mensaje).replace(/\n/g, '<br>')) +
      tarjeta(`TU COTIZACIÓN ${esc(c.numero)}`, [['Sofá', items], ['Válida hasta', fecha(venceEl(c))]], ['Total', pesos(c.total)]) +
      boton(`https://wa.me/573232452121?text=${encodeURIComponent(`Hola, sobre la cotización ${c.numero}`)}`, 'Responder por WhatsApp'),
    firma: 'cariño',
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const { cotizacion, cliente, seguimiento } = req.body || {}
  if (!cotizacion?.numero) return res.status(200).json({ ok: false, error: 'Sin datos' })

  const cuerpo = seguimiento ? htmlSeguimiento(cotizacion, seguimiento) : html(cotizacion, cliente)
  const subject = seguimiento
    ? `Tu cotización ${cotizacion.numero} — Mr. Chester Sofás`
    : `Cotización ${cotizacion.numero} — Mr. Chester Sofás`

  async function enviar(to, subj, body) {
    try {
      const { error } = await resend.emails.send({ from: FROM, to: [to], subject: subj, html: body })
      return error ? { ok: false, error: error.message || String(error) } : { ok: true }
    } catch (e) { return { ok: false, error: e.message } }
  }

  let cliente_ok = false, error = null
  if (cliente?.email) {
    const r = await enviar(cliente.email, subject, cuerpo)
    cliente_ok = r.ok; error = r.error || null
  }
  const nota = `<p style="font-family:Arial,sans-serif;font-size:13px;background:#fff3cd;padding:10px;margin:0;">${seguimiento ? 'Seguimiento' : 'Copia'} · ${esc(cliente?.nombre)} · ${cliente_ok ? '✅ enviada a ' + esc(cliente.email) : cliente?.email ? '⚠️ no se pudo enviar al cliente: ' + esc(error) : 'el cliente no tiene correo'}</p>`
  const copia = await enviar(COPIA, `[Copia] ${subject}`, nota + cuerpo)

  res.status(200).json({ ok: cliente_ok || !cliente?.email, cliente_ok, copia_ok: copia.ok, error })
}
