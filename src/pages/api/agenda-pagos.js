// Archivo: src/pages/api/agenda-pagos.js
// Cron: todos los días 9:05 a. m. Colombia (14:05 UTC). Correo a Mónica con los pagos de hoy separados
// en tres secciones: 🛒 materia prima (compras a proveedores), 🏢 gastos de la empresa (arriendos,
// servicios, nómina…) y 🏠 personales (casa, colegio…), más lo vencido sin pagar.
// Los lunes manda además la programación de toda la semana, también por secciones.
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { agenda, pesos, hoyISO, sumar, diaDe, fechaTexto, ICONO, SECCIONES } from '@/lib/agendaPagos'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM || 'Mr. Chester Sofás <pedidos@envios.mrchester.com.co>'
const PARA = ['bensour81@hotmail.com']

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const may = s => s.charAt(0).toUpperCase() + s.slice(1)
const td = 'padding:9px 14px;font-size:13px;border-top:1px solid #f0ebe0;'
const titulo = t => `<p style="margin:0 0 10px;color:#1a1a1a;font-size:11px;letter-spacing:2px;font-weight:700;border-bottom:2px solid #C9A84C;padding-bottom:8px;">${t}</p>`
const totalBox = (t, v) => `<table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border-radius:8px;margin:6px 0 26px;"><tr>
  <td style="padding:14px 18px;color:#C9A84C;font-size:12px;letter-spacing:1px;font-weight:700;">${t}</td>
  <td style="padding:14px 18px;color:#fff;font-size:20px;font-weight:700;text-align:right;">${v}</td></tr></table>`

function plantilla(franja, cuerpo) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f1eb;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1eb;padding:30px 14px;"><tr><td align="center">
<table width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;">
  <tr><td style="background:#1a1a1a;padding:26px 30px 20px;text-align:center;border-radius:8px 8px 0 0;">
    <h1 style="margin:0;color:#C9A84C;font-size:24px;font-weight:700;letter-spacing:4px;font-family:Georgia,serif;">MR. CHESTER</h1>
  </td></tr>
  <tr><td style="background:#C9A84C;padding:10px 30px;text-align:center;">
    <p style="margin:0;color:#1a1a1a;font-size:11px;letter-spacing:2px;font-weight:700;">${franja}</p>
  </td></tr>
  <tr><td style="background:#fff;padding:30px;">${cuerpo}</td></tr>
  <tr><td style="background:#111;padding:16px 30px;text-align:center;border-radius:0 0 8px 8px;">
    <p style="margin:0;color:#888;font-size:11px;">Calendario de pagos · ERP Mr. Chester · Finanzas → Calendario</p>
  </td></tr>
</table></td></tr></table></body></html>`
}

const tabla = xs => `<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:6px;">${xs.map(x => `
  <tr><td style="${td}">${ICONO[x.tipo]} <b>${esc(x.concepto)}</b><br><span style="color:#888;font-size:12px;">${esc(x.detalle)}</span></td>
  <td style="${td}text-align:right;font-weight:700;white-space:nowrap;vertical-align:top;">${x.valor ? pesos(x.valor) : '<span style="color:#b45309;font-weight:400;">por definir</span>'}</td></tr>`).join('')}</table>`
