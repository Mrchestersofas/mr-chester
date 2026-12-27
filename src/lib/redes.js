// Ayudas compartidas de Redes (semana y campañas)
import { supabase } from '@/lib/supabase'

export const bogota = d => new Date(new Date(d).getTime() - 5 * 3600 * 1000) // hora de Bogotá en campos UTC
export const diaISO = d => bogota(d).toISOString().slice(0, 10)
export const horaTxt = d => bogota(d).toISOString().slice(11, 16)
export const hora12 = hhmm => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}` }

// Versión vertical 9:16 para historias: la foto completa al centro sobre un fondo difuminado de ella misma,
// para que Instagram no la recorte.
export function cargarImagen(src) {
  return new Promise((ok, mal) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = mal; im.src = src })
}
export async function versionHistoria(src) {
  const im = await cargarImagen(src)
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  // Fondo: la misma foto en miniatura y ampliada (queda difuminada en cualquier celular) y oscurecida
  const mini = document.createElement('canvas'); mini.width = 27; mini.height = 48
  const m = mini.getContext('2d'), cubre = Math.max(27 / im.width, 48 / im.height)
  m.drawImage(im, (27 - im.width * cubre) / 2, (48 - im.height * cubre) / 2, im.width * cubre, im.height * cubre)
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  g.drawImage(mini, 0, 0, W, H)
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, W, H)
  const cabe = Math.min(W / im.width, H / im.height)
  const w = im.width * cabe, h = im.height * cabe
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40
  g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h)
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9))
}
export async function subirHistoria(src) {
  const blob = await versionHistoria(src)
  const ruta = `historias/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  const up = await supabase.storage.from('redes').upload(ruta, blob, { contentType: 'image/jpeg', upsert: false })
  if (up.error) throw up.error
  return supabase.storage.from('redes').getPublicUrl(ruta).data.publicUrl
}

