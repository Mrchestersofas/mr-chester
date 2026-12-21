import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { hoyKey, fechaCorta, sumarDias, keyOf } from '@/lib/tareas'

/* 🎯 Plan 2027: objetivos → resultados clave → iniciativas → tareas, por empresa.
   Los resultados con fuente automática se llenan solos con las ventas del ERP del mes en curso.
   Las tareas de cada iniciativa son las mismas de Tareas / Mi Día (mi_tareas.iniciativa_id). */

const EMPRESAS = [
  { key: 'chester', nombre: 'Mr. Chester', emoji: '🛋️', color: '#8C2F39', proyecto: 'chester' },
  { key: 'nuts', nombre: 'Mr. Nuts', emoji: '🥜', color: '#7C4A1E', proyecto: 'nuts' },
  { key: 'gunter', nombre: 'Gunther', emoji: '🌭', color: '#1F3D2B', proyecto: 'gunter' },
  { key: 'campus', nombre: 'Campus 360', emoji: '🎓', color: '#0D1B4C', proyecto: 'campus' },
  { key: 'ia', nombre: 'IA académica', emoji: '🤖', color: '#6B21A8', proyecto: 'personal' },
]
const AREAS = ['Ventas', 'Nuevos canales', 'Mercadeo', 'Fábrica', 'Finanzas', 'Equipo', 'Expansión', 'Producto']
const UNIDADES = [['sofas', 'Sofás'], ['pesos', 'Pesos'], ['numero', 'Número'], ['porc', '%'], ['sino', 'Sí / no']]
const FUENTES = [
  ['manual', 'Lo escribo yo'],
  ['chester_sofas_propios', 'Auto: sofás del mes por canales propios'],
  ['chester_sofas_canales', 'Auto: sofás del mes por marketplaces y distribuidores'],
  ['chester_ventas_mes', 'Auto: ventas del mes de Mr. Chester'],
  ['nuts_ventas_dia', 'Auto: venta promedio al día de Mr. Nuts'],
  ['gunter_ventas_dia', 'Auto: venta promedio al día de Gunther'],
]
const POR_DIA = ['nuts_ventas_dia', 'gunter_ventas_dia']
const PROPIOS = ['tienda_85', 'whatsapp', 'instagram', 'web', 'shopify']
const ESTADOS = [['por_hacer', 'Por hacer', '#e5e7eb', '#374151'], ['en_curso', 'En curso', '#dbeafe', '#1d4ed8'], ['hecha', 'Hecha', '#dcfce7', '#15803d'], ['bloqueada', 'Bloqueada', '#fee2e2', '#b91c1c']]
const EST = Object.fromEntries(ESTADOS.map(e => [e[0], e]))

