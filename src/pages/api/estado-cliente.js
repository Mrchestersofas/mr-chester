// Archivo: src/pages/api/estado-cliente.js
// Se llama desde Atención al cliente cuando se cambia el estado que ve el cliente y se elige "avisar por correo".
// Solo funciona con la sesión del ERP (token del usuario): nadie de afuera puede usarla para mandar correos.
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { correoMarca, parrafo, tarjeta, ruta, lista, boton } from '@/lib/correo-base'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const URL_SEGUIMIENTO = 'https://seguimiento.mrchester.com.co'
const URL_RESENA = 'https://g.page/r/CdUhuxBZ7DZNECE/review'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const fecha = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} de ${MES[m - 1]} de ${y}` }
const primer = n => { const x = String(n || '').trim().split(/\s+/)[0] || ''; return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() }

// Lo que dice el correo en cada estado (nueva imagen: con humor, sin perder la claridad)
const TEXTOS = {
  confirmado: { cinta: 'PEDIDO CONFIRMADO', titulo: 'Todo listo<br>para empezar.', sub: 'Modelo, tela y medidas: confirmados. Ahora viene lo bueno.', texto: 'Ya tenemos todo para arrancar. Te iremos contando cada paso del proceso, con fotos.', pd: 'Ya puedes ir despidiéndote de tu sofá viejo. No le digas que fue idea nuestra.', asunto: 'Tu pedido está confirmado' },
  fabricacion: { cinta: 'EN FABRICACIÓN', titulo: 'Tu sofá ya<br>está en obra.', sub: 'Madera, espuma y manos expertas. Se viene algo bueno.', texto: 'Nuestros artesanos empezaron a construir tu sofá: estructura en madera, tapizado a mano y taches puestos uno por uno.', pd: 'No, todavía no te puedes sentar. Lo bueno se hace a mano, y lo hecho a mano toma su tiempo.', asunto: 'Tu sofá ya está en fabricación' },
  terminando: { cinta: 'ÚLTIMOS DETALLES', titulo: 'Últimos<br>detalles.', sub: 'Revisamos cada costura y cada tache. Somos un poco obsesivos, sí.', texto: 'Ya casi. Estamos dando los últimos toques para que quede perfecto.', pd: 'Falta poquito. Ve escogiendo el mejor rincón de la casa.', asunto: 'Estamos terminando tu sofá' },
  listo: { cinta: 'LISTO PARA ENTREGA', titulo: '¡Está listo!', sub: 'Pasó nuestro control de calidad. Ahora coordinamos la entrega contigo.', texto: 'Terminamos de fabricarlo. Muy pronto te contactamos para acordar el día y la hora de entrega.', pd: 'Si el sofá viejo se pone celoso, es normal. Ya se le pasará.', asunto: '¡Tu sofá está listo!', saldo: true },
  en_ruta: { cinta: 'EN CAMINO', titulo: 'Va en<br>camino.', sub: 'Tu sofá ya salió rumbo a tu ciudad. El envío toma unos 5 a 6 días.', texto: 'Te avisamos cuando esté por llegar. Mientras tanto, abre espacio.', pd: 'Viaja bien envuelto, con más cuidado que la vajilla de la abuela.', asunto: 'Tu sofá va en camino' },
  entregado: { cinta: 'ENTREGADO', titulo: 'Bienvenido<br>al club.', sub: 'Ahora eres oficialmente de los que se sientan distinto.', texto: 'Tu sofá ya está en casa. Lo hicieron a mano personas que se toman en serio cada tache. Ahora es tuyo, y está hecho para durar toda la vida.', pd: 'Advertencia: después de sentarte, levantarte cuesta. No respondemos por siestas largas.', asunto: '¡Tu sofá ya está en casa!', resena: true },
}
const PASOS = [['confirmado', 'Confirmado'], ['fabricacion', 'Fabricación'], ['terminando', 'Terminando'], ['listo', 'Listo'], ['en_ruta', 'En camino'], ['entregado', 'En tu sala']]

function correo({ estado, cliente, pedidos }) {
  const t = TEXTOS[estado]
  const nombre = esc(primer(cliente.nombre))
  const pasos = PASOS.filter(([k]) => k !== 'en_ruta' || estado === 'en_ruta')
  const idx = pasos.findIndex(([k]) => k === estado)
  const entrega = pedidos.map(p => p.fecha_entrega).filter(Boolean).sort().slice(-1)[0]
  const saldo = pedidos.reduce((a, p) => a + Math.max(0, Number(p.precio_venta || 0) - Number(p.abono || 0)), 0)
  const filas = pedidos.map(p => [`<b style="color:#161616;">${esc(p.tipo_sofa)}</b>${p.cantidad > 1 ? ' × ' + p.cantidad : ''}${p.material ? `<br><span style="font-size:12px;">${esc(p.material)}</span>` : ''}`, esc(p.numero)])
  if (entrega && estado !== 'entregado') filas.push(['Entrega estimada', fecha(entrega)])
  const cuerpo =
    parrafo(`${nombre ? 'Hola, ' + nombre + '. ' : ''}${t.texto}`) +
    ruta(pasos.map(([, l]) => l), estado === 'entregado' ? pasos.length : idx) +
    tarjeta(estado === 'entregado' ? 'TU SOFÁ' : 'TU PEDIDO', filas) +
    (t.saldo ? lista('Antes de la entrega:', [
      saldo > 0 ? `El saldo (<strong>$${Math.round(saldo).toLocaleString('es-CO')}</strong>) debe estar cancelado antes del despacho.` : null,
      '<strong>El valor del envío no está incluido</strong> y se paga directamente al transportador.',
      'Verifica que el sofá pueda entrar por puertas, escaleras y ascensor.',
    ]) : '') +
    (t.resena
      ? lista('3 cuidados para que dure toda la vida:', ['Límpialo con un paño húmedo, sin químicos.', 'Lejos del sol directo y de fuentes de calor.', 'Esponja los cojines de vez en cuando. Se lo merecen.']) +
        parrafo('¿Nos regalas un minuto para contarnos cómo te fue? Nos ayuda muchísimo.') + boton(URL_RESENA, 'Dejar mi reseña')
      : boton(URL_SEGUIMIENTO, 'Seguir mi sofá'))
  return correoMarca({ eyebrow: t.cinta, titulo: t.titulo, subtitulo: t.sub, cuerpo, posdata: t.pd, firma: 'rebelde' })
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
