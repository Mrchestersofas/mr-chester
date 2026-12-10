// Archivo: src/lib/agendaPagos.js
// Calendario de pagos de la empresa: pagos fijos de Finanzas + compras de materia prima (por día
// de la semana de cada proveedor) + nómina (cada empleado en su propio día). Lo usan la página de
// Finanzas y el correo diario a Mónica (/api/agenda-pagos).

export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
export const hoyISO = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
export function sumar(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const diaDe = iso => new Date(iso + 'T12:00:00Z').getUTCDay()
export function fechaTexto(iso) { const d = new Date(iso + 'T12:00:00Z'); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}` }
function finDeMes(y, m) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }
export function fecha(y, m, d) { const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12; return `${yy}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(d, finDeMes(yy, mm))).padStart(2, '0')}` }

/** Fechas en que toca un pago fijo (fin_pagos) entre `desde` y `hasta`. */
export function ocurrencias(p, desde, hasta) {
  const out = []
  const [y0, m0] = desde.split('-').map(Number)
  const meses = []
  for (let k = -1; k < 15; k++) meses.push([y0, m0 - 1 + k])
  const add = d => { if (d >= desde && d <= hasta) out.push(d) }
  if (p.frecuencia === 'mensual' && p.dia) meses.forEach(([y, m]) => add(fecha(y, m, p.dia)))
  if (p.frecuencia === 'quincenal' && p.dia) meses.forEach(([y, m]) => { add(fecha(y, m, p.dia)); if (p.dia2) add(fecha(y, m, p.dia2)) })
  if (p.frecuencia === 'bimestral' && p.dia) meses.forEach(([y, m]) => { const mm = ((m % 12) + 12) % 12; if (!p.mes || (mm - (p.mes - 1) + 12) % 2 === 0) add(fecha(y, m, p.dia)) })
  if (p.frecuencia === 'anual' && p.dia && p.mes) meses.forEach(([y, m]) => { if (((m % 12) + 12) % 12 === p.mes - 1) add(fecha(y, m, p.dia)) })
  if (p.frecuencia === 'semanas' && p.fecha_base) { const n = 7 * (p.intervalo || 1); let d = p.fecha_base; let g = 0; while (d < desde && g++ < 500) d = sumar(d, n); while (d <= hasta && g++ < 1000) { add(d); d = sumar(d, n) } }
  if (p.frecuencia === 'unica' && p.fecha_base) add(p.fecha_base)
  return [...new Set(out)].sort()
}

export const totalProv = p => (p.insumos || []).filter(i => i.activo !== false).reduce((a, i) => a + Number(i.precio) * Number(i.cantidad), 0) + Number(p.costo_fijo || 0)

// La nómina se registra por quincena (periodo = día 5 o 20 del mes), pero cada empleado
// tiene su propio día de pago: dia_pago1 para la quincena del 5 y dia_pago2 para la del 20.
export const nominaPorEmpleado = emps => (emps || []).some(e => e.activo && e.dia_pago1)
const esNominaGlobal = p => /^nómina quincenal/i.test(p.concepto || '')

/**
 * Lista de lo que hay que pagar entre `desde` y `hasta`.
 * d = { pagos, movs, provs, compras, emps, nomPagos }
 * Cada item: { key, fecha, tipo: 'pago' | 'compra' | 'nomina', concepto, detalle, valor, hecho, hechoTexto, p, per, emp }
 */
export function agenda(d, desde, hasta, opts = {}) {
  const items = []
  const porEmpleado = nominaPorEmpleado(d.emps)

  // 1. Pagos fijos (arriendos, servicios, contador…)
  for (const p of (d.pagos || []).filter(p => p.activo && (p.ambito === 'empresa' || (opts.personal && p.ambito === 'personal')))) {
    if (porEmpleado && esNominaGlobal(p)) continue
    for (const per of ocurrencias(p, desde, hasta)) {
      const mv = (d.movs || []).find(m => m.pago_id === p.id && m.periodo === per)
      items.push({ key: 'p' + p.id + per, fecha: per, tipo: p.ambito === 'personal' ? 'personal' : 'pago', concepto: p.concepto, detalle: [p.categoria, p.medio, p.estimado ? 'aprox.' : ''].filter(Boolean).join(' · '), valor: Number(p.valor) || 0, hecho: !!mv, hechoTexto: mv ? `pagado ${pesos(mv.valor)}` : '', p, per, mv })
    }
  }

  // 2. Nómina: cada empleado en su día
  if (porEmpleado) {
    const [y0, m0] = desde.split('-').map(Number)
    for (let k = -1; k < 4; k++) for (const q of [5, 20]) {
      const periodo = fecha(y0, m0 - 1 + k, q)
      const [py, pm] = periodo.split('-').map(Number)
      for (const e of d.emps.filter(e => e.activo && e.dia_pago1)) {
        const dia = q === 5 ? e.dia_pago1 : (e.dia_pago2 || e.dia_pago1 + 15)
        const f = fecha(py, pm - 1, dia)
        if (f < desde || f > hasta) continue
        const pg = (d.nomPagos || []).find(x => x.empleado_id === e.id && x.periodo === periodo)
        items.push({ key: 'n' + e.id + periodo, fecha: f, tipo: 'nomina', concepto: `Nómina ${e.nombre}`, detalle: `${e.cargo || 'Empleado'} · quincena del ${q}`, valor: Number(e.salario) / 2, hecho: !!pg, hechoTexto: pg ? `pagado ${pesos(pg.total)}` : '', emp: e, per: periodo })
      }
    }
  }

  // 3. Compras de materia prima (días fijos de cada proveedor)
  for (let f = desde; f <= hasta; f = sumar(f, 1)) {
    for (const p of (d.provs || []).filter(p => p.activo !== false && (p.dias || []).includes(diaDe(f)))) {
      const hechos = (d.compras || []).filter(c => c.proveedor_id === p.id && c.fecha === f)
      const real = hechos.reduce((s, c) => s + Number(c.total || 0), 0)
      items.push({ key: 'c' + p.id + f, fecha: f, tipo: 'compra', concepto: `Compra ${p.nombre}`, detalle: 'Materia prima · aprox.', valor: hechos.length ? real : totalProv(p), hecho: hechos.length > 0, hechoTexto: hechos.length ? `pedido ${pesos(real)}` : '', prov: p })
    }
  }

  const orden = { nomina: 0, pago: 1, compra: 2, personal: 3 }
  return items.sort((a, b) => a.fecha.localeCompare(b.fecha) || orden[a.tipo] - orden[b.tipo] || a.concepto.localeCompare(b.concepto))
}

export const ICONO = { pago: '🏢', compra: '🛒', nomina: '👷', personal: '🏠' }

// Secciones para el correo de Mónica: materia prima, gastos de la empresa (fijos + nómina) y personales
export const SECCIONES = [
  { k: 'materia', t: 'MATERIA PRIMA', i: '🛒', tipos: ['compra'] },
  { k: 'empresa', t: 'GASTOS DE LA EMPRESA', i: '🏢', tipos: ['pago', 'nomina'] },
  { k: 'personal', t: 'PERSONALES', i: '🏠', tipos: ['personal'] },
]

/** Texto para mandar por WhatsApp */
export function textoWhatsApp(items, titulo) {
  const pend = items.filter(x => !x.hecho)
  if (!pend.length) return `*${titulo}*\n\nNo hay pagos pendientes. ✅`
  const dias = [...new Set(pend.map(x => x.fecha))]
  const total = pend.reduce((s, x) => s + x.valor, 0)
  return `*${titulo}*\n` + dias.map(f => {
    const xs = pend.filter(x => x.fecha === f)
    const t = fechaTexto(f)
    return `\n*${t.charAt(0).toUpperCase() + t.slice(1)}* · ${pesos(xs.reduce((s, x) => s + x.valor, 0))}\n` + xs.map(x => `${ICONO[x.tipo]} ${x.concepto}: ${pesos(x.valor)}`).join('\n')
  }).join('\n') + `\n\n*Total: ${pesos(total)}*`
}
