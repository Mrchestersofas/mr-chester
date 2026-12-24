// Archivo: src/pages/api/enviar-confirmacion.js
import { Resend } from 'resend'
import { correoMarca, parrafo, tarjeta, ruta, lista, boton, esc, primerNombre, URL_SEGUIMIENTO } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { pedido, cliente, items, corregido } = req.body
  const varios = Array.isArray(items) && items.length > 1
  const pesosCO = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')

  if (!pedido) {
    return res.status(200).json({ ok: false, motivo: 'Sin datos' })
  }

  const fechaFormateada = new Date(pedido.fecha_entrega + 'T00:00:00')
    .toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' })

  const precioFormateado = Number(pedido.precio_venta).toLocaleString('es-CO', {
    style: 'currency', currency: 'COP', minimumFractionDigits: 0
  })

  const saldo = Number(pedido.precio_venta || 0) - Number(pedido.abono || 0)
  const doc = cliente?.cedula ? `${cliente.tipo_documento === 'NIT' ? 'NIT' : 'Cédula'} ${esc(cliente.cedula)}${cliente.tipo_documento === 'NIT' && cliente.dv ? '-' + esc(cliente.dv) : ''}` : ''
  const filas = [
    ['Cliente', esc(cliente?.nombre || '—') + (doc ? `<br><span style="font-weight:400;color:#5B6B63;font-size:12px;">${doc}</span>` : '')],
    ...(varios
      ? items.map(it => [`<b style="color:#161616;">${esc(it.tipo_sofa)}</b>${Number(it.cantidad) > 1 ? ' × ' + it.cantidad : ''}<br><span style="font-size:12px;">${esc(it.material)} · ${esc(it.numero)}</span>`, pesosCO(it.precio_venta)])
      : [['Modelo', esc(pedido.tipo_sofa) + (Number(pedido.cantidad) > 1 ? ' × ' + pedido.cantidad : '')], ['Material', esc(pedido.material)]]),
    ['Entrega estimada', fechaFormateada],
    pedido.observaciones ? ['Observaciones', esc(pedido.observaciones)] : null,
    cliente?.direccion ? ['Dirección', esc(cliente.direccion) + (cliente.ciudad ? ', ' + esc(cliente.ciudad) : '')] : null,
    ['Valor total', precioFormateado],
    pedido.abono ? ['Abonaste', pesosCO(pedido.abono) + (pedido.medio_pago ? `<br><span style="font-weight:400;color:#5B6B63;font-size:12px;">${esc(pedido.medio_pago.replace('_', ' '))}</span>` : '')] : null,
  ]
  const terminos = [
    'Todos nuestros productos se fabrican bajo pedido y según las especificaciones aprobadas.',
    'No se aceptan cambios en diseño, medidas, color o tela una vez iniciada la producción.',
    'El saldo total debe estar cancelado antes del despacho.',
    'Pueden existir variaciones de hasta ±3 cm en medidas finales por ser fabricación artesanal.',
    'Garantía de <strong>5 años</strong> sobre estructura y defectos de fabricación.',
    'Por ser producto personalizado, no aplica retracto ni devoluciones por cambio de preferencia.',
  ]
  const html = correoMarca({
    eyebrow: `PEDIDO ${esc(pedido.numero)} · ${corregido ? 'ACTUALIZADO' : 'CONFIRMADO'}`,
    titulo: corregido ? 'Tu pedido,<br>al día.' : 'Hiciste<br>lo correcto.',
    subtitulo: corregido ? 'Actualizamos los datos de tu pedido. Aquí está todo como quedó.' : 'Tu Chesterfield ya tiene dueño. Ahora nos toca a nosotros.',
    cuerpo:
      parrafo(`${cliente?.nombre ? 'Hola, ' + esc(primerNombre(cliente.nombre)) + '. ' : ''}Desde hoy, un equipo de artesanos en Bogotá va a construir tu sofá a mano, pieza por pieza. Sin afán, pero sin pausa. (Bueno, con algo de afán: sabemos que lo quieres ya.)`) +
      tarjeta('TU SOFÁ', filas, ['Saldo contra entrega', pesosCO(saldo)]) +
      ruta(['Confirmado', 'Fabricación', 'Terminando', 'En camino', 'En tu sala'], 1) +
      parrafo('Te escribimos en cada etapa. Y si quieres mirar cuando se te antoje, entra con tu cédula:') +
      boton(URL_SEGUIMIENTO, 'Seguir mi sofá') +
      lista('Ten en cuenta:', [
        'La producción inicia al confirmar el pago del anticipo.',
        'El valor del envío <strong>no está incluido</strong>, salvo que se indique.',
        'Fuera de Bogotá: hasta <strong>7 días hábiles</strong> más por transportadora.',
        'Verifica que el sofá pueda entrar por puertas, escaleras y ascensor.',
      ]) +
      `<p style="margin:0 0 8px;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;font-weight:800;font-size:12px;letter-spacing:2.4px;color:#5B6B63;">TÉRMINOS Y CONDICIONES</p>` +
      terminos.map((t, i) => `<p style="margin:0 0 4px;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#5B6B63;">${i + 1}. ${t}</p>`).join('') + '<div style="height:18px;"></div>',
    posdata: 'Ya puedes ir despidiéndote de tu sofá viejo. No le digas que fue idea nuestra.',
    firma: 'rebelde',
    pie: 'Mr. Chester Export S.A.S. · Fábrica: Cra 99 #155-21, Bogotá · Correo automático: si tienes preguntas, escríbenos desde tu seguimiento.',
  })

  // Remitente: dominio propio verificado en Resend. Mientras no esté verificado,
  // Resend solo permite enviar desde onboarding@resend.dev a la cuenta dueña (copia interna).
  const FROM_DOMINIO = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
  const FROM_PRUEBA = 'Mr. Chester Sofás <onboarding@resend.dev>'
  const COPIA = 'josephtoledo@gmail.com'
  const subject = corregido ? `Pedido ${pedido.numero} actualizado — Mr. Chester Sofás` : `Confirmación de pedido ${pedido.numero} — Mr. Chester Sofás`

  async function enviar(to, from) {
    try {
      const { data, error } = await resend.emails.send({ from, to: [to], subject, html })
      if (error) return { ok: false, error: error.message || String(error) }
      return { ok: true, id: data?.id }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  }

  let cliente_ok = false
  let error = null
  if (cliente?.email) {
    const r = await enviar(cliente.email, FROM_DOMINIO)
    cliente_ok = r.ok
    if (!r.ok) {
      error = /domain|verify|not verified/i.test(r.error || '')
        ? 'El dominio de envío todavía no está verificado en Resend.'
        : r.error
    }
  }

  // Copia interna: intenta con el dominio y, si no está listo, con el remitente de prueba
  let copia = await enviar(COPIA, FROM_DOMINIO)
  if (!copia.ok) copia = await enviar(COPIA, FROM_PRUEBA)

  if (error) console.error('Correo al cliente falló:', error)
  res.status(200).json({ ok: cliente_ok || !cliente?.email, cliente_ok, copia_ok: copia.ok, error })
}
