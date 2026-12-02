// Archivo: src/lib/manual.js
// 📖 Manual de fábrica: medidas de corte por modelo y tamaño (en cm).
// Fuente: despiece de los kits de esqueleto y medidas de espumado dadas por la fábrica (dic 2026).
// null = falta la medida (se muestra como ❓ en el manual).

const CORTAS = [[12, 71], [2, 75], [2, 51]]

export const TAMANOS = ['1.80', '2.00', '2.20', 'Poltrona']

export const CHESTER = {
  '1.80': {
    largo: 180,
    estructura: [[4, 153], [2, 154.5], [1, 146], [2, 131.5], [2, 126], ...CORTAS, [6, 73], [9, 15]], // actualizado dic 2026
    bastidores: { cant: 2, piezas: [[2, 57.5], [2, 53.7], [4, 49.2]] },
    asiento: { cant: 2, ancho: 57.5, fondo: 54 },
  },
  '2.00': {
    largo: 200,
    estructura: [[4, 173], [2, 174.5], [1, 166], [2, 151.5], [2, 146], ...CORTAS, [6, 73], [9, 15]], // actualizado dic 2026
    bastidores: { cant: 3, piezas: [[2, 45], [2, 41.2], [4, 49.2]] },
    asiento: { cant: 3, ancho: 45, fondo: 53 },
  },
  '2.20': {
    largo: 220,
    estructura: [[4, 193], [2, 194.5], [1, 186], [2, 171.5], [2, 166], ...CORTAS, [8, 73], [12, 15]], // actualizado dic 2026
    bastidores: { cant: 3, piezas: [[2, 52], [2, 48.2], [4, 49.2]] },
    asiento: { cant: 3, ancho: 53, fondo: 54 },
  },
  Poltrona: {
    largo: null, // espuma de la poltrona: por documentar
    estructura: [[4, 93], [2, 94.5], [1, 86], [2, 71.5], [2, 66], ...CORTAS, [4, 73], [6, 15]], // actualizado dic 2026
    bastidores: { cant: 1, piezas: [[2, 56], [2, 52], [4, 49.2]] },
    asiento: null,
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
  { seccion: 'Tela', que: 'Moldes con medidas, metros por sofá y plano de tendido' },
  { seccion: 'Tela', que: 'Paso a paso de corte y costura' },
]

export const num = n => String(n).replace('.', ',').replace(/,5$/, '½')

// Paso a paso del corte de espuma (borrador para confirmar con espumado)
export function pasosEspumado(t) {
  const m = CHESTER[t], L = m.largo
  const largoEsp = L === 200 ? 'Deja el largo completo de 200 cm.' : L < 200 ? `Corta la lámina a ${L} cm de largo; el sobrante (${200 - L} cm) se guarda para empates.` : `Usa la lámina completa (200 cm) y completa los ${L - 200} cm que faltan pegando tiras de empate.`
  return [
    { titulo: 'Alista las láminas', texto: `Saca 2 láminas de rosada 8, 1 de rosada 3 y 1 de gris 8. Revisa que estén limpias y sin huecos.` },
    { titulo: 'Rosada 8 · tira de empates', texto: 'En la primera lámina marca 8 cm a lo largo de un borde y córtala. Esa tira de 8 × 200 se guarda para empates.' },
    { titulo: 'Rosada 8 · espaldar', texto: `Lo que queda (92 cm de ancho) es el espaldar. ${largoEsp}` },
    { titulo: 'Espaldar · medias lunas', texto: 'Marca la media luna en cada lado del espaldar con la plantilla y córtala.' },
    { titulo: 'Rosada 8 · brazos', texto: 'En la segunda lámina marca la mitad (100 cm) y córtala. Salen 2 brazos de 100 × 100; no sobra nada.' },
    { titulo: 'Brazos · medias lunas', texto: 'Marca la media luna en el lado de afuera de cada brazo y córtala.' },
    { titulo: 'Rosada 3 · chaperas y frente', texto: `A lo largo de la lámina marca 12, 12 y 18 cm. Corta 2 chaperas de 12 × 200 y el frente de 18 × ${L}. Lo que sobra se guarda para el siguiente sofá.` },
    { titulo: 'Gris 8 · asientos', texto: `Marca ${m.asiento.cant} asientos de ${String(m.asiento.ancho).replace('.', ',')} × ${m.asiento.fondo} en una esquina de la lámina (para que sobre un pedazo grande) y córtalos.` },
    { titulo: 'Marca y entrega', texto: 'Escribe en cada pieza el número del pedido y qué es (espaldar, brazo, asiento…). Deja todo junto para el siguiente paso.' },
  ]
}
