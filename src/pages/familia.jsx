// Archivo: src/pages/familia.jsx
// 💸 Finanzas de la familia (solo Joseph y Mónica): anotar gastos hablando, tablero del mes con topes por categoría.
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { CATS, cat, MEDIOS, catFijo, pesos, corto, hoyKey, ayerKey, leerGasto } from '@/lib/familia'
import { puedeDictar, dictar } from '@/lib/tareas'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const pad = n => String(n).padStart(2, '0')
const mesKey = (y, m) => `${y}-${pad(m + 1)}`
function rango(y, m) { const fin = new Date(y, m + 1, 0).getDate(); return [`${mesKey(y, m)}-01`, `${mesKey(y, m)}-${pad(fin)}`] }
function fechaCorta(k) {
  if (k === hoyKey()) return 'Hoy'
  if (k === ayerKey()) return 'Ayer'
  const [, m, d] = k.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3).toLowerCase()}`
}

export default function Familia() {
  const hoy = new Date()
  const [mes, setMes] = useState({ y: hoy.getFullYear(), m: hoy.getMonth() })
  const [yo, setYo] = useState(null) // nombre del usuario (Joseph / Mónica); '' = sin acceso
  const [gastos, setGastos] = useState(null)
  const [antes, setAntes] = useState(0)
  const [fijos, setFijos] = useState([])
  const [topes, setTopes] = useState({})
  const [verCat, setVerCat] = useState(null)
  const [editTopes, setEditTopes] = useState(false)
  const [error, setError] = useState(null)

  async function cargar() {
    const { data: ses } = await supabase.auth.getSession()
    const uid = ses.session?.user?.id
    const { data: us } = await supabase.from('fam_usuarios').select('*')
    const mio = (us || []).find(u => u.uid === uid)
    if (!mio) { setYo(''); return }
    setYo(mio.nombre)
    const [a, b] = rango(mes.y, mes.m)
    const pm = mes.m === 0 ? { y: mes.y - 1, m: 11 } : { y: mes.y, m: mes.m - 1 }
    const [pa, pb] = rango(pm.y, pm.m)
    const [g, ga, f, t] = await Promise.all([
      supabase.from('fam_gastos').select('*').gte('fecha', a).lte('fecha', b).order('fecha', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('fam_gastos').select('valor, fecha').gte('fecha', pa).lte('fecha', pb),
      supabase.from('fin_movimientos').select('id, concepto, fecha, valor, pago:fin_pagos!inner(concepto, categoria, ambito)').eq('pago.ambito', 'personal').gte('fecha', a).lte('fecha', b),
      supabase.from('fam_topes').select('*'),
    ])
    if (g.error) { setError('No se pudo cargar. Revisa el internet e intenta de nuevo.'); return }
    setError(null)
    setGastos(g.data)
    // Mes en curso: se compara contra los mismos días del mes pasado (1 al día de hoy)
    const n = new Date(), corte = mes.y === n.getFullYear() && mes.m === n.getMonth() ? n.getDate() : 31
    setAntes((ga.data || []).filter(x => Number(x.fecha.slice(8)) <= corte).reduce((s, x) => s + Number(x.valor), 0))
    setFijos((f.data || []).map(x => ({ ...x, categoria: catFijo(x.pago) })).filter(x => x.categoria))
    setTopes(Object.fromEntries((t.data || []).map(x => [x.categoria, Number(x.tope)])))
  }
  useEffect(() => { cargar() }, [mes.y, mes.m])

  const porCat = useMemo(() => {
    const o = Object.fromEntries(CATS.map(c => [c.key, { dia: 0, fijo: 0 }]))
    for (const x of gastos || []) o[x.categoria].dia += Number(x.valor)
    for (const x of fijos) o[x.categoria].fijo += Number(x.valor)
    return o
  }, [gastos, fijos])

  if (yo === '') return (
    <div className='p-6 max-w-md mx-auto text-center'>
      <div className='text-5xl mb-3'>🔒</div>
      <p className='text-gray-600'>Este espacio es solo para Joseph y Mónica.</p>
    </div>
  )
  if (yo === null || gastos === null) return <div className='p-4 text-gray-400'>{error || 'Cargando…'}</div>

  const totalDia = gastos.reduce((s, x) => s + Number(x.valor), 0)
  const totalFijo = fijos.reduce((s, x) => s + Number(x.valor), 0)
  const total = totalDia + totalFijo
  const empresa = gastos.filter(x => x.pago_empresa).reduce((s, x) => s + Number(x.valor), 0)
  const quien = ['Joseph', 'Mónica'].map(n => [n, gastos.filter(x => x.quien === n).reduce((s, x) => s + Number(x.valor), 0)])
  const esEsteMes = mes.y === hoy.getFullYear() && mes.m === hoy.getMonth()
  const dif = antes ? Math.round((totalDia - antes) / antes * 100) : null
  const lista = verCat ? gastos.filter(x => x.categoria === verCat) : gastos

  async function borrar(x) {
    if (!confirm(`¿Borrar "${x.descripcion || cat(x.categoria).nombre}" de ${pesos(x.valor)}?`)) return
    const { error: e } = await supabase.from('fam_gastos').delete().eq('id', x.id)
    if (e) alert('No se pudo borrar: ' + e.message); else cargar()
  }
  async function guardarTope(k, v) {
    const { error: e } = await supabase.from('fam_topes').upsert({ categoria: k, tope: Number(String(v).replace(/\D/g, '')) || 0 })
    if (e) alert('No se pudo guardar: ' + e.message); else setTopes(t => ({ ...t, [k]: Number(String(v).replace(/\D/g, '')) || 0 }))
  }
  const mover = d => setMes(({ y, m }) => { const x = new Date(y, m + d, 1); return { y: x.getFullYear(), m: x.getMonth() } })

  return (
    <div className='p-4 max-w-xl mx-auto pb-20 space-y-4'>
      <div className='flex items-center justify-between'>
        <button onClick={() => mover(-1)} className='w-10 h-10 rounded-full bg-white border text-lg' aria-label='Mes anterior'>‹</button>
        <h1 className='text-lg font-semibold'>💸 {MESES[mes.m]} {mes.y !== hoy.getFullYear() ? mes.y : ''}</h1>
        <button onClick={() => mover(1)} disabled={esEsteMes} className='w-10 h-10 rounded-full bg-white border text-lg disabled:opacity-30' aria-label='Mes siguiente'>›</button>
      </div>

      {/* Total del mes */}
      <div className='rounded-2xl p-5 text-white' style={{ background: '#1a1a1a' }}>
        <div className='text-sm opacity-70'>Gastamos este mes</div>
        <div className='text-4xl font-bold mt-1' style={{ color: '#C9A84C' }}>{pesos(total)}</div>
        <div className='flex gap-4 mt-3 text-sm'>
          <div><div className='opacity-60 text-xs'>Día a día</div>{corto(totalDia)}</div>
          <div><div className='opacity-60 text-xs'>Fijos pagados</div>{corto(totalFijo)}</div>
          {dif !== null && <div><div className='opacity-60 text-xs'>{esEsteMes ? 'vs mismos días mes pasado' : 'vs mes pasado'}</div><span className={dif > 0 ? 'text-red-300' : 'text-green-300'}>{dif > 0 ? '▲' : '▼'} {Math.abs(dif)}%</span></div>}
        </div>
      </div>

      {esEsteMes && <Anotar yo={yo} listo={cargar} />}

      {/* Categorías con semáforo */}
      <div className='card'>
        <div className='flex justify-between items-center mb-3'>
          <h2 className='font-semibold'>Por categoría</h2>
          <button onClick={() => setEditTopes(!editTopes)} className='text-sm text-gray-500'>{editTopes ? '✓ Listo' : '🎯 Topes'}</button>
        </div>
        <div className='space-y-3'>
          {CATS.map(c => {
            const v = porCat[c.key].dia + porCat[c.key].fijo, tope = topes[c.key] || 0
            const pct = tope ? v / tope : 0
            const sem = !tope ? '' : pct >= 1 ? '🔴' : pct >= 0.8 ? '🟡' : '🟢'
            const ancho = tope ? Math.min(100, pct * 100) : (total ? v / Math.max(...CATS.map(k => porCat[k.key].dia + porCat[k.key].fijo), 1) * 100 : 0)
            return (
              <div key={c.key}>
                <button className='w-full text-left' onClick={() => !editTopes && setVerCat(verCat === c.key ? null : c.key)}>
                  <div className='flex justify-between text-sm'>
                    <span className={verCat === c.key ? 'font-semibold' : ''}>{c.emoji} {c.nombre}</span>
                    <span><b>{corto(v)}</b>{tope ? <span className='text-gray-400'> de {corto(tope)} {sem}</span> : ''}</span>
                  </div>
                  <div className='h-2.5 rounded-full bg-gray-100 overflow-hidden mt-1'>
                    <div className='h-full rounded-full' style={{ width: ancho + '%', background: tope && pct >= 1 ? '#c53030' : tope && pct >= 0.8 ? '#d69e2e' : c.color }} />
                  </div>
                </button>
                {editTopes && (
                  <div className='flex items-center gap-2 mt-1'>
                    <span className='text-xs text-gray-500'>Tope al mes $</span>
                    <input inputMode='numeric' defaultValue={tope ? tope.toLocaleString('es-CO') : ''} placeholder='Sin tope' className='text-sm flex-1'
                      onBlur={e => guardarTope(c.key, e.target.value)} aria-label={`Tope ${c.nombre}`} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Quién y empresa */}
      <div className='grid grid-cols-3 gap-2'>
        {quien.map(([n, v]) => <div key={n} className='card text-center !p-3'><div className='text-xs text-gray-500'>{n}</div><div className='font-semibold'>{corto(v)}</div></div>)}
        <div className='card text-center !p-3'><div className='text-xs text-gray-500'>Pagó la empresa</div><div className='font-semibold'>{corto(empresa)}</div></div>
      </div>

      {/* Lista */}
      <div className='card'>
        <div className='flex justify-between items-center mb-2'>
          <h2 className='font-semibold'>{verCat ? `${cat(verCat).emoji} ${cat(verCat).nombre}` : 'Últimos gastos'}</h2>
          {verCat && <button onClick={() => setVerCat(null)} className='text-sm text-gray-500'>Ver todos</button>}
        </div>
        {lista.length === 0 && !fijos.length && <p className='text-sm text-gray-400 py-4 text-center'>Todavía no hay gastos anotados este mes.</p>}
        <ul className='divide-y'>
          {lista.map(x => (
            <li key={x.id} className='flex items-center gap-3 py-2.5'>
              <span className='text-2xl'>{cat(x.categoria).emoji}</span>
              <div className='flex-1 min-w-0'>
                <div className='truncate'>{x.descripcion || cat(x.categoria).nombre}</div>
                <div className='text-xs text-gray-500'>{fechaCorta(x.fecha)} · {x.quien} · {x.medio}{x.pago_empresa ? ' · 🏭 empresa' : ''}</div>
              </div>
              <b>{pesos(x.valor)}</b>
              <button onClick={() => borrar(x)} className='text-gray-300 px-1' aria-label='Borrar'>✕</button>
            </li>
          ))}
          {fijos.filter(x => !verCat || x.categoria === verCat).map(x => (
            <li key={'f' + x.id} className='flex items-center gap-3 py-2.5 opacity-70'>
              <span className='text-2xl'>🔁</span>
              <div className='flex-1 min-w-0'>
                <div className='truncate'>{x.concepto}</div>
                <div className='text-xs text-gray-500'>{fechaCorta(x.fecha)} · fijo (Finanzas) · {cat(x.categoria).nombre}</div>
              </div>
              <b>{pesos(x.valor)}</b>
            </li>
          ))}
        </ul>
      </div>
      <p className='text-xs text-gray-400 text-center'>Los fijos salen de lo que se marca pagado en Finanzas. Las tarjetas no se suman, para no contar doble lo que ya se anotó aquí.</p>
    </div>
  )
}

/* 🎤 Anotar un gasto: se habla o se escribe, y se confirma con un toque */
function Anotar({ yo, listo }) {
  const [texto, setTexto] = useState('')
  const [f, setF] = useState({})
  const [ocupado, setOcupado] = useState(false)
  const [ok, setOk] = useState('')
  const [oyendo, setOyendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const parar = useRef(null)

  const leido = useMemo(() => leerGasto(texto, yo), [texto])
  const v = {
    valor: f.valor ?? leido.valor ?? '',
    categoria: f.categoria ?? leido.categoria ?? 'varios',
    quien: f.quien ?? leido.quien ?? yo,
    medio: f.medio ?? leido.medio ?? 'tarjeta',
    pago_empresa: f.pago_empresa ?? leido.pago_empresa,
    fecha: f.fecha ?? leido.fecha ?? hoyKey(),
  }
  const set = (k, x) => setF({ ...f, [k]: x })

  function microfono() {
    if (oyendo) { parar.current && parar.current(); return }
    if (!puedeDictar()) { setAviso('En este celular usa el 🎤 del teclado para dictar.'); return }
    setAviso(''); setOk('')
    parar.current = dictar({
      alTexto: t => setTexto(t),
      alTerminar: () => setOyendo(false),
      alError: e => { setOyendo(false); setAviso(e === 'not-allowed' ? 'Dale permiso al micrófono para poder dictar.' : e === 'no-speech' ? 'No te escuché, intenta otra vez.' : 'Usa el 🎤 del teclado para dictar.') },
    })
    if (parar.current) setOyendo(true)
  }

  async function guardar(e) {
    e.preventDefault()
    const valor = Number(String(v.valor).replace(/\D/g, ''))
    if (!valor) { setAviso('Falta el valor. Ej: "Mercado 230 mil".'); return }
    setOcupado(true)
    const { error } = await supabase.from('fam_gastos').insert({
      valor, categoria: v.categoria, quien: v.quien, medio: v.medio, pago_empresa: !!v.pago_empresa, fecha: v.fecha,
      descripcion: leido.descripcion || null,
    })
    setOcupado(false)
    if (error) { setAviso('No se pudo guardar: ' + error.message); return }
    setOk(`✅ ${cat(v.categoria).emoji} ${pesos(valor)} anotado`)
    setTexto(''); setF({}); setAviso('')
    listo()
  }

  return (
    <form onSubmit={guardar} className='card space-y-3'>
      <div className='flex gap-2 items-center'>
        <input value={texto} onChange={e => { setTexto(e.target.value); setOk('') }} placeholder={oyendo ? 'Te escucho… 🎙️' : 'Ej: Mercado D1 230 mil'} aria-label='Nuevo gasto' className='text-base flex-1' />
        <button type='button' onClick={microfono} aria-label={oyendo ? 'Parar de escuchar' : 'Dictar gasto'}
          className={`shrink-0 w-14 h-14 rounded-full text-2xl flex items-center justify-center ${oyendo ? 'bg-red-600 text-white animate-pulse' : 'text-white'}`}
          style={oyendo ? {} : { background: '#1a1a1a' }}>{oyendo ? '■' : '🎤'}</button>
      </div>
      {aviso && <p className='text-xs text-amber-700'>{aviso}</p>}
      {ok && !texto && <p className='text-sm text-green-700 font-medium'>{ok}</p>}

      {texto.trim() && (
        <>
          <div className='flex items-center gap-2'>
            <span className='text-gray-500'>$</span>
            <input inputMode='numeric' value={v.valor ? Number(String(v.valor).replace(/\D/g, '')).toLocaleString('es-CO') : ''} onChange={e => set('valor', e.target.value.replace(/\D/g, ''))}
              placeholder='Valor' aria-label='Valor' className='text-2xl font-bold flex-1' />
          </div>
          <div className='grid grid-cols-4 gap-1.5'>
            {CATS.map(c => (
              <button type='button' key={c.key} onClick={() => set('categoria', c.key)}
                className={`rounded-xl py-2 text-[11px] border ${v.categoria === c.key ? 'text-white border-transparent' : 'bg-white border-gray-200'}`}
                style={v.categoria === c.key ? { background: c.color } : {}}>
                <div className='text-xl'>{c.emoji}</div>{c.nombre}
              </button>
            ))}
          </div>
          <div className='flex flex-wrap gap-1.5 text-sm'>
            {['Joseph', 'Mónica'].map(n => <Chip key={n} on={v.quien === n} click={() => set('quien', n)}>{n === 'Joseph' ? '👨' : '👩'} {n}</Chip>)}
            <span className='w-2' />
            {MEDIOS.map(([k, l]) => <Chip key={k} on={v.medio === k} click={() => set('medio', k)}>{l}</Chip>)}
          </div>
          <div className='flex flex-wrap gap-1.5 text-sm'>
            <Chip on={v.fecha === hoyKey()} click={() => set('fecha', hoyKey())}>Hoy</Chip>
            <Chip on={v.fecha === ayerKey()} click={() => set('fecha', ayerKey())}>Ayer</Chip>
            <span className='w-2' />
            <Chip on={!!v.pago_empresa} click={() => set('pago_empresa', !v.pago_empresa)}>🏭 Lo pagó la empresa</Chip>
          </div>
          <button disabled={ocupado} className='w-full py-3 rounded-xl font-semibold text-white disabled:opacity-50' style={{ background: '#1a1a1a' }}>
            {ocupado ? 'Guardando…' : `Guardar ${v.valor ? pesos(String(v.valor).replace(/\D/g, '')) : ''}`}
          </button>
        </>
      )}
    </form>
  )
}

function Chip({ on, click, children }) {
  return <button type='button' onClick={click} className={`px-3 py-1.5 rounded-full border ${on ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200 text-gray-700'}`}>{children}</button>
}
