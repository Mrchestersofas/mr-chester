import { useState } from 'react'
import { CHESTER, TAMANOS, CHAPERAS, PENDIENTES, espumado, pasosEspumado, num } from '@/lib/manual'

/* 📖 Manual de fábrica: cómo se corta y arma cada sofá.
   Se usa en el ERP (/manual) y en el Taller (pestaña Manual). */

export default function Manual() {
  const [t, setT] = useState('2.00')
  const [sec, setSec] = useState('esq')
  const m = CHESTER[t]

  return (
    <div className='space-y-4'>
      <div>
        <div className='text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1'>Chester · Cheers, Manchester, Picadilly</div>
        <div className='flex gap-2'>
          {TAMANOS.map(x => (
            <button key={x} onClick={() => setT(x)} className={`flex-1 py-2.5 rounded-xl font-bold text-lg ${t === x ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200'}`}>{x} m</button>
          ))}
        </div>
      </div>
      <div className='flex gap-2'>
        {[['esq', '🪵 Esqueleto'], ['esp', '🧽 Espuma'], ['pasos', '✂️ Paso a paso'], ['pend', '❓ Falta']].map(([k, l]) => (
          <button key={k} onClick={() => setSec(k)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${sec === k ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-white border border-gray-200 text-gray-600'}`}>{l}</button>
        ))}
      </div>

      {sec === 'esq' && <Esqueleto m={m} t={t} />}
      {sec === 'esp' && <Espumado t={t} />}
      {sec === 'pasos' && <Pasos t={t} />}
      {sec === 'pend' && (
        <div className='card space-y-2'>
          <p className='text-sm text-gray-600'>Esto falta por documentar. Cuando lo tengas, mándale a Claude fotos o medidas.</p>
          {PENDIENTES.map((p, i) => <div key={i} className='text-sm border-b border-gray-100 last:border-0 py-1.5'>❓ <b>{p.seccion}:</b> {p.que}</div>)}
        </div>
      )}
    </div>
  )
}

function Tabla({ filas, cabeza }) {
  return (
    <table className='w-full text-sm'>
      <thead><tr className='text-left text-xs text-gray-500 uppercase'>{cabeza.map(h => <th key={h} className='py-1 font-semibold'>{h}</th>)}</tr></thead>
      <tbody>{filas.map((f, i) => <tr key={i} className='border-t border-gray-100'>{f.map((c, j) => <td key={j} className={`py-1.5 ${j === 0 ? 'font-bold text-base' : ''}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

function Esqueleto({ m, t }) {
  const tiras = m.estructura.reduce((a, [c]) => a + c, 0) + m.bastidores.piezas.reduce((a, [c]) => a + c, 0) * m.bastidores.cant
  const metros = (m.estructura.reduce((a, [c, l]) => a + c * l, 0) + m.bastidores.piezas.reduce((a, [c, l]) => a + c * l, 0) * m.bastidores.cant) / 100
  return (
    <div className='space-y-4'>
      <div className='card'>
        <svg viewBox='0 0 380 300' className='w-full' role='img' aria-label='Partes del esqueleto'>
          <g fill='#FAEEDA' stroke='#BA7517' strokeWidth='1.2'>
            <rect x='40' y='15' width='300' height='70' />
            <rect x='40' y='115' width='90' height='70' /><rect x='250' y='115' width='90' height='70' />
            <rect x='40' y='215' width='300' height='50' />
          </g>
          <path d='M40 38H340M40 62H340M115 15V85M190 15V85M265 15V85M70 115V185M100 115V185M280 115V185M310 115V185M90 215V265M140 215V265M190 215V265M240 215V265M290 215V265' stroke='#BA7517' strokeWidth='1' fill='none' />
          <path d='M130 185V138Q130 113 150 113Q170 113 170 138V185Z M250 185V138Q250 113 230 113Q210 113 210 138V185Z' fill='#EF9F27' stroke='#854F0B' strokeWidth='1' />
          <g fontSize='12' fill='#633806' textAnchor='middle'>
            <text x='190' y='103'>Espaldar en escalera</text>
            <text x='190' y='203'>Brazos en escalera + chapera curva</text>
            <text x='190' y='285'>Base · {m.bastidores.cant} bastidores de asiento encima</text>
          </g>
        </svg>
      </div>
      <div className='rounded-xl p-3 text-center font-bold' style={{ background: '#C9A84C', color: '#1a1a1a' }}>{tiras} tiras de 6 cm · {num(metros.toFixed(1))} m lineales</div>
      <div className='card'>
        <h3 className='font-bold mb-1'>Estructura · tiras de 6 cm</h3>
        <Tabla cabeza={['Cant.', 'Largo (cm)']} filas={m.estructura.map(([c, l]) => [c, num(l)])} />
      </div>
      <div className='card'>
        <h3 className='font-bold mb-1'>Bastidores · {m.bastidores.cant} iguales</h3>
        <p className='text-xs text-gray-500 mb-1'>Cada bastidor lleva:</p>
        <Tabla cabeza={['Cant.', 'Largo (cm)']} filas={m.bastidores.piezas.map(([c, l]) => [c, num(l)])} />
      </div>
      <div className='card'>
        <h3 className='font-bold mb-1'>Chaperas · tabla gruesa</h3>
        <Tabla cabeza={['Cant.', 'Medida', 'Tabla']} filas={[[CHAPERAS.cant, CHAPERAS.alto ? `${CHAPERAS.alto} × ${CHAPERAS.ancho}` : '❓', CHAPERAS.tabla || '❓']]} />
        <p className='text-xs text-gray-500 mt-1'>Van al frente de cada brazo, con la curva.</p>
      </div>
      <p className='text-xs text-gray-400 text-center'>Chester {t} m · medidas en centímetros</p>
    </div>
  )
}

function Espumado({ t }) {
  const grupos = espumado(t)
  const L = CHESTER[t].largo, k = 1.4
  const w = Math.min(L, 200) * k
  return (
    <div className='space-y-4'>
      <div className='card'>
        <svg viewBox='0 0 380 350' className='w-full' role='img' aria-label='Corte de láminas de espuma rosada 8'>
          <g fontSize='12' fill='#72243E'><text x='40' y='14' fontWeight='600'>Lámina 1 · espaldar</text></g>
          <rect x='40' y='22' width={200 * k} height={100 * k} fill='#FBEAF0' stroke='#993556' strokeDasharray='4 3' />
          <rect x='40' y='22' width={w} height={92 * k} fill='#F4C0D1' stroke='#993556' />
          <rect x='40' y={22 + 92 * k} width={200 * k} height={8 * k} fill='#D3D1C7' stroke='#5F5E5A' />
          <path d={`M40 ${22 + 92 * k}Q72 ${22 + 60 * k} 50 ${22 + 30 * k}L40 ${22 + 24 * k}Z`} fill='#fff' stroke='#993556' />
          <path d={`M${40 + w} ${22 + 92 * k}Q${8 + w} ${22 + 60 * k} ${30 + w} ${22 + 30 * k}L${40 + w} ${22 + 24 * k}Z`} fill='#fff' stroke='#993556' />
          <text x={40 + w / 2} y={22 + 46 * k} fontSize='13' textAnchor='middle' fill='#72243E'>Espaldar {Math.min(L, 200)} × 92</text>
          <text x='40' y={22 + 100 * k + 14} fontSize='11' fill='#5F5E5A'>Gris = tira de 8 cm para empates{L > 200 ? ` · + ${L - 200} cm en tiras` : ''}{L < 200 ? ` · sobra ${200 - L} cm` : ''}</text>
          <g transform='translate(0,185)'>
            <text x='40' y='14' fontSize='12' fill='#72243E' fontWeight='600'>Lámina 2 · brazos</text>
            <rect x='40' y='22' width={100 * k} height={100 * k} fill='#F4C0D1' stroke='#993556' />
            <rect x={40 + 100 * k} y='22' width={100 * k} height={100 * k} fill='#F4C0D1' stroke='#993556' />
            <path d={`M40 ${22 + 100 * k}Q72 ${22 + 66 * k} 50 ${22 + 32 * k}L40 ${22 + 24 * k}Z`} fill='#fff' stroke='#993556' />
            <path d={`M${40 + 200 * k} ${22 + 100 * k}Q${8 + 200 * k} ${22 + 66 * k} ${30 + 200 * k} ${22 + 32 * k}L${40 + 200 * k} ${22 + 24 * k}Z`} fill='#fff' stroke='#993556' />
            <text x={40 + 50 * k} y={22 + 45 * k} fontSize='13' textAnchor='middle' fill='#72243E'>Brazo 100 × 100</text>
            <text x={40 + 150 * k} y={22 + 45 * k} fontSize='13' textAnchor='middle' fill='#72243E'>Brazo 100 × 100</text>
          </g>
        </svg>
        <p className='text-xs text-gray-500'>Blanco = media luna que se recorta (tamaño ❓).</p>
      </div>
      {grupos.map(g => (
        <div key={g.espuma} className='card' style={{ borderLeft: `6px solid ${g.borde}` }}>
          <h3 className='font-bold mb-1 flex items-center gap-2'><span className='inline-block w-4 h-4 rounded' style={{ background: g.color, border: `1px solid ${g.borde}` }} /> Espuma {g.espuma}</h3>
          <Tabla cabeza={['Cant.', 'Pieza', 'Medida (cm)']} filas={g.piezas.map(p => [p.cant, <span key='p'>{p.pieza}{p.forma && <span className='block text-xs text-gray-500'>{p.forma}</span>}</span>, <span key='m'>{num(p.medida)}{p.extra && <span className='block text-xs text-amber-700'>{p.extra}</span>}</span>])} />
          {g.nota && <p className='text-xs text-gray-500 mt-1'>{g.nota}</p>}
        </div>
      ))}
    </div>
  )
}

function Pasos({ t }) {
  const pasos = pasosEspumado(t)
  const [hecho, setHecho] = useState({})
  const n = Object.values(hecho).filter(Boolean).length
  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <h3 className='font-bold'>🧽 Corte de espuma · Chester {t} m</h3>
        <span className='text-sm text-gray-500'>{n}/{pasos.length}</span>
      </div>
      <div className='h-2 rounded-full bg-gray-200 overflow-hidden'><div className='h-full bg-green-600 transition-all' style={{ width: `${(n / pasos.length) * 100}%` }} /></div>
      {pasos.map((p, i) => (
        <button key={i} onClick={() => setHecho({ ...hecho, [i]: !hecho[i] })} className={`w-full text-left flex gap-3 rounded-xl border p-3 ${hecho[i] ? 'bg-green-50 border-green-300' : 'bg-white border-gray-200'}`}>
          <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold ${hecho[i] ? 'bg-green-600 text-white' : 'bg-gray-900 text-white'}`}>{hecho[i] ? '✓' : i + 1}</span>
          <span className='min-w-0'>
            <span className={`block font-semibold ${hecho[i] ? 'line-through text-gray-400' : ''}`}>{p.titulo}</span>
            <span className='block text-sm text-gray-600'>{p.texto}</span>
          </span>
        </button>
      ))}
      {n === pasos.length && <p className='rounded-xl bg-green-600 text-white text-center font-bold py-3'>🎉 Espuma lista para este sofá</p>}
      <button className='btn w-full' onClick={() => setHecho({})}>Empezar otro sofá</button>
    </div>
  )
}
