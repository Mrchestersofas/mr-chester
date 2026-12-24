// Archivo: src/pages/api/enviar-remision.js
// Envía la remisión de despacho al cliente. A Mónica (finanzas) y a Joseph les llega aparte
// un resumen de cómo pagó el cliente: abono, medios de pago, saldo y lo cobrado en el despacho.
import { Resend } from 'resend'
import { correoMarca, parrafo, tarjeta, destacado, nota, lista } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const COPIAS = ['bensour81@hotmail.com', 'josephtoledo@gmail.com']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MEDIO = { efectivo: 'Efectivo', transferencia: 'Transferencia bancaria', tarjeta_credito: 'Tarjeta crédito', tarjeta_debito: 'Tarjeta débito', nequi: 'Nequi', daviplata: 'Daviplata' }
const CANAL = { tienda_85: 'Tienda 85', whatsapp: 'WhatsApp', instagram: 'Instagram', falabella: 'Falabella', web: 'Página web', shopify: 'Página web' }
const medio = m => MEDIO[m] || (m ? String(m) : 'Sin registrar')
const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function fecha(iso) { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${y}` }

function html(r, c) {
  const nombre = esc((c?.nombre || '').split(' ')[0])
  const filas = [
    ['Cliente', esc(c?.nombre || '—') + (c?.cedula ? `<br><span style="font-weight:400;color:#5B6B63;font-size:12px;">${c.tipo_documento === 'NIT' ? 'NIT' : 'Cédula'} ${esc(c.cedula + (c.tipo_documento === 'NIT' && c.dv ? '-' + c.dv : ''))}</span>` : '')],
    c?.direccion ? ['Dirección', esc(c.direccion + (c.ciudad ? ', ' + c.ciudad : ''))] : null,
    ...(r.items || []).map(i => [esc(i.numero), `<b style="color:#161616;">${esc(i.tipo_sofa)}</b>${i.cantidad > 1 ? ' × ' + i.cantidad : ''}<br><span style="font-weight:400;font-size:12px;color:#5B6B63;">${esc(i.material)}</span>`]),
    ['Fecha de entrega', fecha(r.fecha)],
    ['Entregó', esc(r.entregado_por || '—')],
    r.observaciones ? ['Observaciones', esc(r.observaciones)] : null,
  ]
  return correoMarca({
    eyebrow: `REMISIÓN ${esc(r.numero)} · ENTREGADO`,
    titulo: 'Bienvenido<br>al club.',
    subtitulo: 'Tu sofá ya está en casa. Esta es la remisión de tu entrega.',
    cuerpo:
      parrafo(`${nombre ? 'Hola, ' + nombre + '. ' : ''}Gracias por elegirnos. Lo hicieron a mano personas que se toman en serio cada tache. Ahora es tuyo.`) +
      tarjeta('TU ENTREGA', filas, ['Valor total', pesos(r.total)]) +
      destacado('PAZ Y SALVO', '&#10003; ' + pesos(r.pagado), 'Pagado en su totalidad. Guarda este correo como comprobante.') +
      nota('Tu sofá tiene <strong>5 años de garantía</strong> sobre estructura y defectos de fabricación. Si necesitas algo, escríbenos desde tu página de seguimiento o al WhatsApp 323 245 2121 con el número de esta remisión.', 'Garantía:'),
    posdata: 'Advertencia: después de sentarte, levantarte cuesta. No respondemos por siestas largas.',
    firma: 'rebelde',
    pie: 'Mr. Chester Export S.A.S. · Fábrica: Cra 99 #155-21 · Tienda 85: Cra 19A #85-69, Bogotá',
  })
}

// Correo para finanzas: cómo se pagó cada producto de este despacho
function htmlFinanzas(r, c, f, estadoCliente) {
  const pedidos = f?.pedidos || [], pagos = f?.pagos || []
  const td = 'padding:8px 10px;border-bottom:1px solid #eee;font-family:Arial,sans-serif;font-size:13px;color:#1a1a1a;'
  const th = 'padding:8px 10px;background:#f4f1eb;font-family:Arial,sans-serif;font-size:11px;color:#666;text-align:left;letter-spacing:1px;'
  const der = 'text-align:right;white-space:nowrap;'
  let total = 0, inicial = 0, despues = 0, enDespacho = 0
  const bloques = pedidos.map(p => {
    const pv = Number(p.precio_venta || 0), ab = Number(p.abono || 0)
    const suyos = pagos.filter(x => x.pedido_id === p.id)
    const sumaPagos = suyos.reduce((a, x) => a + Number(x.valor || 0), 0)
    const abonoVenta = Math.max(0, ab - sumaPagos) // lo que se pagó al hacer la venta
    const saldoVenta = Math.max(0, pv - abonoVenta)
    total += pv; inicial += abonoVenta; despues += sumaPagos
    suyos.forEach(x => { if (String(x.fecha) === String(r.fecha).slice(0, 10)) enDespacho += Number(x.valor || 0) })
    const notaPago = String(p.observaciones || '').split(/\n|·/).map(t => t.trim()).filter(t => /pag|abon|saldo|cuota|mercado ?pago|wompi|transfer|nequi|bancolombia|tarjeta|link/i.test(t)).join(' · ')
    const filas = [
      `<tr><td style="${td}">${p.fecha_pedido ? fecha(p.fecha_pedido) : '—'}</td><td style="${td}">Abono al hacer la venta</td><td style="${td}">${esc(medio(p.medio_pago))}</td><td style="${td}${der}">${pesos(abonoVenta)}</td></tr>`,
      ...suyos.map(x => `<tr><td style="${td}">${fecha(x.fecha)}</td><td style="${td}">${String(x.fecha) === String(r.fecha).slice(0, 10) ? '<b>Pago del saldo en el despacho</b>' : 'Pago posterior'}${x.nota ? ' · ' + esc(x.nota) : ''}</td><td style="${td}">${esc(medio(x.medio_pago))}</td><td style="${td}${der}">${pesos(x.valor)}</td></tr>`),
    ].join('')
    return `
      <p style="margin:22px 0 6px;font-family:Arial,sans-serif;font-size:14px;color:#1a1a1a;"><b>${esc(p.numero)} · ${esc(p.tipo_sofa)}${p.cantidad > 1 ? ' × ' + p.cantidad : ''}</b>
        <span style="color:#888;font-size:12px;"> · ${esc(CANAL[p.canal] || p.canal || 'canal sin registrar')}${p.factura_iva ? ' · con factura IVA' : ''}</span></p>
      <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #eee;border-radius:6px;border-collapse:separate;">
        <tr><td style="${td}">Valor de venta</td><td style="${td}${der}" colspan="3"><b>${pesos(pv)}</b></td></tr>
        <tr><td style="${td}">Saldo que quedó después de la venta</td><td style="${td}${der}" colspan="3">${pesos(saldoVenta)}</td></tr>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
        <tr><th style="${th}">FECHA</th><th style="${th}">PAGO</th><th style="${th}">MEDIO</th><th style="${th}${der}">VALOR</th></tr>${filas}
        <tr><td style="${td}" colspan="3"><b>Pagado en total</b></td><td style="${td}${der}"><b>${pesos(ab)}</b></td></tr>
      </table>
      ${notaPago ? `<p style="margin:6px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#555;">📝 ${esc(notaPago)}</p>` : ''}`
  }).join('')
  const pagado = inicial + despues, saldo = Math.max(0, total - pagado)
  const caja = (k, v, color = '#1a1a1a') => `<td style="padding:10px;text-align:center;font-family:Arial,sans-serif;"><div style="font-size:11px;color:#888;letter-spacing:1px;">${k}</div><div style="font-size:18px;font-weight:700;color:${color};margin-top:4px;">${v}</div></td>`
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Despacho ${esc(r.numero)}</title></head>
<body style="margin:0;padding:0;background:#f4f1eb;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1eb;padding:28px 12px;"><tr><td align="center">
<table width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#fff;border-radius:8px;">
  <tr><td style="background:#1a1a1a;padding:20px 28px;border-radius:8px 8px 0 0;">
    <p style="margin:0;color:#C9A84C;font-size:11px;letter-spacing:3px;font-family:Arial,sans-serif;">FINANZAS · DESPACHO</p>
    <p style="margin:6px 0 0;color:#fff;font-size:20px;font-family:Georgia,serif;">${esc(r.numero)} · ${esc(c?.nombre || 'Sin cliente')}</p>
    <p style="margin:4px 0 0;color:#bbb;font-size:12px;font-family:Arial,sans-serif;">Despachado el ${fecha(r.fecha)} · entregó ${esc(r.entregado_por || '—')}${c?.cedula ? ' · ' + (c.tipo_documento === 'NIT' ? 'NIT ' : 'CC ') + esc(c.cedula) : ''}</p>
  </td></tr>
  <tr><td style="padding:18px 28px 6px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9f6f0;border-radius:6px;"><tr>
      ${caja('VALOR TOTAL', pesos(total))}${caja('ABONO EN LA VENTA', pesos(inicial))}${caja('COBRADO EN DESPACHO', pesos(enDespacho), '#2f7a4c')}${caja('SALDO HOY', pesos(saldo), saldo > 0 ? '#b42318' : '#2f7a4c')}
    </tr></table>
    ${saldo > 0 ? `<p style="margin:10px 0 0;padding:10px;background:#fdecea;color:#b42318;font-family:Arial,sans-serif;font-size:13px;border-radius:6px;">⚠️ Se despachó con saldo pendiente de <b>${pesos(saldo)}</b>.</p>` : `<p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:13px;color:#2f7a4c;">✓ Paz y salvo.</p>`}
  </td></tr>
  <tr><td style="padding:0 28px 24px;">${bloques || '<p style="font-family:Arial,sans-serif;font-size:13px;color:#888;">No se encontraron los pagos de este despacho.</p>'}
    <p style="margin:22px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#888;">Remisión al cliente: ${estadoCliente}</p>
  </td></tr>
</table></td></tr></table></body></html>`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const { remision, cliente, finanzas } = req.body || {}
  if (!remision?.numero) return res.status(200).json({ ok: false, error: 'Sin datos' })
  const cuerpo = html(remision, cliente)
  const subject = `Remisión ${remision.numero} — tu pedido Mr. Chester fue entregado`

  async function enviar(to, subj, body) {
    try {
      const { error } = await resend.emails.send({ from: FROM, to, subject: subj, html: body })
      return error ? { ok: false, error: error.message || String(error) } : { ok: true }
    } catch (e) { return { ok: false, error: e.message } }
  }

  let cliente_ok = false, error = null
  if (cliente?.email) { const r = await enviar([cliente.email], subject, cuerpo); cliente_ok = r.ok; error = r.error || null }
  const estadoCliente = cliente_ok ? '✅ enviada al cliente' : cliente?.email ? '⚠️ no le llegó al cliente: ' + esc(error) : 'el cliente no tiene correo'
  const copias = finanzas
    ? await enviar(COPIAS, `[Finanzas · Despacho] ${remision.numero} · ${cliente?.nombre || ''} · ${pesos(remision.total)}`, htmlFinanzas(remision, cliente, finanzas, estadoCliente))
    : await enviar(COPIAS, `[Despacho] ${remision.numero} · ${cliente?.nombre || ''} · ${pesos(remision.total)}`, `<p style="font-family:Arial,sans-serif;font-size:13px;background:#fff3cd;padding:10px;margin:0;">Copia de despacho · ${esc(cliente?.nombre)} · ${estadoCliente}</p>` + cuerpo)
  res.status(200).json({ ok: cliente_ok || !cliente?.email, cliente_ok, copias_ok: copias.ok, error })
}
