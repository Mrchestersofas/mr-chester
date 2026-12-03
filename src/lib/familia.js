// Archivo: src/lib/familia.js
// Finanzas de la familia: categorías y "anotar hablando" ("Mercado D1 230 mil tarjeta Mónica").

export const CATS = [
  { key: 'mercado', nombre: 'Mercado', emoji: '🛒', color: '#2f855a' },
  { key: 'restaurantes', nombre: 'Restaurantes', emoji: '🍽️', color: '#c05621' },
  { key: 'casa', nombre: 'Casa', emoji: '🏠', color: '#2b6cb0' },
  { key: 'ninos', nombre: 'Niños', emoji: '👧', color: '#b83280' },
  { key: 'transporte', nombre: 'Transporte', emoji: '⛽', color: '#4a5568' },
  { key: 'salud', nombre: 'Salud', emoji: '💊', color: '#c53030' },
  { key: 'varios', nombre: 'Varios', emoji: '🛍️', color: '#805ad5' },
]
export const cat = k => CATS.find(c => c.key === k) || CATS[CATS.length - 1]
export const MEDIOS = [['tarjeta', '💳 Tarjeta'], ['efectivo', '💵 Efectivo'], ['transferencia', '📲 Transferencia']]

// Pagos fijos de Finanzas (fin_pagos personal) → categoría de la familia.
// Tarjetas y créditos NO se suman: lo que se compró con tarjeta ya se anota aquí (se contaría doble).
export function catFijo(p) {
  const c = (p.categoria || '').toLowerCase(), n = (p.concepto || '').toLowerCase()
  if (['tarjetas', 'créditos', 'creditos'].includes(c) || n === 'mercado') return null
  if (c === 'casa') return 'casa'
  if (c === 'colegio' || c === 'niños' || c === 'ninos') return 'ninos'
  if (c === 'transporte') return 'transporte'
  if (c === 'seguros' || c === 'salud') return 'salud'
  return 'varios'
}

export const pesos = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO')
export const corto = n => { n = Number(n) || 0; return n >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M' : n >= 1e3 ? '$' + Math.round(n / 1e3) + ' mil' : pesos(n) }

const pad = n => String(n).padStart(2, '0')
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hoyKey = () => keyOf(new Date())
export const ayerKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return keyOf(d) }

const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const PALABRAS = [
  ['mercado', ['mercado', 'supermercado', 'd1', 'ara', 'exito', 'carulla', 'jumbo', 'olimpica', 'makro', 'pricesmart', 'plaza', 'fruver', 'verduras', 'frutas', 'panaderia', 'pan', 'carne', 'carniceria', 'surtimax', 'colsubsidio', 'oxxo', 'tienda']],
  ['transporte', ['gasolina', 'tanqueo', 'tanquear', 'uber', 'taxi', 'didi', 'cabify', 'indriver', 'parqueadero', 'parqueo', 'peaje', 'peajes', 'lavado', 'carro', 'llantas', 'taller', 'soat', 'transporte', 'transmilenio']],
  ['salud', ['farmacia', 'drogueria', 'medico', 'doctor', 'cita', 'medicamento', 'medicamentos', 'remedio', 'remedios', 'odontologo', 'dentista', 'laboratorio', 'gym', 'gimnasio', 'salud', 'cruz verde', 'farmatodo', 'pastillas', 'vacuna']],
  ['ninos', ['ninos', 'nino', 'nina', 'jacky', 'stephanie', 'steffi', 'colegio', 'utiles', 'juguete', 'juguetes', 'clase', 'clases', 'cumpleanos', 'bar mitzvah', 'piñata', 'uniforme', 'excursion']],
  ['casa', ['casa', 'aseo', 'ferreteria', 'homecenter', 'arreglo', 'plomero', 'electricista', 'luz', 'agua', 'gas', 'internet', 'administracion', 'lucellis', 'lavanderia', 'muebles', 'decoracion']],
  ['restaurantes', ['restaurante', 'almuerzo', 'almorzar', 'comida', 'cena', 'comer', 'desayuno', 'brunch', 'crepes', 'cafe', 'starbucks', 'juan valdez', 'domicilio', 'domicilios', 'rappi', 'ifood', 'pizza', 'hamburguesa', 'hamburguesas', 'sushi', 'helado', 'helados', 'postre', 'bar', 'trago', 'tragos', 'cerveza', 'wok', 'el corral', 'frisby', 'kfc', 'mcdonalds']],
]

const UNI = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 }

