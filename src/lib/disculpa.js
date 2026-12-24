// Disculpa de fin de año (dic 2026), compartida por Pedidos y Atención al cliente.
// Con saldo: 10% de descuento sobre el saldo. Sin saldo: transporte gratis.
// El correo sale primero; solo si sale bien se aplica el beneficio en el pedido.
import { supabase } from '@/lib/supabase'

async function tokenERP() { const { data } = await supabase.auth.getSession(); return data?.session?.access_token || '' }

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
    const r = await fetch('/api/enviar-disculpa', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await tokenERP() }, body: JSON.stringify({ cliente, numero, saldo, descuento, nuevoSaldo, fecha: fecha || '' }) })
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

// Corrección de fecha: vuelve a escribirle al cliente con la nueva fecha, sin aplicar otra vez el beneficio.
export async function corregirFechaDisculpa({ items, cliente, numero, fecha }) {
  const ids = (items || []).map(p => p.id).filter(Boolean)
  if (!cliente?.email) return { ok: false, error: 'El cliente no tiene correo.' }
  if (!fecha) return { ok: false, error: 'Escoge la nueva fecha.' }
  const { data: lista, error: e0 } = await supabase.from('pedidos').select('id, estado, precio_venta, abono, observaciones, fecha_entrega').in('id', ids)
  if (e0 || !lista?.length) return { ok: false, error: e0?.message || 'No se encontró el pedido.' }
  const obs = lista.map(p => String(p.observaciones || '')).join(' ')
  const transporte = /\[Disculpa dic 2026\] Transporte gratis/.test(obs)
  const descuento = [...obs.matchAll(/Descuento 10% del saldo: -\$([\d.]+)/g)].reduce((a, m) => a + Number(m[1].replace(/\./g, '')), 0)
  const nuevoSaldo = lista.reduce((a, p) => a + saldoDe(p), 0)
  const saldo = transporte ? 0 : nuevoSaldo + descuento
  let j = {}
  try {
    const r = await fetch('/api/enviar-disculpa', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await tokenERP() }, body: JSON.stringify({ cliente, numero, saldo, descuento, nuevoSaldo, fecha, correccion: true }) })
    j = await r.json().catch(() => ({}))
  } catch (e) { j = { error: e.message } }
  if (!j.cliente_ok) return { ok: false, error: j.error || 'No se pudo enviar el correo.' }
  for (const p of lista) {
    const antes = String(p.fecha_entrega || '').slice(0, 10)
    if (antes !== fecha) await supabase.from('pedidos').update({ fecha_entrega: fecha }).eq('id', p.id)
    await supabase.from('historial_estados').insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: `Corrección de fecha enviada por correo a ${cliente.email}: entrega del ${antes || 'sin fecha'} al ${fecha}.` })
  }
  return { ok: true }
}
