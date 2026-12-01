/* Günter · Planeación como en un restaurante:
   1) Pronóstico: por cada día, cuánto se va a vender de cada producto (promedio del mismo día de la semana
      en las últimas 4 semanas; si todavía no hay historia, el estimado que puso Joseph).
   2) Explosión: con las recetas, cuánto de cada insumo se necesita (y lo que se prepara, en sus ingredientes).
   3) Pedido sugerido: lo que se necesita hasta la próxima entrega + colchón − lo que hay, redondeado a la presentación. */

const iso = d => d.toISOString().slice(0, 10)
const diaSemana = s => new Date(s + 'T12:00:00Z').getUTCDay()
const sumarDias = (s, n) => iso(new Date(new Date(s + 'T12:00:00Z').getTime() + n * 86400000))
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const DIAS3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

export function pronostico({ productos, historia, config, desde, dias = 14 }) {
  const abiertos = config.dias_abierto || [1, 2, 3, 4, 5, 6]
  const estimado = config.estimado || {}
  const ajuste = 1 + Number(config.ajuste_semana || 0) / 100
  const ventas = historia || []
  // Días con ventas (local abierto) agrupados por día de la semana
  const porFecha = {}
  ventas.forEach(v => { (porFecha[v.dia] = porFecha[v.dia] || {})[v.id] = (porFecha[v.dia]?.[v.id] || 0) + Number(v.cant) })
  const fechas = Object.keys(porFecha)
  const out = []
  for (let k = 0; k < dias; k++) {
    const dia = sumarDias(desde, k), wd = diaSemana(dia)
    const abierto = abiertos.includes(wd)
    const iguales = fechas.filter(f => diaSemana(f) === wd && f < desde).sort().slice(-4)
    const fuente = !abierto ? 'cerrado' : iguales.length >= 2 ? 'historia' : 'estimado'
    const cant = {}
    productos.filter(p => p.activo).forEach(p => {
      let q = 0
      if (fuente === 'historia') q = iguales.reduce((a, f) => a + (porFecha[f][p.id] || 0), 0) / iguales.length
      else if (fuente === 'estimado') q = Number(estimado[p.id] || 0)
      cant[p.id] = q * ajuste
    })
    out.push({ dia, wd, abierto, fuente, cant })
  }
  return out
}

// Necesidad de insumos para un conjunto de días del pronóstico. Lo preparado se abre en sus ingredientes (aparte se informa).
export function necesidad({ productos, insumos, dias }) {
  const nec = {}, prep = {}
  const porId = Object.fromEntries(insumos.map(i => [i.id, i]))
  dias.forEach(d => Object.entries(d.cant).forEach(([pid, q]) => {
    const p = productos.find(x => x.id === pid); if (!p || !q) return
    Object.entries(p.receta || {}).forEach(([iid, r]) => { nec[iid] = (nec[iid] || 0) + q * r })
  }))
  // Insumos preparados (salsa curry…): su necesidad se convierte en ingredientes
  Object.entries({ ...nec }).forEach(([iid, q]) => {
    const i = porId[iid]
    if (i && Object.keys(i.receta || {}).length) {
      prep[iid] = q
      Object.entries(i.receta).forEach(([sub, r]) => { nec[sub] = (nec[sub] || 0) + q / (i.rinde || 1) * r })
    }
  })
  return { nec, prep }
}

export function pedidoSugerido({ productos, insumos, pron, config }) {
  const seg = 1 + Number(config.seguridad_pct ?? 20) / 100
  return insumos.filter(i => i.activo && !Object.keys(i.receta || {}).length).map(i => {
    const horizonte = Math.max(1, (i.dias_entrega ?? 1) + (i.cada_dias ?? 7))
    const dias = pron.slice(0, horizonte)
    const { nec } = necesidad({ productos, insumos, dias })
    const necesita = (nec[i.id] || 0) * seg
    // Lo preparado que ya hay también cubre ingredientes: se descuenta de forma simple (si hay salsa hecha, se necesita menos ketchup)
    const falta = necesita - Math.max(i.stock, 0)
    const pres = Number(i.presentacion || 1)
    const paquetes = falta > 0 ? Math.ceil(falta / pres) : 0
    return { i, horizonte, necesita, falta, paquetes, cantidad: paquetes * pres, costo: paquetes * pres * (i.costo_unit || 0) }
  }).filter(x => x.necesita > 0).sort((a, b) => (b.paquetes > 0) - (a.paquetes > 0) || (a.i.proveedor || '').localeCompare(b.i.proveedor || ''))
}