// Lee el valor en pesos: "230 mil", "230.000", "$230,000", "1 millón 200", "un millón y medio", "80 lucas"
function numerosEnPalabras(texto) {
  let n = ' ' + sinTildes(texto) + ' '
  // palabras → números ("ochenta" → 80, "un" → 1, "y medio" → .5)
  n = n.replace(/\b(\d+)\s+(?:millones|millon)\s+y\s+medio\b/g, (_, a) => ` ${a}.5 millones `)
  n = n.replace(/\b([a-z]+)\b/g, w => (w in UNI ? String(UNI[w]) : w))
  n = n.replace(/\b(\d+)\s+(?:millones|millon)\s+y\s+medio\b/g, (_, a) => ` ${a}.5 millones `)
  // "200 50 mil" (doscientos cincuenta mil) → 250 mil
  n = n.replace(/\b(\d00)\s+(?:y\s+)?(\d{1,2})\s+(mil|lucas)\b/g, (_, a, b, u) => `${Number(a) + Number(b)} ${u}`)
  n = n.replace(/\b(\d0)\s+y\s+(\d)\s+(mil|lucas)\b/g, (_, a, b, u) => `${Number(a) + Number(b)} ${u}`)
  return n
}
export function leerValor(texto) {
  const n = numerosEnPalabras(texto)
  let m
  if ((m = n.match(/(\d+(?:[.,]\d+)?)\s*(?:millones|millon|palos?)\b(?:\s*(?:y\s*)?(\d+(?:[.,]\d+)?)\s*(mil|lucas)?)?/))) {
    let v = parseFloat(m[1].replace(',', '.')) * 1e6
    if (m[2]) { const r = parseFloat(m[2].replace(',', '.')); v += m[3] ? r * 1e3 : (r < 1000 ? r * 1e3 : r) }
    return { valor: Math.round(v), hallado: m[0] }
  }
  if ((m = n.match(/(\d+(?:[.,]\d+)?)\s*(?:mil|lucas|k)\b(?:\s*pesos)?/))) return { valor: Math.round(parseFloat(m[1].replace(',', '.')) * 1e3), hallado: m[0] }
  if ((m = n.match(/\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,})(?:\s*pesos)?/))) return { valor: Number(m[1].replace(/[.,]/g, '')), hallado: m[0] }
  if ((m = n.match(/\$?\s*(\d{1,3})(?:\s*pesos)?\b/))) {
    const x = Number(m[1]); return { valor: x < 1000 ? x * 1000 : x, hallado: m[0] } // "80" casi siempre es 80 mil
  }
  return { valor: null, hallado: null }
}

/* "Mercado D1 230 mil tarjeta Mónica" → { valor, categoria, medio, quien, pago_empresa, fecha, descripcion } */
export function leerGasto(texto, yo = 'Joseph') {
  const n = ' ' + sinTildes(texto) + ' '
  const out = { valor: null, categoria: null, medio: null, quien: null, pago_empresa: false, fecha: null, descripcion: '' }
  out.valor = leerValor(texto).valor

  let mejor = null
  for (const [k, ws] of PALABRAS) for (const w of ws) {
    const m = n.match(new RegExp(`\\b${w}\\b`))
    if (m && (mejor === null || m.index < mejor.i)) mejor = { k, i: m.index }
  }
  out.categoria = mejor ? mejor.k : null

  if (/\befectivo\b|\bcash\b/.test(n)) out.medio = 'efectivo'
  else if (/\btransferencia\b|\bnequi\b|\bdaviplata\b|\bpse\b|\btransferi\b/.test(n)) out.medio = 'transferencia'
  else if (/\btarjeta\b|\bcredito\b|\bdebito\b/.test(n)) out.medio = 'tarjeta'

  if (/\bmonica\b|\bmoni\b/.test(n)) out.quien = 'Mónica'
  else if (/\bjoseph\b|\byo\b/.test(n)) out.quien = 'Joseph'
  if (/\bempresa\b|\bchester\b|\bmr\.? chester\b/.test(n)) out.pago_empresa = true
  if (/\bayer\b/.test(n)) out.fecha = ayerKey()

  // Descripción: lo que queda sin el valor ni las palabras de control
  let d = numerosEnPalabras(texto)
  const h = leerValor(texto).hallado
  if (h) d = d.replace(h.trim(), ' ')
  d = d.replace(/\b(con |en |de |pago |pagado |pague |pagamos )?(la |el )?(tarjeta|efectivo|transferencia|nequi|daviplata|pse|credito|debito)( de)?\b/g, ' ')
    .replace(/\b(por |de |la )?(monica|moni|joseph)\b/g, ' ').replace(/\b(lo pago |pago )?(la )?(empresa|mr\.? chester|chester)\b/g, ' ')
    .replace(/\b(ayer|hoy|pesos|gaste|gastamos|gasto|compre|compramos)\b/g, ' ')
    .replace(/\s+/g, ' ').trim()
  // recupera mayúsculas/tildes del original cuando se puede
  const orig = texto.split(/\s+/)
  out.descripcion = d.split(' ').filter(Boolean).map(w => orig.find(o => sinTildes(o).replace(/[^a-z0-9ñ]/g, '') === w) || w).join(' ')
  out.descripcion = out.descripcion.replace(/^./, c => c.toUpperCase())
  return out
}