const fmt = (n, u) => {
  if (n == null || n === '') return '—'
  if (u === 'sino') return Number(n) >= 1 ? 'Sí' : 'No'
  if (u === 'pesos') return Math.abs(n) >= 1e6 ? `$${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : `$${Math.round(n).toLocaleString('es-CO')}`
  if (u === 'porc') return `${Number(n).toLocaleString('es-CO')}%`
  return Number(n).toLocaleString('es-CO', { maximumFractionDigits: 1 })
}

/* Semáforo: compara contra lo que debería llevar a hoy (las sumas del mes van al ritmo del mes) */
function semaforo(r, actual, ritmo) {
  if (r.meta == null) return { color: '#9ca3af', txt: 'Meta por definir' }
  if (actual == null) return { color: '#9ca3af', txt: 'Sin dato' }
  if (r.unidad === 'sino') return Number(actual) >= 1 ? { color: '#16a34a', txt: 'Logrado' } : { color: '#9ca3af', txt: 'Pendiente' }
  const esperado = r.fuente !== 'manual' && !POR_DIA.includes(r.fuente) ? r.meta * ritmo : r.meta
  const x = r.sentido === 'menor' ? (actual ? esperado / actual : 1) : (esperado ? actual / esperado : 0)
  if (x >= 1) return { color: '#16a34a', txt: 'Vas bien' }
  if (x >= 0.8) return { color: '#d97706', txt: 'Atento' }
  return { color: '#dc2626', txt: 'Atrasado' }
}

export default function Plan() {
  const [emp, setEmp] = useState('chester')
  const [vista, setVista] = useState('dia')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [modal, setModal] = useState(null)

  async function cargar() {
    const hoy = new Date()
    const ini = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
    const iniKey = hoyKey().slice(0, 8) + '01'
    const [o, r, i, t, rv, p, nv, gv] = await Promise.all([
      supabase.from('plan_objetivos').select('*').order('orden'),
      supabase.from('plan_resultados').select('*').order('orden'),
      supabase.from('plan_iniciativas').select('*').order('orden'),
      supabase.from('mi_tareas').select('id,titulo,estado,fecha,iniciativa_id,proyecto').not('iniciativa_id', 'is', null),
      supabase.from('plan_revisiones').select('*').order('fecha', { ascending: false }).limit(40),
      supabase.from('pedidos').select('cantidad,precio_venta,canal,estado').gte('fecha_pedido', iniKey).neq('estado', 'cancelado'),
      supabase.from('nuts_ventas').select('total').gte('created_at', ini.toISOString()),
      supabase.from('gun_ventas').select('total,anulada').gte('created_at', ini.toISOString()),
    ])
    const e = o.error || r.error || i.error || t.error || rv.error
    if (e) { setError(e.message); setD({ o: [], r: [], i: [], t: [], rv: [], auto: {}, ritmo: 1 }); return }
    const dias = hoy.getDate(), diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate()
    const ped = p.data || []
    const suma = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0)
    const auto = {
      chester_sofas_propios: suma(ped.filter(x => PROPIOS.includes(x.canal || 'web')), x => x.cantidad),
      chester_sofas_canales: suma(ped.filter(x => !PROPIOS.includes(x.canal || 'web')), x => x.cantidad),
      chester_ventas_mes: suma(ped, x => x.precio_venta),
      nuts_ventas_dia: nv.error ? null : suma(nv.data || [], x => x.total) / dias,
      gunter_ventas_dia: gv.error ? null : suma((gv.data || []).filter(x => !x.anulada), x => x.total) / dias,
    }
    setD({ o: o.data, r: r.data, i: i.data, t: t.data, rv: rv.data, auto, ritmo: dias / diasMes })
    setError(null)
  }
  useEffect(() => { cargar() }, [])

  const E = EMPRESAS.find(x => x.key === emp)
  const actualDe = r => (r.fuente && r.fuente !== 'manual' ? d.auto[r.fuente] : r.actual)
  const listo = () => { setModal(null); cargar() }

  return (
    <div className='p-4 max-w-3xl mx-auto'>
      <div className='flex flex-wrap items-center justify-between gap-2 mb-1'>
        <h1 className='text-xl font-medium'>🎯 Plan 2027</h1>
        <div className='flex gap-1 text-sm'>
          {[['dia', '📅 Día a día'], ['plan', '🎯 Plan'], ['revision', '📝 Revisión']].map(([k, l]) => (
            <button key={k} onClick={() => setVista(k)} className={`px-3 py-1.5 rounded-lg ${vista === k ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>{l}</button>
          ))}
        </div>
      </div>
      <p className='text-sm text-gray-500 mb-4'>Objetivo → resultados clave → iniciativas → tareas. Los números automáticos son del mes en curso.</p>

      {vista !== 'dia' && <div className='flex gap-1.5 overflow-x-auto pb-2 mb-3'>
        {EMPRESAS.map(x => {
          const rs = d ? d.r.filter(r => d.o.some(o => o.id === r.objetivo_id && o.empresa === x.key)) : []
          const rojos = d ? rs.filter(r => semaforo(r, actualDe(r), d.ritmo).color === '#dc2626').length : 0
          return (
            <button key={x.key} onClick={() => setEmp(x.key)} className='px-3 py-1.5 text-sm rounded-full border whitespace-nowrap'
              style={emp === x.key ? { background: x.color, borderColor: x.color, color: '#fff' } : { background: '#fff', borderColor: '#e5e7eb', color: '#4b5563' }}>
              {x.emoji} {x.nombre}{rojos ? ` · 🔴${rojos}` : ''}
            </button>
          )
        })}
      </div>}

      {error && <p className='mb-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>No se pudo cargar: {error}</p>}
      {!d ? <p className='text-gray-500'>Cargando…</p> : vista === 'dia' ? <DiaADia d={d} />
        : vista === 'revision'
        ? <Revision empresa={E} revisiones={d.rv.filter(x => x.empresa === emp)} listo={cargar} />
        : (
          <div className='space-y-4'>
            {d.o.filter(o => o.empresa === emp).map(o => {
              const rs = d.r.filter(r => r.objetivo_id === o.id)
              const inis = d.i.filter(i => rs.some(r => r.id === i.resultado_id))
              const hechas = inis.filter(i => i.estado === 'hecha').length
              return (
                <section key={o.id} className='space-y-3'>
                  <div className='rounded-2xl p-4 text-white' style={{ background: E.color }}>
                    <div className='flex items-start justify-between gap-3'>
                      <div>
                        <div className='text-xs uppercase tracking-wide opacity-80'>Objetivo {o.anio}</div>
                        <div className='text-lg font-semibold leading-snug'>{o.titulo}</div>
                        {o.descripcion && <div className='text-sm opacity-90 mt-1'>{o.descripcion}</div>}
                      </div>
                      <button onClick={() => setModal({ tipo: 'obj', v: o })} className='text-xs bg-white/20 rounded-lg px-2 py-1'>Editar</button>
                    </div>
                    <div className='mt-3 h-2 rounded-full bg-white/25 overflow-hidden'><div className='h-full bg-white' style={{ width: `${inis.length ? (hechas / inis.length) * 100 : 0}%` }} /></div>
                    <div className='text-xs mt-1 opacity-90'>{hechas} de {inis.length} iniciativas hechas</div>
                  </div>
                  {rs.map(r => <Resultado key={r.id} r={r} actual={actualDe(r)} ritmo={d.ritmo} inis={d.i.filter(i => i.resultado_id === r.id)} tareas={d.t} abrir={setModal} cambio={cargar} />)}
                  <button onClick={() => setModal({ tipo: 'kr', v: { objetivo_id: o.id, area: 'Ventas', unidad: 'numero', fuente: 'manual', sentido: 'mayor', orden: rs.length + 1 } })} className='w-full rounded-xl border-2 border-dashed border-gray-200 py-2.5 text-sm text-gray-500'>+ Resultado clave</button>
                </section>
              )
            })}
            {!d.o.some(o => o.empresa === emp) && <p className='card text-center text-gray-500 py-8'>Todavía no hay objetivos para {E.nombre}.</p>}
            <button onClick={() => setModal({ tipo: 'obj', v: { empresa: emp, anio: 2027, orden: 9 } })} className='btn w-full justify-center'>+ Objetivo para {E.nombre}</button>
          </div>
        )}

      {modal?.tipo === 'obj' && <EditObjetivo v={modal.v} cerrar={() => setModal(null)} listo={listo} />}
      {modal?.tipo === 'kr' && <EditResultado v={modal.v} cerrar={() => setModal(null)} listo={listo} />}
      {modal?.tipo === 'ini' && <EditIniciativa v={modal.v} empresa={E} tareas={d.t.filter(t => t.iniciativa_id === modal.v.id)} cerrar={() => setModal(null)} listo={listo} />}
    </div>
  )
}

