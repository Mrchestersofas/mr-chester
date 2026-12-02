import { useState } from 'react'
import { CHESTER, TAMANOS, CHAPERAS, PENDIENTES, espumado, pasosEspumado, num } from '@/lib/manual'

/* 📖 Manual de fábrica: cómo se corta y arma cada sofá.
   Se usa en el ERP (/manual) y en el Taller (pestaña Manual). */

export default function Manual() {
  const [t, setT] = useState('2.00')
  const [sec, setSec] = useState('esq')
  const [vista, setVista] = useState('plano')
  const m = CHESTER[t]

  return (
    <div className='space-y-4'>
      <div>
        <div className='text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1'>Chester · Cheers, Manchester, Picadilly</div>
        <div className='flex gap-2'>
          {TAMANOS.map(x => (
            <button key={x} onClick={() => setT(x)} className={`flex-1 py-2.5 rounded-xl font-bold text-lg ${t === x ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200'}`}>{x === 'Poltrona' ? 'Poltrona' : `${x} m`}</button>
          ))}
        </div>
      </div>
      <div className='flex gap-2'>
        {[['esq', '🪵 Esqueleto'], ['esp', '🧽 Espuma'], ['tela', '✂️ Tela'], ['pend', '❓ Falta']].map(([k, l]) => (
          <button key={k} onClick={() => setSec(k)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${sec === k ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-white border border-gray-200 text-gray-600'}`}>{l}</button>
        ))}
      </div>

      {sec !== 'pend' && (
        <div className='flex rounded-xl bg-gray-100 p-1'>
          {[['plano', '📐 Plano'], ['pasos', '👣 Paso a paso']].map(([k, l]) => (
            <button key={k} onClick={() => setVista(k)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${vista === k ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>{l}</button>
          ))}
        </div>
      )}
      {sec === 'esq' && (vista === 'plano' ? <Esqueleto m={m} t={t} /> : <Pendiente que='el paso a paso del armado del esqueleto' />)}
      {sec === 'esp' && (!m.asiento ? <Pendiente que='la espuma de la poltrona' /> : vista === 'plano' ? <Espumado t={t} /> : <Pasos t={t} />)}
      {sec === 'tela' && <Pendiente que={vista === 'plano' ? 'los moldes y el plano de tendido de la tela' : 'el paso a paso del corte y la costura'} />}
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
            <text x='190' y='285'>Base · {m.bastidores.cant} {m.bastidores.cant === 1 ? 'bastidor' : 'bastidores'} de asiento encima</text>
          </g>
        </svg>
      </div>
      <div className='rounded-xl p-3 text-center font-bold' style={{ background: '#C9A84C', color: '#1a1a1a' }}>{tiras} tiras de 6 cm · {num(metros.toFixed(1))} m lineales</div>
      <div className='card'>
        <h3 className='font-bold mb-1'>Estructura · tiras de 6 cm</h3>
        <Tabla cabeza={['Cant.', 'Largo (cm)']} filas={m.estructura.map(([c, l]) => [c, num(l)])} />
      </div>
      <div className='card'>
        <h3 className='font-bold mb-1'>Bastidores · {m.bastidores.cant === 1 ? '1' : `${m.bastidores.cant} iguales`}</h3>
        {m.bastidores.cant > 1 && <p className='text-xs text-gray-500 mb-1'>Cada bastidor lleva:</p>}
        <Tabla cabeza={['Cant.', 'Largo (cm)']} filas={m.bastidores.piezas.map(([c, l]) => [c, num(l)])} />
      </div>
      <div className='card'>
        <h3 className='font-bold mb-1'>Chaperas · tabla gruesa</h3>
        <Tabla cabeza={['Cant.', 'Medida', 'Tabla']} filas={[[CHAPERAS.cant, CHAPERAS.alto ? `${CHAPERAS.alto} × ${CHAPERAS.ancho}` : '❓', CHAPERAS.tabla || '❓']]} />
        <p className='text-xs text-gray-500 mt-1'>Van al frente de cada brazo, con la curva.</p>
      </div>
      <p className='text-xs text-gray-400 text-center'>{t === 'Poltrona' ? 'Poltrona Cheers' : `Chester ${t} m`} · medidas en centímetros</p>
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
        <h3 className='font-bold'>Corte de espuma · Chester {t} m</h3>
        <span className='text-sm text-gray-500'>{n}/{pasos.length}</span>
      </div>
      <div className='h-2 rounded-full bg-gray-200 overflow-hidden'><div className='h-full bg-green-600 transition-all' style={{ width: `${(n / pasos.length) * 100}%` }} /></div>
      {pasos.map((p, i) => (
        <button key={i} onClick={() => setHecho({ ...hecho, [i]: !hecho[i] })} className={`w-full text-left rounded-xl border p-3 ${hecho[i] ? 'bg-green-50 border-green-300' : 'bg-white border-gray-200'}`}>
          <span className='flex gap-3'>
            <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold ${hecho[i] ? 'bg-green-600 text-white' : 'bg-gray-900 text-white'}`}>{hecho[i] ? '✓' : i + 1}</span>
            <span className='min-w-0'>
              <span className={`block font-semibold ${hecho[i] ? 'line-through text-gray-400' : ''}`}>{p.titulo}</span>
              <span className='block text-sm text-gray-600'>{p.texto}</span>
            </span>
          </span>
          {!hecho[i] && <span className='block mt-2'><Dibujo paso={i} t={t} /></span>}
        </button>
      ))}
      {n === pasos.length && <p className='rounded-xl bg-green-600 text-white text-center font-bold py-3'>🎉 Espuma lista para este sofá</p>}
      <button className='btn w-full' onClick={() => setHecho({})}>Empezar otro sofá</button>
    </div>
  )
}

/* ✏️ Dibujo de cada paso del corte de espuma: lámina de 200 × 100 cm a escala.
   Rojo = lo que se corta en este paso · color = pieza que sale · gris claro = ya cortado o sobrante */
const ESP = { r8: ['#F4C0D1', '#993556', 'Rosada 8'], r3: ['#FBEAF0', '#993556', 'Rosada 3'], g8: ['#D3D1C7', '#5F5E5A', 'Gris 8'] }
const K = 1.3, X0 = 20, Y0 = 26
const px = c => X0 + c * K, py = c => Y0 + c * K

function Lamina({ tipo, titulo, children }) {
  const [f, b, nombre] = ESP[tipo]
  return (
    <svg viewBox='0 0 300 168' className='w-full' role='img' aria-label={titulo}>
      <text x={X0} y='16' fontSize='12' fontWeight='600' fill={b}>{nombre} · {titulo}</text>
      <rect x={X0} y={Y0} width={200 * K} height={100 * K} fill='#F7F7F5' stroke={b} strokeDasharray='4 3' />
      {children(f, b)}
    </svg>
  )
}
const Corte = ({ x1, y1, x2, y2 }) => <line x1={px(x1)} y1={py(y1)} x2={px(x2)} y2={py(y2)} stroke='#DC2626' strokeWidth='2.5' strokeDasharray='6 4' />
const Pieza = ({ x, y, w, h, f, b, txt, on = true }) => (
  <g>
    <rect x={px(x)} y={py(y)} width={w * K} height={h * K} fill={on ? f : '#ECEAE4'} stroke={on ? b : '#B4B2A9'} />
    {txt && <text x={px(x + w / 2)} y={py(y + h / 2) + 4} fontSize={h * K < 18 ? 10 : 12} textAnchor='middle' fill={on ? '#2C2C2A' : '#888780'}>{txt}</text>}
  </g>
)
const Luna = ({ x, lado, y0, y1, on }) => {
  const d = lado === 'izq' ? 1 : -1, bx = px(x)
  return <path d={`M${bx} ${py(y1)}Q${bx + d * 28} ${(py(y0) + py(y1)) / 2 + 8} ${bx + d * 9} ${py(y0) + 6}L${bx} ${py(y0)}Z`} fill='#fff' stroke={on ? '#DC2626' : '#B4B2A9'} strokeWidth={on ? 2.5 : 1} strokeDasharray={on ? '6 4' : ''} />
}

function Dibujo({ paso, t }) {
  const m = CHESTER[t], L = m.largo, Le = Math.min(L, 200)
  const a = m.asiento
  if (paso === 0) return (
    <svg viewBox='0 0 300 120' className='w-full' role='img' aria-label='Láminas para un sofá'>
      {[['r8', 'Rosada 8'], ['r8', 'Rosada 8'], ['r3', 'Rosada 3'], ['g8', 'Gris 8']].map(([k, n], i) => (
        <g key={i}><rect x={10 + i * 72} y='20' width='64' height='40' fill={ESP[k][0]} stroke={ESP[k][1]} /><text x={42 + i * 72} y='78' fontSize='11' textAnchor='middle' fill='#444441'>{n}</text><text x={42 + i * 72} y='94' fontSize='10' textAnchor='middle' fill='#888780'>200 × 100</text></g>
      ))}
    </svg>
  )
  if (paso <= 3) return (
    <Lamina tipo='r8' titulo='lámina 1'>
      {(f, b) => <>
        <Pieza x={0} y={92} w={200} h={8} f='#D3D1C7' b='#5F5E5A' txt='Tira empates 8 × 200' on={paso === 1} />
        <Pieza x={0} y={0} w={Le} h={92} f={f} b={b} txt={paso >= 2 ? `Espaldar ${Le} × 92` : ''} on={paso >= 2} />
        {paso === 1 && <Corte x1={0} y1={92} x2={200} y2={92} />}
        {paso === 2 && L < 200 && <Corte x1={L} y1={0} x2={L} y2={92} />}
        {paso === 2 && L > 200 && <text x={px(200) - 4} y={py(46)} fontSize='11' textAnchor='end' fill='#DC2626'>+ {L - 200} cm en tiras →</text>}
        {paso === 3 && <><Luna x={0} lado='izq' y0={20} y1={92} on /><Luna x={Le} lado='der' y0={20} y1={92} on /></>}
      </>}
    </Lamina>
  )
  if (paso <= 5) return (
    <Lamina tipo='r8' titulo='lámina 2'>
      {(f, b) => <>
        <Pieza x={0} y={0} w={100} h={100} f={f} b={b} txt='Brazo 100 × 100' />
        <Pieza x={100} y={0} w={100} h={100} f={f} b={b} txt='Brazo 100 × 100' />
        {paso === 4 && <Corte x1={100} y1={0} x2={100} y2={100} />}
        {paso === 5 && <><Luna x={0} lado='izq' y0={22} y1={100} on /><Luna x={200} lado='der' y0={22} y1={100} on /></>}
      </>}
    </Lamina>
  )
  if (paso === 6) return (
    <Lamina tipo='r3' titulo='chaperas y frente'>
      {(f, b) => <>
        <Pieza x={0} y={0} w={200} h={12} f={f} b={b} txt='Chapera 12 × 200' />
        <Pieza x={0} y={12} w={200} h={12} f={f} b={b} txt='Chapera 12 × 200' />
        <Pieza x={0} y={24} w={L > 200 ? 200 : L} h={18} f='#ED93B1' b={b} txt={`Frente 18 × ${L}`} />
        <Corte x1={0} y1={12} x2={200} y2={12} /><Corte x1={0} y1={24} x2={200} y2={24} /><Corte x1={0} y1={42} x2={200} y2={42} />
        {L < 200 && <Corte x1={L} y1={24} x2={L} y2={42} />}
        <text x={px(100)} y={py(72)} fontSize='11' textAnchor='middle' fill='#888780'>Sobrante · se guarda</text>
      </>}
    </Lamina>
  )
  if (paso === 7) return (
    <Lamina tipo='g8' titulo='asientos'>
      {(f, b) => <>
        {Array.from({ length: a.cant }, (_, i) => <Pieza key={i} x={i * a.ancho} y={0} w={a.ancho} h={a.fondo} f={f} b={b} txt={`${num(a.ancho)}×${a.fondo}`} />)}
        {Array.from({ length: a.cant }, (_, i) => <Corte key={'c' + i} x1={(i + 1) * a.ancho} y1={0} x2={(i + 1) * a.ancho} y2={a.fondo} />)}
        <Corte x1={0} y1={a.fondo} x2={a.cant * a.ancho} y2={a.fondo} />
        <text x={px(170)} y={py(80)} fontSize='11' textAnchor='middle' fill='#888780'>Sobrante</text>
      </>}
    </Lamina>
  )
  return (
    <svg viewBox='0 0 300 110' className='w-full' role='img' aria-label='Piezas marcadas'>
      {[['Espaldar', '#F4C0D1'], ['Brazo', '#F4C0D1'], ['Brazo', '#F4C0D1'], ['Chapera', '#FBEAF0'], ['Chapera', '#FBEAF0'], ['Frente', '#ED93B1'], ...Array.from({ length: a.cant }, () => ['Asiento', '#D3D1C7'])].map(([n, c], i) => (
        <g key={i}><rect x={8 + (i % 5) * 58} y={10 + Math.floor(i / 5) * 48} width='52' height='38' rx='4' fill={c} stroke='#5F5E5A' /><text x={34 + (i % 5) * 58} y={26 + Math.floor(i / 5) * 48} fontSize='10' textAnchor='middle' fill='#2C2C2A'>{n}</text><text x={34 + (i % 5) * 58} y={40 + Math.floor(i / 5) * 48} fontSize='10' textAnchor='middle' fill='#DC2626'>#pedido</text></g>
      ))}
    </svg>
  )
}

function Pendiente({ que }) {
  return (
    <div className='card text-center py-8 space-y-2'>
      <div className='text-4xl'>📝</div>
      <p className='font-semibold'>Falta documentar {que}</p>
      <p className='text-sm text-gray-500'>Manda fotos, videos o medidas a Claude y queda aquí, dibujado.</p>
    </div>
  )
}
