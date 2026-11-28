// Archivo: src/pages/api/estado-cliente.js
// Se llama desde Atención al cliente cuando se cambia el estado que ve el cliente y se elige "avisar por correo".
// Solo funciona con la sesión del ERP (token del usuario): nadie de afuera puede usarla para mandar correos.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const URL_SEGUIMIENTO = 'https://seguimiento.mrchester.com.co'
const URL_RESENA = 'https://g.page/r/CdUhuxBZ7DZNECE/review'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const fecha = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} de ${MES[m - 1]} de ${y}` }
const primer = n => { const x = String(n || '').trim().split(/\s+/)[0] || ''; return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() }

// Lo que dice el correo en cada estado
const TEXTOS = {
  confirmado: { cinta: 'PEDIDO CONFIRMADO', titulo: n => `${n}, tu pedido está confirmado 📝`, texto: 'Ya tenemos todo listo para empezar: tu modelo, tu tela y tus medidas. Te iremos contando cada paso del proceso.', asunto: 'Tu pedido está confirmado' },
  fabricacion: { cinta: 'EN FABRICACIÓN', titulo: n => `${n}, tu sofá ya está en fabricación 🔨`, texto: 'Nuestros artesanos empezaron a construir tu sofá: estructura en madera, tapizado a mano y taches puestos uno por uno.', asunto: 'Tu sofá ya está en fabricación' },
  terminando: { cinta: 'ÚLTIMOS DETALLES', titulo: n => `${n}, estamos terminando tu sofá ✨`, texto: 'Ya casi. Estamos dando los últimos detalles y revisando cada costura y cada tache para que quede perfecto.', asunto: 'Estamos terminando tu sofá' },
  listo: { cinta: 'LISTO PARA ENTREGA', titulo: n => `${n}, ¡tu sofá está listo! 📦`, texto: 'Terminamos de fabricarlo y pasó nuestro control de calidad. Muy pronto te contactaremos para coordinar el día y la hora de entrega.', asunto: '¡Tu sofá está listo!', saldo: true },
  en_ruta: { cinta: 'EN CAMINO', titulo: n => `${n}, tu sofá va en camino 🚚`, texto: 'Tu sofá ya fue despachado y va rumbo a tu ciudad. El envío toma unos 5 a 6 días. Te avisaremos cuando esté por llegar.', asunto: 'Tu sofá va en camino' },
  entregado: { cinta: 'ENTREGADO', titulo: n => `${n}, ¡bienvenido a la familia Mr. Chester! ✅`, texto: 'Tu sofá ya está en casa. Esperamos que lo disfrutes muchísimo. Si tienes cualquier duda sobre su cuidado, escríbenos.', asunto: '¡Tu sofá ya está en casa!', resena: true },
}
const PASOS = [['confirmado', 'Confirmado'], ['fabricacion', 'Fabricación'], ['terminando', 'Terminando'], ['listo', 'Listo'], ['en_ruta', 'En camino'], ['entregado', 'Entregado']]

function correo({ estado, cliente, pedidos }) {
  const t = TEXTOS[estado]
  const nombre = esc(primer(cliente.nombre)) || 'Hola'
  const pasos = PASOS.filter(([k]) => k !== 'en_ruta' || estado === 'en_ruta')
  const idx = pasos.findIndex(([k]) => k === estado)
  const entrega = pedidos.map(p => p.fecha_entrega).filter(Boolean).sort().slice(-1)[0]
  const saldo = pedidos.reduce((a, p) => a + Math.max(0, Number(p.precio_venta || 0) - Number(p.abono || 0)), 0)
  const filas = pedidos.map(p => `
      <tr><td style="padding:10px 0;border-bottom:1px solid #f0ebe0;font-size:14px;color:#1a1a1a;font-family:Arial,sans-serif;"><b>${esc(p.tipo_sofa)}</b>${p.cantidad > 1 ? ' × ' + p.cantidad : ''}${p.material ? `<br><span style="color:#888;font-size:13px;">${esc(p.material)}</span>` : ''}</td>
          <td style="padding:10px 0;border-bottom:1px solid #f0ebe0;font-size:13px;color:#888;font-family:Arial,sans-serif;text-align:right;white-space:nowrap;">${esc(p.numero)}</td></tr>`).join('')
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Mr. Chester</title></head>
<body style="margin:0;padding:0;background-color:#f4f1eb;font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f1eb;padding:32px 14px;"><tr><td align="center">
<table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;">

  <tr><td style="background-color:#1a1a1a;padding:34px 30px 26px;text-align:center;border-radius:12px 12px 0 0;">
    <div style="color:#C9A84C;font-size:30px;line-height:1;">♛</div>
    <h1 style="margin:6px 0 0;color:#C9A84C;font-size:30px;font-weight:700;letter-spacing:6px;font-family:Georgia,serif;">MR. CHESTER</h1>
    <p style="margin:6px 0 0;color:#C9A84C;font-size:11px;letter-spacing:4px;font-family:Arial,sans-serif;">SOFÁS QUE HABLAN DE TI.</p>
  </td></tr>
  <tr><td style="background-color:#C9A84C;padding:12px 30px;text-align:center;">
    <p style="margin:0;color:#1a1a1a;font-size:12px;letter-spacing:3px;font-family:Arial,sans-serif;font-weight:700;">${t.cinta}</p>
  </td></tr>

  <tr><td style="background-color:#ffffff;padding:36px 30px 10px;">
    <h2 style="margin:0 0 14px;color:#1a1a1a;font-size:24px;line-height:1.3;font-family:Georgia,serif;font-weight:normal;">${t.titulo(nombre)}</h2>
    <p style="margin:0;color:#555;font-size:15px;line-height:1.8;font-family:Arial,sans-serif;">${t.texto}</p>
  </td></tr>

  <tr><td style="background-color:#ffffff;padding:26px 30px 6px;">
    <table width="100%" cellpadding="0" cellspacing="0"><tr>
      ${pasos.map(([k, l], i) => `
      <td align="center" valign="top" style="width:${Math.floor(100 / pasos.length)}%;">
        <div style="width:30px;height:30px;line-height:30px;border-radius:50%;margin:0 auto;font-family:Arial,sans-serif;font-size:14px;font-weight:700;${i < idx ? 'background:#C9A84C;color:#1a1a1a;' : i === idx ? 'background:#1a1a1a;color:#C9A84C;border:2px solid #C9A84C;line-height:26px;width:26px;height:26px;' : 'background:#f0ebe0;color:#bbb;'}">${i < idx ? '✓' : i + 1}</div>
        <div style="margin-top:6px;font-family:Arial,sans-serif;font-size:10px;line-height:1.3;${i === idx ? 'color:#1a1a1a;font-weight:700;' : 'color:#999;'}">${l}</div>
      </td>`).join('')}
    </tr></table>
  </td></tr>

  <tr><td style="background-color:#ffffff;padding:24px 30px 8px;">
    <table width="100%" cellpadding="0" cellspacing="0">${filas}
      ${entrega && estado !== 'entregado' ? `<tr><td style="padding:12px 0 0;font-size:13px;color:#888;font-family:Arial,sans-serif;">Fecha estimada de entrega</td><td style="padding:12px 0 0;font-size:14px;color:#1a1a1a;font-family:Arial,sans-serif;font-weight:700;text-align:right;">${fecha(entrega)}</td></tr>` : ''}
    </table>
  </td></tr>

  ${t.saldo ? `<tr><td style="background-color:#ffffff;padding:18px 30px 0;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9f6f0;border-left:3px solid #C9A84C;"><tr><td style="padding:16px 20px;">
      <p style="margin:0 0 8px;color:#1a1a1a;font-size:11px;letter-spacing:2px;font-family:Arial,sans-serif;font-weight:700;">ANTES DE LA ENTREGA</p>
      ${saldo > 0 ? `<p style="margin:0 0 6px;color:#555;font-size:13px;font-family:Arial,sans-serif;line-height:1.7;">• Recuerda que el saldo ($${Math.round(saldo).toLocaleString('es-CO')}) debe estar cancelado antes del despacho.</p>` : ''}
      <p style="margin:0 0 6px;color:#555;font-size:13px;font-family:Arial,sans-serif;line-height:1.7;">• <strong>El valor del envío no está incluido y se paga directamente al transportador.</strong></p>
      <p style="margin:0;color:#555;font-size:13px;font-family:Arial,sans-serif;line-height:1.7;">• Verifica que el sofá pueda ingresar por puertas, escaleras y ascensor.</p>
    </td></tr></table>
  </td></tr>` : ''}

  <tr><td style="background-color:#ffffff;padding:26px 30px 34px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border-radius:10px;"><tr><td style="padding:24px;text-align:center;">
      ${t.resena ? `<p style="margin:0 0 14px;color:#ffffff;font-size:15px;font-family:Georgia,serif;">¿Nos regalas un minuto para contarnos cómo te fue?</p>
      <a href="${URL_RESENA}" style="display:inline-block;background:#C9A84C;color:#1a1a1a;text-decoration:none;font-family:Arial,sans-serif;font-weight:700;font-size:14px;letter-spacing:1px;padding:14px 28px;border-radius:6px;">⭐ DEJAR MI RESEÑA</a>`
      : `<a href="${URL_SEGUIMIENTO}" style="display:inline-block;background:#C9A84C;color:#1a1a1a;text-decoration:none;font-family:Arial,sans-serif;font-weight:700;font-size:14px;letter-spacing:1px;padding:14px 28px;border-radius:6px;">VER EL ESTADO DE MI SOFÁ</a>
      <p style="margin:12px 0 0;color:#aaa;font-size:12px;font-family:Arial,sans-serif;">Solo escribe tu número de cédula.</p>`}
      <p style="margin:12px 0 0;color:#aaa;font-size:12px;font-family:Arial,sans-serif;">¿Preguntas? WhatsApp Pedidos: 320 277 4320</p>
    </td></tr></table>
  </td></tr>

  <tr><td style="background-color:#111;padding:20px 30px;text-align:center;border-radius:0 0 12px 12px;">
    <p style="margin:0 0 4px;color:#C9A84C;font-size:11px;letter-spacing:2px;font-family:Arial,sans-serif;">MR. CHESTER EXPORT S.A.S.</p>
    <p style="margin:0;color:#777;font-size:11px;font-family:Arial,sans-serif;">Centro de Experiencia: Cra 19A #85-69, Bogotá</p>
  </td></tr>

</table></td></tr></table>
</body></html>`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const { ids, estado } = req.body || {}
  if (!token) return res.status(401).json({ ok: false, detalle: 'Sin sesión' })
  if (!TEXTOS[estado] || !Array.isArray(ids) || !ids.length || ids.length > 20) return res.status(400).json({ ok: false, detalle: 'Datos incompletos' })

  // Cliente de Supabase con la sesión de quien está usando el ERP
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data: u, error: eu } = await supabase.auth.getUser(token)
  if (eu || !u?.user) return res.status(401).json({ ok: false, detalle: 'Sesión no válida' })

  const { data: pedidos, error } = await supabase.from('pedidos').select('id, numero, tipo_sofa, material, cantidad, fecha_entrega, precio_venta, abono, estado, cliente:clientes(nombre, email)').in('id', ids)
  if (error || !pedidos?.length) return res.status(200).json({ ok: false, detalle: 'No se encontró el pedido' })
  const cliente = pedidos[0].cliente || {}
  const email = String(cliente.email || '').trim()
  if (!email) return res.status(200).json({ ok: false, detalle: 'El cliente no tiene correo registrado' })

  const t = TEXTOS[estado]
  const numero = pedidos.map(p => p.numero).sort()[0]
  try {
    const { error: e } = await resend.emails.send({ from: FROM, to: [email], subject: `${t.asunto} · Pedido ${numero} — Mr. Chester`, html: correo({ estado, cliente, pedidos }) })
    if (e) throw new Error(e.message || String(e))
  } catch (e) {
    return res.status(200).json({ ok: false, detalle: 'No se pudo enviar: ' + e.message })
  }
  await supabase.from('historial_estados').insert(pedidos.map(p => ({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: `Correo al cliente: ${t.asunto} (${email})` })))
  return res.status(200).json({ ok: true, detalle: `Correo enviado a ${email}` })
}