/* ---------------- Resultado clave ---------------- */

function Resultado({ r, actual, ritmo, inis, tareas, abrir, cambio }) {
  const [abierto, setAbierto] = useState(false)
  const s = semaforo(r, actual, ritmo)
  const pct = r.meta && actual != null && r.unidad !== 'sino' ? Math.min(100, (actual / r.meta) * 100) : r.unidad === 'sino' && Number(actual) >= 1 ? 100 : 0
  const hechas = inis.filter(i => i.estado === 'hecha').length

  async function siguienteEstado(i) {
    const orden = ['por_hacer', 'en_curso', 'hecha']
    const sig = orden[(orden.indexOf(i.estado) + 1) % orden.length]
    const { error } = await supabase.from('plan_iniciativas').update({ estado: sig }).eq('id', i.id)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    cambio()
  }

  return (
    <div className='rounded-xl bg-white border border-gray-200 overflow-hidden' style={{ borderLeft: `5px solid ${s.color}` }}>
      <button className='w-full text-left p-3.5' onClick={() => setAbierto(!abierto)}>
        <div className='flex items-start justify-between gap-3'>
          <div className='min-w-0'>
            <span className='inline-block text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-0.5'>{r.area}</span>
            <div className='text-[15px] font-medium leading-snug'>{r.titulo}</div>
          </div>
          <div className='text-right shrink-0'>
            <div className='text-lg font-semibold' style={{ color: s.color }}>{fmt(actual, r.unidad)}</div>
            <div className='text-xs text-gray-500'>meta {fmt(r.meta, r.unidad)}</div>
          </div>
        </div>
        <div className='mt-2 h-2 rounded-full bg-gray-100 overflow-hidden'><div className='h-full rounded-full' style={{ width: `${pct}%`, background: s.color }} /></div>
        <div className='flex justify-between mt-1.5 text-xs text-gray-500'>
          <span><span style={{ color: s.color }}>●</span> {s.txt}{r.fuente !== 'manual' ? ' · automático' : ''}</span>
          <span>{hechas}/{inis.length} iniciativas {abierto ? '▲' : '▼'}</span>
        </div>
      </button>
      {abierto && (
        <div className='border-t border-gray-100 bg-gray-50 p-3 space-y-1.5'>
          {inis.map(i => {
            const e = EST[i.estado] || EST.por_hacer
            const ts = tareas.filter(t => t.iniciativa_id === i.id)
            const vencida = i.estado !== 'hecha' && i.fecha_limite && i.fecha_limite < hoyKey()
            return (
              <div key={i.id} className='flex items-center gap-2 rounded-lg bg-white border border-gray-200 px-2.5 py-2'>
                <button onClick={() => siguienteEstado(i)} className='shrink-0 text-[11px] font-semibold rounded-full px-2 py-1' style={{ background: e[2], color: e[3] }}>{e[1]}</button>
                <button onClick={() => abrir({ tipo: 'ini', v: i })} className='min-w-0 flex-1 text-left'>
                  <div className={`text-sm leading-snug ${i.estado === 'hecha' ? 'line-through text-gray-400' : ''}`}>{i.titulo}</div>
                  <div className='flex flex-wrap gap-x-2 text-xs text-gray-500'>
                    {i.responsable && <span>👤 {i.responsable}</span>}
                    {i.fecha_limite && <span className={vencida ? 'text-red-600 font-semibold' : ''}>📅 {fechaCorta(i.fecha_limite)}</span>}
                    {ts.length > 0 && <span>✅ {ts.filter(t => t.estado === 'hecha').length}/{ts.length} tareas</span>}
                  </div>
                </button>
              </div>
            )
          })}
          <div className='flex gap-2 pt-1'>
            <button onClick={() => abrir({ tipo: 'ini', v: { resultado_id: r.id, estado: 'por_hacer', orden: inis.length + 1 } })} className='btn flex-1 justify-center text-xs'>+ Iniciativa</button>
            <button onClick={() => abrir({ tipo: 'kr', v: r })} className='btn text-xs'>Editar resultado</button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Formularios ---------------- */

function Modal({ titulo, cerrar, children }) {
  return (
    <div className='fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4' onClick={cerrar}>
      <div className='bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[90vh] overflow-y-auto' onClick={e => e.stopPropagation()}>
        <div className='flex items-center justify-between mb-3'>
          <h2 className='text-base font-semibold'>{titulo}</h2>
          <button onClick={cerrar} className='text-gray-400 text-xl leading-none' aria-label='Cerrar'>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}
const Campo = ({ l, children }) => <label className='block'><span className='block text-xs font-medium text-gray-500 mb-1'>{l}</span>{children}</label>

function useGuardar(tabla, v, listo) {
  const [ocupado, setOcupado] = useState(false)
  async function guardar(datos) {
    setOcupado(true)
    const { error } = v.id ? await supabase.from(tabla).update(datos).eq('id', v.id) : await supabase.from(tabla).insert(datos)
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    listo()
  }
  async function borrar(texto) {
    if (!confirm(texto)) return
    const { error } = await supabase.from(tabla).delete().eq('id', v.id)
    if (error) { alert('No se pudo borrar: ' + error.message); return }
    listo()
  }
  return { ocupado, guardar, borrar }
}

function EditObjetivo({ v, cerrar, listo }) {
  const [f, setF] = useState({ titulo: v.titulo || '', descripcion: v.descripcion || '' })
  const { ocupado, guardar, borrar } = useGuardar('plan_objetivos', v, listo)
  return (
    <Modal titulo={v.id ? 'Editar objetivo' : 'Nuevo objetivo'} cerrar={cerrar}>
      <form className='space-y-3' onSubmit={e => { e.preventDefault(); if (f.titulo.trim()) guardar({ ...f, empresa: v.empresa, anio: v.anio || 2027, orden: v.orden || 0 }) }}>
        <Campo l='Objetivo (una frase)'><input value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} placeholder='Ej: Vender 4 sofás al día con utilidad' /></Campo>
        <Campo l='Descripción'><textarea rows={2} value={f.descripcion} onChange={e => setF({ ...f, descripcion: e.target.value })} /></Campo>
        <div className='flex gap-2'>
          <button disabled={ocupado} className='btn btn-primary flex-1 justify-center'>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          {v.id && <button type='button' className='btn text-red-600' onClick={() => borrar('¿Borrar este objetivo con todos sus resultados e iniciativas?')}>Borrar</button>}
        </div>
      </form>
    </Modal>
  )
}

function EditResultado({ v, cerrar, listo }) {
  const [f, setF] = useState({ titulo: v.titulo || '', area: v.area || 'Ventas', unidad: v.unidad || 'numero', meta: v.meta ?? '', actual: v.actual ?? '', fuente: v.fuente || 'manual', sentido: v.sentido || 'mayor', nota: v.nota || '' })
  const set = (k, x) => setF({ ...f, [k]: x })
  const { ocupado, guardar, borrar } = useGuardar('plan_resultados', v, listo)
  const num = x => (x === '' || x == null ? null : Number(String(x).replace(/\./g, '').replace(',', '.')))
  return (
    <Modal titulo={v.id ? 'Editar resultado clave' : 'Nuevo resultado clave'} cerrar={cerrar}>
      <form className='space-y-3' onSubmit={e => { e.preventDefault(); if (f.titulo.trim()) guardar({ ...f, meta: num(f.meta), actual: num(f.actual), objetivo_id: v.objetivo_id, orden: v.orden || 0 }) }}>
        <Campo l='Resultado clave (un número que se mide)'><input value={f.titulo} onChange={e => set('titulo', e.target.value)} placeholder='Ej: Sofás al mes por canales propios' /></Campo>
        <div className='grid grid-cols-2 gap-2'>
          <Campo l='Área'><select value={f.area} onChange={e => set('area', e.target.value)}>{AREAS.map(a => <option key={a}>{a}</option>)}</select></Campo>
          <Campo l='Unidad'><select value={f.unidad} onChange={e => set('unidad', e.target.value)}>{UNIDADES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
        </div>
        <Campo l='¿De dónde sale el número?'><select value={f.fuente} onChange={e => set('fuente', e.target.value)}>{FUENTES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
        <div className='grid grid-cols-2 gap-2'>
          <Campo l='Meta'><input inputMode='decimal' value={f.meta} onChange={e => set('meta', e.target.value)} placeholder='Por definir' /></Campo>
          {f.fuente === 'manual' && <Campo l={f.unidad === 'sino' ? 'Logrado (1 = sí, 0 = no)' : 'Cómo vamos hoy'}><input inputMode='decimal' value={f.actual} onChange={e => set('actual', e.target.value)} /></Campo>}
        </div>
        <Campo l='Mejor si es'><select value={f.sentido} onChange={e => set('sentido', e.target.value)}><option value='mayor'>Más alto</option><option value='menor'>Más bajo (ej. costos, días de entrega)</option></select></Campo>
        <Campo l='Nota'><textarea rows={2} value={f.nota} onChange={e => set('nota', e.target.value)} /></Campo>
        <div className='flex gap-2'>
          <button disabled={ocupado} className='btn btn-primary flex-1 justify-center'>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          {v.id && <button type='button' className='btn text-red-600' onClick={() => borrar('¿Borrar este resultado con sus iniciativas?')}>Borrar</button>}
        </div>
      </form>
    </Modal>
  )
}

function EditIniciativa({ v, empresa, tareas, cerrar, listo }) {
  const [f, setF] = useState({ titulo: v.titulo || '', responsable: v.responsable || '', fecha_limite: v.fecha_limite || '', estado: v.estado || 'por_hacer', nota: v.nota || '' })
  const [ts, setTs] = useState(tareas)
  const [nueva, setNueva] = useState('')
  const set = (k, x) => setF({ ...f, [k]: x })
  const { ocupado, guardar, borrar } = useGuardar('plan_iniciativas', v, listo)

  async function agregarTarea(e) {
    e.preventDefault()
    if (!nueva.trim()) return
    const { data, error } = await supabase.from('mi_tareas').insert({ titulo: nueva.trim(), proyecto: empresa.proyecto, iniciativa_id: v.id, prioridad: 'normal' }).select('id,titulo,estado,fecha,iniciativa_id').single()
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    setTs([...ts, data]); setNueva('')
  }
  async function marcar(t) {
    const hecha = t.estado !== 'hecha'
    const { error } = await supabase.from('mi_tareas').update({ estado: hecha ? 'hecha' : 'pendiente', hecha_en: hecha ? new Date().toISOString() : null, hecha_por: hecha ? 'Joseph' : null }).eq('id', t.id)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    setTs(ts.map(x => x.id === t.id ? { ...x, estado: hecha ? 'hecha' : 'pendiente' } : x))
  }

  return (
    <Modal titulo={v.id ? 'Iniciativa' : 'Nueva iniciativa'} cerrar={listo}>
      <form className='space-y-3' onSubmit={e => { e.preventDefault(); if (f.titulo.trim()) guardar({ ...f, fecha_limite: f.fecha_limite || null, resultado_id: v.resultado_id, orden: v.orden || 0 }) }}>
        <Campo l='Iniciativa (un proyecto que mueve el número)'><input value={f.titulo} onChange={e => set('titulo', e.target.value)} placeholder='Ej: Entrar a Falabella' /></Campo>
        <div className='grid grid-cols-2 gap-2'>
          <Campo l='Responsable'><input value={f.responsable} onChange={e => set('responsable', e.target.value)} placeholder='Yo' /></Campo>
          <Campo l='Fecha límite'><input type='date' value={f.fecha_limite} onChange={e => set('fecha_limite', e.target.value)} /></Campo>
        </div>
        <div className='flex gap-1.5'>
          {ESTADOS.map(([k, l, bg, c]) => (
            <button type='button' key={k} onClick={() => set('estado', k)} className='flex-1 text-xs font-semibold rounded-lg py-2 border-2'
              style={{ background: bg, color: c, borderColor: f.estado === k ? c : 'transparent' }}>{l}</button>
          ))}
        </div>
        <Campo l='Nota'><textarea rows={2} value={f.nota} onChange={e => set('nota', e.target.value)} /></Campo>
        <div className='flex gap-2'>
          <button disabled={ocupado} className='btn btn-primary flex-1 justify-center'>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          {v.id && <button type='button' className='btn text-red-600' onClick={() => borrar('¿Borrar esta iniciativa? Sus tareas se quedan en Tareas.')}>Borrar</button>}
        </div>
      </form>

      {v.id && (
        <div className='mt-5 pt-4 border-t border-gray-100'>
          <h3 className='text-sm font-semibold mb-2'>Paso a paso (tareas)</h3>
          <div className='space-y-1.5'>
            {ts.map(t => (
              <div key={t.id} className='flex items-center gap-2.5 rounded-lg border border-gray-200 px-2.5 py-2'>
                <button onClick={() => marcar(t)} aria-label={t.estado === 'hecha' ? 'Marcar pendiente' : 'Marcar hecha'}
                  className={`w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center text-sm ${t.estado === 'hecha' ? 'bg-green-600 border-green-600 text-white' : 'border-gray-300'}`}>{t.estado === 'hecha' ? '✓' : ''}</button>
                <span className={`text-sm flex-1 ${t.estado === 'hecha' ? 'line-through text-gray-400' : ''}`}>{t.titulo}</span>
                {t.fecha && <span className='text-xs text-gray-500'>{fechaCorta(t.fecha)}</span>}
              </div>
            ))}
            {!ts.length && <p className='text-xs text-gray-500'>Todavía sin tareas. También aparecen en Tareas y Mi Día.</p>}
          </div>
          <form onSubmit={agregarTarea} className='flex gap-2 mt-2'>
            <input value={nueva} onChange={e => setNueva(e.target.value)} placeholder='Nueva tarea…' />
            <button className='btn shrink-0'>Agregar</button>
          </form>
        </div>
      )}
    </Modal>
  )
}

/* ---------------- Revisión semanal ---------------- */

function Revision({ empresa, revisiones, listo }) {
  const [f, setF] = useState({ logros: '', siguiente: '', bloqueos: '' })
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e) {
    e.preventDefault()
    if (!f.logros.trim() && !f.siguiente.trim() && !f.bloqueos.trim()) return
    setOcupado(true)
    const { error } = await supabase.from('plan_revisiones').insert({ ...f, empresa: empresa.key, fecha: hoyKey() })
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    setF({ logros: '', siguiente: '', bloqueos: '' }); listo()
  }
  const campos = [['logros', '✅ ¿Qué se logró esta semana?'], ['siguiente', '➡️ ¿Qué sigue la próxima semana?'], ['bloqueos', '🚧 ¿Qué está frenando?']]
  return (
    <div className='space-y-4'>
      <form onSubmit={guardar} className='card space-y-3'>
        <div className='text-sm text-gray-600'>15 minutos a la semana por empresa: mira los números del plan y anota.</div>
        {campos.map(([k, l]) => <Campo key={k} l={l}><textarea rows={2} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></Campo>)}
        <button disabled={ocupado} className='btn btn-primary w-full justify-center'>{ocupado ? 'Guardando…' : `Guardar revisión de ${empresa.nombre}`}</button>
      </form>
      {revisiones.map(r => (
        <div key={r.id} className='rounded-xl bg-white border border-gray-200 p-3.5 text-sm space-y-1.5' style={{ borderLeft: `4px solid ${empresa.color}` }}>
          <div className='text-xs font-semibold text-gray-500'>{fechaCorta(r.fecha)}</div>
          {campos.map(([k, l]) => r[k] ? <div key={k}><span className='text-gray-500'>{l.split(' ')[0]}</span> {r[k]}</div> : null)}
        </div>
      ))}
      {!revisiones.length && <p className='text-center text-sm text-gray-500'>Todavía no hay revisiones de {empresa.nombre}.</p>}
    </div>
  )
}

/* ---------------- Día a día: micro tareas por día, colgadas de las iniciativas ---------------- */

const DIAS_L = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const PROY_EMP = { chester: 'chester', fabrica: 'chester', fabrica_nueva: 'chester', nuts: 'nuts', gunter: 'gunter', campus: 'campus' }

function lunesDe(k) {
  const [y, m, dd] = k.split('-').map(Number); const f = new Date(y, m - 1, dd)
  f.setDate(f.getDate() - ((f.getDay() + 6) % 7)); return keyOf(f)
}

function DiaADia({ d }) {
  const hoy = hoyKey()
  const [lunes, setLunes] = useState(lunesDe(hoy))
  const [dia, setDia] = useState(hoy)
  const [ts, setTs] = useState(null)
  const [texto, setTexto] = useState('')
  const [ini, setIni] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const dias = [...Array(7)].map((_, i) => sumarDias(i, new Date(lunes + 'T12:00')))

  // iniciativa → empresa (por su resultado y objetivo)
  const empDeIni = {}
  d.i.forEach(i => { const r = d.r.find(x => x.id === i.resultado_id); const o = r && d.o.find(x => x.id === r.objetivo_id); if (o) empDeIni[i.id] = o.empresa })
  const iniPorId = Object.fromEntries(d.i.map(i => [i.id, i]))
  const empDe = t => EMPRESAS.find(e => e.key === (t.iniciativa_id ? empDeIni[t.iniciativa_id] : PROY_EMP[t.proyecto]))

  async function cargar() {
    const [a, b] = await Promise.all([
      supabase.from('mi_tareas').select('id,titulo,estado,fecha,iniciativa_id,proyecto').gte('fecha', dias[0]).lte('fecha', dias[6]).order('created_at'),
      supabase.from('mi_tareas').select('id,titulo,estado,fecha,iniciativa_id,proyecto').eq('estado', 'pendiente').lt('fecha', hoy).order('fecha'),
    ])
    if (a.error || b.error) { alert('No se pudo cargar: ' + (a.error || b.error).message); setTs([]); return }
    setTs([...b.data.filter(t => !a.data.some(x => x.id === t.id)), ...a.data])
  }
  useEffect(() => { cargar() }, [lunes])

  async function agregar(e) {
    e.preventDefault()
    if (!texto.trim()) return
    setOcupado(true)
    const emp = ini ? EMPRESAS.find(x => x.key === empDeIni[ini]) : null
    const { error } = await supabase.from('mi_tareas').insert({ titulo: texto.trim(), fecha: dia, iniciativa_id: ini || null, proyecto: emp?.proyecto || 'chester', prioridad: 'normal' })
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    setTexto(''); cargar()
  }
  async function cambiar(t, datos) {
    const { error } = await supabase.from('mi_tareas').update(datos).eq('id', t.id)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    cargar()
  }
  const marcar = t => { const h = t.estado !== 'hecha'; cambiar(t, { estado: h ? 'hecha' : 'pendiente', hecha_en: h ? new Date().toISOString() : null, hecha_por: h ? 'Joseph' : null }) }

  if (!ts) return <p className='text-gray-500'>Cargando…</p>
  const delDia = k => ts.filter(t => t.fecha === k)
  const vencidas = ts.filter(t => t.fecha < hoy && t.estado === 'pendiente')
  const lista = delDia(dia)
  const hechas = lista.filter(t => t.estado === 'hecha').length

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <button className='btn text-xs' onClick={() => { const l = sumarDias(-7, new Date(lunes + 'T12:00')); setLunes(l); setDia(l) }}>◀ Semana</button>
        <button className='text-xs text-gray-500' onClick={() => { setLunes(lunesDe(hoy)); setDia(hoy) }}>Ir a hoy</button>
        <button className='btn text-xs' onClick={() => { const l = sumarDias(7, new Date(lunes + 'T12:00')); setLunes(l); setDia(l) }}>Semana ▶</button>
      </div>

      <div className='grid grid-cols-7 gap-1'>
        {dias.map((k, i) => {
          const tt = delDia(k), h = tt.filter(t => t.estado === 'hecha').length
          const sel = k === dia, esHoy = k === hoy
          return (
            <button key={k} onClick={() => setDia(k)} className='rounded-xl py-2 text-center border'
              style={sel ? { background: '#1a1a1a', borderColor: '#1a1a1a', color: '#fff' } : { background: '#fff', borderColor: esHoy ? '#1a1a1a' : '#e5e7eb' }}>
              <div className='text-[11px] opacity-70'>{DIAS_L[i]}</div>
              <div className='text-base font-semibold leading-tight'>{Number(k.slice(8))}</div>
              <div className='text-[10px] mt-0.5' style={{ color: sel ? '#d1d5db' : tt.length && h === tt.length ? '#16a34a' : '#6b7280' }}>{tt.length ? `${h}/${tt.length}` : '·'}</div>
            </button>
          )
        })}
      </div>

      <div className='card !p-4'>
        <div className='flex items-baseline justify-between mb-2'>
          <h2 className='font-semibold'>{fechaCorta(dia)}</h2>
          <span className='text-sm text-gray-500'>{hechas} de {lista.length} hechas</span>
        </div>
        <div className='h-2.5 rounded-full bg-gray-100 overflow-hidden mb-3'><div className='h-full rounded-full bg-green-600 transition-all' style={{ width: `${lista.length ? (hechas / lista.length) * 100 : 0}%` }} /></div>

        <form onSubmit={agregar} className='space-y-2 mb-3'>
          <input value={texto} onChange={e => setTexto(e.target.value)} placeholder='Nueva micro tarea para este día…' />
          <div className='flex gap-2'>
            <select value={ini} onChange={e => setIni(e.target.value)} className='flex-1'>
              <option value=''>¿Qué iniciativa mueve? (opcional)</option>
              {EMPRESAS.map(em => {
                const xs = d.i.filter(i => empDeIni[i.id] === em.key && i.estado !== 'hecha')
                return xs.length ? <optgroup key={em.key} label={`${em.emoji} ${em.nombre}`}>{xs.map(i => <option key={i.id} value={i.id}>{i.titulo}</option>)}</optgroup> : null
              })}
            </select>
            <button disabled={ocupado} className='btn btn-primary shrink-0'>Agregar</button>
          </div>
        </form>

        <div className='space-y-1.5'>
          {lista.map(t => <Micro key={t.id} t={t} emp={empDe(t)} ini={iniPorId[t.iniciativa_id]} marcar={() => marcar(t)} manana={() => cambiar(t, { fecha: sumarDias(1, new Date(t.fecha + 'T12:00')) })} />)}
          {!lista.length && <p className='text-center text-sm text-gray-500 py-4'>Nada para este día. Anota 3 a 5 micro tareas que muevan tus objetivos.</p>}
        </div>
      </div>

      {dia === hoy && vencidas.length > 0 && (
        <div className='card !p-4'>
          <h3 className='text-sm font-semibold text-red-600 mb-2'>🔴 Quedaron pendientes de días anteriores ({vencidas.length})</h3>
          <div className='space-y-1.5'>
            {vencidas.map(t => <Micro key={t.id} t={t} emp={empDe(t)} ini={iniPorId[t.iniciativa_id]} marcar={() => marcar(t)} hoyBtn={() => cambiar(t, { fecha: hoy })} />)}
          </div>
        </div>
      )}
    </div>
  )
}

function Micro({ t, emp, ini, marcar, manana, hoyBtn }) {
  const hecha = t.estado === 'hecha'
  return (
    <div className='flex items-center gap-2.5 rounded-xl bg-white border border-gray-200 px-3 py-2.5' style={{ borderLeft: `5px solid ${emp?.color || '#9ca3af'}` }}>
      <button onClick={marcar} aria-label={hecha ? 'Marcar pendiente' : 'Marcar hecha'}
        className={`w-7 h-7 shrink-0 rounded-full border-2 flex items-center justify-center ${hecha ? 'bg-green-600 border-green-600 text-white' : 'border-gray-300'}`}>{hecha ? '✓' : ''}</button>
      <div className='min-w-0 flex-1'>
        <div className={`text-[15px] leading-snug ${hecha ? 'line-through text-gray-400' : ''}`}>{t.titulo}</div>
        <div className='text-xs text-gray-500 truncate'>{emp ? `${emp.emoji} ${emp.nombre}` : 'Sin empresa'}{ini ? ` · ${ini.titulo}` : ''}{hoyBtn ? ` · era del ${fechaCorta(t.fecha)}` : ''}</div>
      </div>
      {!hecha && manana && <button onClick={manana} className='text-xs text-gray-500 border border-gray-200 rounded-lg px-2 py-1 shrink-0'>Mañana →</button>}
      {hoyBtn && <button onClick={hoyBtn} className='text-xs text-gray-700 border border-gray-300 rounded-lg px-2 py-1 shrink-0'>Pasar a hoy</button>}
    </div>
  )
}
