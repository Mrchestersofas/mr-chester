// Archivo: src/pages/api/correos-estado.js
// Trae de Resend los últimos correos enviados a clientes y su estado (entregado, abierto, clic, rebotó).
// Solo con la sesión del ERP. No guarda nada: consulta a Resend cada vez.
import { createClient } from '@supabase/supabase-js'
import { sesionERP } from '@/lib/correo-base'

const INTERNOS = ['josephtoledo@gmail.com', 'mrchestercolombia@gmail.com']

function tipoDe(asunto) {
  const a = String(asunto || '').toLowerCase()
  if (a.includes('navidad')) return 'navidad'
  if (a.includes('disculpa')) return 'disculpa'
  if (a.includes('corrección de tu fecha')) return 'correccion'
  if (a.includes('buena noticia')) return 'comunicado'
  if (a.includes('solicitud')) return 'solicitud'
  if (a.includes('cotizaci')) return 'cotizacion'
  if (a.includes('pedido')) return 'pedido'
  return 'otro'
}

export default async function handler(req, res) {
  const supabase = await sesionERP(req, createClient)
  if (!supabase) return res.status(401).json({ ok: false, detalle: 'Sesión no válida' })
  if (!process.env.RESEND_API_KEY) return res.status(200).json({ ok: false, detalle: 'Falta la llave de Resend en Vercel' })

  const correos = []
  let after = null
  for (let pagina = 0; pagina < 4; pagina++) {
    const url = 'https://api.resend.com/emails?limit=100' + (after ? '&after=' + encodeURIComponent(after) : '')
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY } })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) {
      const restringida = /restricted|permission|not allowed/i.test(JSON.stringify(j))
      return res.status(200).json({ ok: false, detalle: restringida ? 'La llave de Resend que usa el ERP solo puede enviar correos, no consultarlos. Hay que darle permiso completo (Full access) en Resend.' : (j.message || 'Resend no respondió') })
    }
    for (const e of j.data || []) {
      const to = (e.to || []).map(x => String(x).toLowerCase())
      if (!to.length || to.every(x => INTERNOS.includes(x))) continue
      correos.push({ id: e.id, para: to[0], asunto: e.subject, fecha: e.created_at, estado: e.last_event || 'sent', tipo: tipoDe(e.subject) })
    }
    if (!j.has_more || !(j.data || []).length) break
    after = j.data[j.data.length - 1].id
  }

  // Nombre del cliente según el correo
  const emails = [...new Set(correos.map(c => c.para))]
  const nombres = {}
  for (let i = 0; i < emails.length; i += 100) {
    const { data } = await supabase.from('clientes').select('nombre, email').in('email', emails.slice(i, i + 100))
    ;(data || []).forEach(c => { nombres[String(c.email).toLowerCase()] = c.nombre })
  }
  correos.forEach(c => { c.cliente = nombres[c.para] || '' })
  res.status(200).json({ ok: true, correos })
}
