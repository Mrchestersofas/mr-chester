// Archivo: src/lib/seccionesMaterial.js
// Secciones que reciben y responden por materia prima (Compras → Inventario y Taller → Materiales).
// Enlonado existe solo para materiales; en producción sigue el flujo de etapas.js.

export const SECCIONES_MAT = [
  { key: 'estructura', label: 'Esqueletería', emoji: '🪵' },
  { key: 'enlonado', label: 'Enlonado', emoji: '🪢' },
  { key: 'espumado', label: 'Espumado', emoji: '🧽' },
  { key: 'corte_tela', label: 'Corte y costura', emoji: '✂️' },
  { key: 'tapizado', label: 'Tapizado', emoji: '🛋️' },
  { key: 'terminado', label: 'Terminado', emoji: '✨' },
]
export const nombreSeccion = k => SECCIONES_MAT.find(s => s.key === k)?.label || k || 'Sin sección'

export const num = n => Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 })
export function diasDesde(ts) { return ts ? Math.floor((Date.now() - new Date(ts).getTime()) / 86400000) : null }
export function haceTexto(ts) {
  const d = diasDesde(ts)
  if (d === null) return 'nunca'
  return d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`
}

/* Semáforo del responsable:
   🟢 contó en los últimos 7 días y no tiene nada viejo sin recibir
   🟡 aún no ha contado, lleva más de 7 días sin contar, o hay avisos por revisar
   🔴 más de 14 días sin contar o un pedido lleva más de 3 días sin confirmar */
export function semaforo(s) {
  const d = diasDesde(s.ultimo_conteo)
  const viejos = (s.por_recibir || []).filter(x => diasDesde(x.fecha + 'T12:00:00Z') > 3)
  if ((d !== null && d > 14) || viejos.length) return { color: 'rojo', icono: '🔴', texto: viejos.length ? `${viejos.length} sin confirmar hace +3 días` : `${d} días sin contar` }
  if (d === null) return { color: 'amarillo', icono: '🟡', texto: 'Aún no ha contado' }
  if (d > 7) return { color: 'amarillo', icono: '🟡', texto: `${d} días sin contar` }
  if ((s.diferencias || []).length) return { color: 'amarillo', icono: '🟡', texto: 'Llegó distinto a lo pedido' }
  return { color: 'verde', icono: '🟢', texto: 'Al día' }
}
