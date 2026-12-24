// Plantilla de correo de Mr. Chester (encabezado negro y dorado) y utilidades compartidas
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const primerNombre = n => { const x = String(n || '').trim().split(/\s+/)[0] || ''; return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() }
export const parrafo = t => `<p style="margin:0 0 18px;color:#444;font-size:15px;line-height:1.75;font-family:Arial,sans-serif;">${t}</p>`
export const URL_SEGUIMIENTO = 'https://seguimiento.mrchester.com.co'
export const WHATSAPP = '323 245 2121'
export const TEMAS = { entrega: 'Fecha o día de entrega', pagos: 'Pagos y saldo', direccion: 'Cambio de dirección o datos', garantia: 'Garantía o arreglo', otro: 'Otro tema' }

export function correoBase({ titulo, cuerpo }) {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Mr. Chester</title></head>
<body style="margin:0;padding:0;background-color:#f4f1eb;font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f1eb;padding:40px 20px;"><tr><td align="center">
<table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;">
  <tr><td style="background-color:#1a1a1a;padding:36px 40px 28px;text-align:center;border-radius:8px 8px 0 0;">
    <h1 style="margin:0;color:#C9A84C;font-size:30px;font-weight:700;letter-spacing:6px;font-family:Georgia,serif;">MR. CHESTER</h1>
    <p style="margin:6px 0 0;color:#C9A84C;font-size:11px;letter-spacing:4px;font-family:Arial,sans-serif;">SOFÁS QUE HABLAN DE TI.</p>
  </td></tr>
  <tr><td style="background-color:#ffffff;padding:44px 40px 36px;">
    ${titulo ? `<h2 style="margin:0 0 22px;color:#1a1a1a;font-size:24px;font-family:Georgia,serif;font-weight:normal;">${titulo}</h2>` : ''}
    ${cuerpo}
    <p style="margin:26px 0 0;color:#1a1a1a;font-size:16px;font-family:Georgia,serif;">Con cariño,<br><strong>El equipo de Mr. Chester</strong></p>
  </td></tr>
  <tr><td style="background-color:#111;padding:20px 40px;text-align:center;border-radius:0 0 8px 8px;">
    <p style="margin:0 0 4px;color:#C9A84C;font-size:11px;letter-spacing:2px;font-family:Arial,sans-serif;">MR. CHESTER · CENTRO DE EXPERIENCIA: CRA 19A #85-69, BOGOTÁ</p>
    <p style="margin:6px 0 0;color:#666;font-size:11px;font-family:Arial,sans-serif;">Seguimiento: seguimiento.mrchester.com.co · WhatsApp ${WHATSAPP} · @mrchestersofas</p>
  </td></tr>
</table></td></tr></table></body></html>`
}

export function boton(href, texto) {
  return `<table cellpadding="0" cellspacing="0" style="margin:6px 0 24px;"><tr><td style="background:#C9A84C;border-radius:6px;"><a href="${href}" style="display:inline-block;padding:14px 26px;color:#1a1a1a;font-weight:700;font-size:15px;text-decoration:none;font-family:Arial,sans-serif;">${texto}</a></td></tr></table>`
}

// Verifica la sesión del ERP. Devuelve el cliente de Supabase con esa sesión, o null.
export async function sesionERP(req, createClient) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) return null
  return supabase
}
