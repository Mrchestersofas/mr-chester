// Archivo: src/lib/manual.js
// 📖 Manual de fábrica: medidas de corte por modelo y tamaño (en cm).
// Fuente: despiece de los kits de esqueleto y medidas de espumado dadas por la fábrica (dic 2026).
// null = falta la medida (se muestra como ❓ en el manual).

const CORTAS = [[12, 71], [2, 75], [2, 51]]

export const TAMANOS = ['1.80', '2.00', '2.20']

export const CHESTER = {
  '1.80': {
    largo: 180,
    estructura: [[4, 153], [2, 154.5], [1, 146], [2, 131.5], [2, 126], ...CORTAS],
    bastidores: { cant: 2, piezas: [[2, 57.5], [2, 53.7], [4, 49.2]] },
    asiento: { cant: 2, ancho: 57.5, fondo: 54 },
  },
  '2.00': {
    largo: 200,
    estructura: [[4, 173], [2, 174.5], [1, 166], [2, 151.5], [2, 146], ...CORTAS],
    bastidores: { cant: 3, piezas: [[2, 45], [2, 41.2], [4, 49.2]] },
    asiento: { cant: 3, ancho: 45, fondo: 53 },
  },
  '2.20': {
    largo: 220,
    estructura: [[4, 193], [2, 194.5], [1, 186], [2, 171.5], [2, 166], ...CORTAS],
    bastidores: { cant: 3, piezas: [[2, 52], [2, 48.2], [4, 49.2]] },
    asiento: { cant: 3, ancho: 53, fondo: 54 },
  },
}

// Chaperas gruesas (tabla 15 / 25) al frente de los brazos: medida y forma por confirmar
export const CHAPERAS = { cant: 2, alto: null, ancho: null, tabla: null }

export function espumado(t) {
  const m = CHESTER[t]
  return [
    {
      espuma: 'Rosada 8', color: '#F4C0D1', borde: '#993556',
      nota: 'Lámina de 2 × 1 m. Sobra una tira de 8 × 200 cm que se guarda para empates.',
      piezas: [
        { pieza: 'Espaldar', cant: 1, medida: `${Math.min(m.largo, 200)} × 92`, extra: m.largo > 200 ? `+ ${m.largo - 200} cm en tiras` : '', forma: 'Media luna a cada lado' },
        { pieza: 'Brazos', cant: 2, medida: '100 × 100', extra: '1 lámina partida por la mitad, sin sobrante', forma: 'Media luna por fuera' },
      ],
    },
    {
      espuma: 'Rosada 3', color: '#FBEAF0', borde: '#993556',
      piezas: [
        { pieza: 'Chaperas', cant: 2, medida: '12 × 200' },
        { pieza: 'Frente (abajo)', cant: 1, medida: `18 × ${m.largo}` },
      ],
    },
    {
      espuma: 'Gris 8', color: '#D3D1C7', borde: '#5F5E5A',
      nota: 'Van sobre los bastidores.',
      piezas: [{ pieza: 'Asientos', cant: m.asiento.cant, medida: `${String(m.asiento.ancho).replace('.', ',')} × ${m.asiento.fondo}` }],
    },
  ]
}

export const PENDIENTES = [
  { seccion: 'Esqueletería', que: 'Dónde va cada pieza de la estructura (foto o video del armado)' },
  { seccion: 'Esqueletería', que: 'Chaperas: alto × ancho, forma de la curva y si son tabla 15 o 25' },
  { seccion: 'Esqueletería', que: 'Orden de armado paso a paso' },
  { seccion: 'Espumado', que: 'Tamaño de la media luna (alto y cuánto entra)' },
  { seccion: 'Espumado', que: 'Dónde va pegante y dónde guata' },
]

export const num = n => String(n).replace('.', ',').replace(/,5$/, '½')
