// Disculpa de fin de año (dic 2026), compartida por Pedidos y Atención al cliente.
// Con saldo: 10% de descuento sobre el saldo. Sin saldo: transporte gratis.
// El correo sale primero; solo si sale bien se aplica el beneficio en el pedido.
import { supabase } from '@/lib/supabase'

export const MARCA_DISC = '[Disculpa dic 2026]'

const saldoDe = p => Math.max(0, Number(p.precio_venta || 0) - Number(p.abono || 0))
const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')

export function yaTieneDisculpa(items) {
  return (items || []).some(p => String(p.observaciones || '').includes(MARCA_DISC))
}

export function resumenDisculpa(items) {
  const saldo = (items || []).reduce((a, p) => a + saldoDe(p), 0)
  const descuento = (items || []).reduce((a, p) => a + Math.round(saldoDe(p) * 0.10), 0)
  return { saldo, descuento, nuevoSaldo: saldo - descuento }
}

// items: filas de pedidos (id, estado, precio_venta, abono, observaciones). Se vuelven a leer de la base.
export async function enviarDisculpa({ items, cliente, numero, fecha }) {
  const ids = (items || []).map(p => p.id).filter(Boolean)
  if (!cliente?.email) return { ok: false, error: 'El cliente no tiene correo.' }
  const { data: frescos, error: e0 } = await supabase.from('pedidos').select('id, estado, precio_venta, abono, observaciones').in('id', ids)
  if (e0) return { ok: false, error: e0.message }
  const lista = frescos && frescos.length ? frescos : items
  if (yaTieneDisculpa(lista)) return { ok: false, ya: true, error: 'Este pedido ya tiene la disculpa.' }
  const { saldo, descuento, nuevoSaldo } = resumenDisculpa(lista)

  let j = {}
  try {
    const r = await fetch('/api/enviar-disculpa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cliente, numero, saldo, descuento, nuevoSaldo, fecha: fecha || '' }) })
    j = await r.json().catch(() => ({}))
  } catch (e) { j = { error: e.message } }

  if (!j.cliente_ok) {
    if (lista[0]) await supabase.from('historial_estados').insert({ pedido_id: lista[0].id, estado_anterior: lista[0].estado, estado_nuevo: lista[0].estado, nota: `No se pudo enviar la disculpa: ${j.error || 'sin detalle'}` })
    return { ok: false, error: j.error || 'No se pudo enviar el correo.' }
  }

  for (const p of lista) {
    const d = Math.round(saldoDe(p) * 0.10)
    const nota = saldo > 0 ? (d > 0 ? `${MARCA_DISC} Descuento 10% del saldo: -${pesos(d)}` : MARCA_DISC) : `${MARCA_DISC} Transporte gratis`
    const cambios = { observaciones: [String(p.observaciones || '').trim(), nota].filter(Boolean).join(' · ') }
    if (d > 0) cambios.precio_venta = Number(p.precio_venta) - d
    await supabase.from('pedidos').update(cambios).eq('id', p.id)
  }
  if (lista[0]) await supabase.from('historial_estados').insert({ pedido_id: lista[0].id, estado_anterior: lista[0].estado, estado_nuevo: lista[0].estado,
    nota: saldo > 0 ? `Disculpa enviada por correo a ${cliente.email}: 10% sobre el saldo, de ${pesos(saldo)} a ${pesos(nuevoSaldo)}` : `Disculpa enviada por correo a ${cliente.email}: transporte gratis` })
  return { ok: true, saldo, descuento, nuevoSaldo }
}
