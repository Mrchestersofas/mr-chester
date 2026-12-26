// Símbolo de Campus 360: cuatro piezas alrededor de un punto central
import { NOCHE, ORBITA } from '@/lib/campus'

export default function Simbolo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox='0 0 40 40' aria-hidden='true'>
      <rect x='4' y='4' width='14' height='14' rx='4' fill={ORBITA} /><rect x='22' y='4' width='14' height='14' rx='4' fill='#fff' />
      <rect x='4' y='22' width='14' height='14' rx='4' fill='#fff' /><rect x='22' y='22' width='14' height='14' rx='4' fill={ORBITA} />
      <circle cx='20' cy='20' r='5' fill='#FF7A45' stroke={NOCHE} strokeWidth='2' />
    </svg>
  )
}