const suma = xs => xs.reduce((s, x) => s + x.valor, 0)
const subtitulo = (t, v) => `<p style="margin:16px 0 4px;font-size:13px;font-weight:700;display:flex;justify-content:space-between;"><span>${t}</span><span>${v}</span></p>`
// Una caja de resumen con el total de cada sección
const resumen = xs => `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;"><tr>${SECCIONES.map(sc => {
  const v = suma(xs.filter(x => sc.tipos.includes(x.tipo)))
  return `<td style="padding:10px;background:#faf7f0;border:1px solid #f0ebe0;border-radius:8px;text-align:center;width:33%;"><div style="font-size:18px;">${sc.i}</div><div style="font-size:10px;letter-spacing:1px;color:#888;font-weight:700;">${sc.t}</div><div style="font-size:15px;font-weight:700;margin-top:4px;">${pesos(v)}</div></td>`
}).join('<td style="width:6px"></td>')}</tr></table>`
// Lista separada por secciones (dentro de cada sección, por día si son varios días)
function porSecciones(xs, conDias) {
  return SECCIONES.map(sc => {
    const ys = xs.filter(x => sc.tipos.includes(x.tipo))
    if (!ys.length) return ''
    let html = titulo(`${sc.i} ${sc.t} · ${pesos(suma(ys))}`)
    if (!conDias) return html + tabla(ys) + '<div style="height:16px"></div>'
    for (const f of [...new Set(ys.map(x => x.fecha))]) {
      const zs = ys.filter(x => x.fecha === f)
      html += subtitulo(may(fechaTexto(f)), pesos(suma(zs))) + tabla(zs)
    }
    return html + '<div style="height:16px"></div>'
  }).join('')
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end()
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).end()
  if (!process.env.PUSH_SECRET) return res.status(500).json({ ok: false, error: 'Falta PUSH_SECRET' })

  const hoy = hoyISO()
  const esLunes = diaDe(hoy) === 1
  const { data, error } = await supabase.rpc('fin_agenda_datos', { p_secreto: process.env.PUSH_SECRET, p_desde: sumar(hoy, -20), p_hasta: sumar(hoy, 6) })
  if (error) return res.status(500).json({ ok: false, error: error.message })

  const todo = agenda(data, sumar(hoy, -20), sumar(hoy, 6), { personal: true })
  const deHoy = todo.filter(x => x.fecha === hoy && !x.hecho)
  const vencidos = todo.filter(x => x.fecha < hoy && !x.hecho && x.tipo !== 'compra' && x.tipo !== 'personal')
  const totalHoy = suma(deHoy)

  let cuerpo = titulo(`📅 PAGOS DE HOY · ${fechaTexto(hoy).toUpperCase()}`)
  if (deHoy.length) cuerpo += resumen(deHoy) + porSecciones(deHoy, false) + totalBox('TOTAL A PAGAR HOY', pesos(totalHoy))
  else cuerpo += `<p style="color:#16a34a;font-size:14px;margin:0 0 26px;">Hoy no hay pagos programados. ✅</p>`
  if (vencidos.length) cuerpo += titulo('⚠️ VENCIDOS SIN REGISTRAR') + tabla(vencidos) + totalBox('VENCIDO', pesos(suma(vencidos)))

  if (esLunes) {
    const semana = todo.filter(x => x.fecha >= hoy && x.fecha <= sumar(hoy, 6) && !x.hecho)
    cuerpo += '<div style="height:10px"></div>' + titulo(`🗓️ PROGRAMACIÓN DE LA SEMANA · ${fechaTexto(hoy)} al ${fechaTexto(sumar(hoy, 6))}`.toUpperCase()) +
      (semana.length ? resumen(semana) + porSecciones(semana, true) + totalBox('TOTAL DE LA SEMANA', pesos(suma(semana))) : '<p style="color:#888;font-size:14px;">Sin pagos esta semana.</p>')
  }

  const r = await resend.emails.send({
    from: FROM, to: PARA,
    subject: `${esLunes ? '🗓️ Pagos de la semana' : '📅 Pagos de hoy'} · ${fechaTexto(hoy)}${totalHoy ? ' · hoy ' + pesos(totalHoy) : ''}`,
    html: plantilla(esLunes ? 'PAGOS DE HOY Y DE LA SEMANA' : `PAGOS DEL DÍA · ${fechaTexto(hoy).toUpperCase()}`, cuerpo),
  })
  res.status(r.error ? 500 : 200).json({ ok: !r.error, hoy: deHoy.length, vencidos: vencidos.length, semanal: esLunes, error: r.error?.message })
}
