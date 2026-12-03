// Archivo: src/pages/api/agenda-pagos.js
// Cron: todos los días 9:05 a. m. Colombia (14:05 UTC). Correo a Mónica con los pagos de la empresa
// programados para hoy (nómina, arriendos y fijos, compras de materia prima) y lo vencido sin pagar.
// Los lunes manda además la programación de toda la semana.
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { agenda, pesos, hoyISO, sumar, diaDe, fechaTexto, ICONO } from '@/lib/agendaPagos'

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
  <td style="${td}text-align:right;font-weight:700;white-space:nowrap;vertical-align:top;">${pesos(x.valor)}</td></tr>`).join('')}</table>`

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end()
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).end()
  if (!process.env.PUSH_SECRET) return res.status(500).json({ ok: false, error: 'Falta PUSH_SECRET' })

  const hoy = hoyISO()
  const esLunes = diaDe(hoy) === 1
  const { data, error } = await supabase.rpc('fin_agenda_datos', { p_secreto: process.env.PUSH_SECRET, p_desde: sumar(hoy, -20), p_hasta: sumar(hoy, 6) })
  if (error) return res.status(500).json({ ok: false, error: error.message })

  const todo = agenda(data, sumar(hoy, -20), sumar(hoy, 6))
  const deHoy = todo.filter(x => x.fecha === hoy && !x.hecho)
  const vencidos = todo.filter(x => x.fecha < hoy && !x.hecho && x.tipo !== 'compra')
  const totalHoy = deHoy.reduce((s, x) => s + x.valor, 0)

  let cuerpo =
    titulo(`📅 PAGOS DE HOY · ${fechaTexto(hoy).toUpperCase()}`) +
    (deHoy.length ? tabla(deHoy) + totalBox('A PAGAR HOY', pesos(totalHoy)) : `<p style="color:#16a34a;font-size:14px;margin:0 0 26px;">Hoy no hay pagos programados. ✅</p>`)
  if (vencidos.length) cuerpo += titulo('⚠️ VENCIDOS SIN REGISTRAR') + tabla(vencidos) + totalBox('VENCIDO', pesos(vencidos.reduce((s, x) => s + x.valor, 0)))

  if (esLunes) {
    const semana = todo.filter(x => x.fecha >= hoy && x.fecha <= sumar(hoy, 6) && !x.hecho)
    const dias = [...new Set(semana.map(x => x.fecha))]
    cuerpo += titulo('🗓️ PROGRAMACIÓN DE LA SEMANA') +
      (dias.length ? dias.map(f => {
        const xs = semana.filter(x => x.fecha === f)
        return `<p style="margin:14px 0 4px;font-size:13px;font-weight:700;">${may(fechaTexto(f))} · ${pesos(xs.reduce((s, x) => s + x.valor, 0))}</p>` + tabla(xs)
      }).join('') : '<p style="color:#888;font-size:14px;">Sin pagos esta semana.</p>') +
      '<div style="height:14px"></div>' + totalBox('TOTAL DE LA SEMANA', pesos(semana.reduce((s, x) => s + x.valor, 0)))
  }

  const r = await resend.emails.send({
    from: FROM, to: PARA,
    subject: `${esLunes ? '🗓️ Pagos de la semana' : '📅 Pagos de hoy'} · ${fechaTexto(hoy)}${totalHoy ? ' · hoy ' + pesos(totalHoy) : ''}`,
    html: plantilla(esLunes ? 'PAGOS DE HOY Y DE LA SEMANA' : `PAGOS DEL DÍA · ${fechaTexto(hoy).toUpperCase()}`, cuerpo),
  })
  res.status(r.error ? 500 : 200).json({ ok: !r.error, hoy: deHoy.length, vencidos: vencidos.length, semanal: esLunes, error: r.error?.message })
}
