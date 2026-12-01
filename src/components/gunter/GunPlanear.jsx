import { useEffect, useState } from 'react'
import { VERDE, ROJO, CREMA, DORADO, pesos, cant, hoyISO, Tarjeta, Boton, Cifra } from '@/lib/gunter'
import { pronostico, necesidad, pedidoSugerido, DIAS, DIAS3 } from '@/lib/gunterPlan'

/* Planear: pronóstico de ventas de la semana, pedido sugerido a cada proveedor y la lista de preparación de hoy.
   Mientras no haya 2 semanas de ventas, usa el estimado diario que se pone en la pestaña ⚙️ Estimado. */

const TABS = [['pron', '📈 Pronóstico'], ['pedido', '🛒 Pedido'], ['hoy', '📝 Hoy'], ['est', '⚙️ Estimado']]

export function usePlan(rpc) {
  const [h, setH] = useState(null)
  const recargar = () => rpc('gun_historia', { p_dias: 35 }, false).then(setH).catch(() => setH({ ventas: [], config: {} }))
  useEffect(() => { recargar() }, [])
  return [h, recargar]
}

export function ListaHoy({ datos, h }) {
  const pron = pronostico({ productos: datos.productos, historia: h.ventas, config: h.config, desde: hoyISO(), dias: 1 })
  const hoy = pron[0]
  if (!hoy.abierto) return <p className='text-sm text-gray-500'>Hoy el local está cerrado. 😴</p>
  const { nec, prep } = necesidad({ productos: datos.productos, insumos: datos.insumos, dias: [hoy] })
  const ins = id => datos.insumos.find(i => i.id === id)
  const seg = 1 + Number(h.config.seguridad_pct ?? 20) / 100
  const preparar = Object.entries(prep).map(([id, q]) => ({ i: ins(id), q: q * seg - Math.max(ins(id)?.stock || 0, 0) })).filter(x => x.i && x.q > 0)
  const directos = Object.entries(nec).filter(([id]) => !prep[id] && !Object.keys(ins(id)?.receta || {}).length && ins(id) && !['Ingredientes'].includes(ins(id).categoria))
  const ventasEsp = Object.entries(hoy.cant).reduce((a, [pid, q]) => a + q * (datos.productos.find(p => p.id === pid)?.precio || 0), 0)
  return (
    <div className='space-y-3'>
      <p className='text-sm text-gray-600'>Hoy esperamos vender unos <b>{Math.round(Object.values(hoy.cant).reduce((a, b) => a + b, 0))} productos</b> ({pesos(ventasEsp)}) · {hoy.fuente === 'historia' ? 'según los últimos ' + DIAS[hoy.wd] + ' ' : 'según el estimado'}</p>
      {preparar.length > 0 && <div className='rounded-xl p-3' style={{ background: '#FFF4DB' }}>
        <b>🥣 Preparar antes de abrir</b>
        {preparar.map(x => <div key={x.i.id} className='flex justify-between text-sm py-1'><span>{x.i.nombre}</span><b>{cant(Math.ceil(x.q / 10) * 10, x.i.unidad)}</b></div>)}
      </div>}
      <div className='rounded-xl p-3' style={{ background: CREMA }}>
        <b>✅ Tener listo para el día</b>
        {directos.sort((a, b) => (ins(a[0]).orden || 99) - (ins(b[0]).orden || 99)).map(([id, q]) => { const i = ins(id), falta = q * seg > i.stock; return (
          <div key={id} className='flex justify-between text-sm py-1'><span>{i.nombre}</span><b style={{ color: falta ? ROJO : VERDE }}>{cant(Math.ceil(q * seg), i.unidad)}{falta ? ` · hay ${cant(Math.max(i.stock, 0), i.unidad)} ⚠️` : ''}</b></div>) })}
      </div>
    </div>
  )
}

export default function GunPlanear({ datos, rpc, yo }) {
  const [tab, setTab] = useState('pron')
  const [h, recargar] = usePlan(rpc)
  const [est, setEst] = useState(null)
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (h && !est) setEst({ estimado: { ...(h.config.estimado || {}) }, ajuste: h.config.ajuste_semana ?? 0, seg: h.config.seguridad_pct ?? 20, dias: h.config.dias_abierto || [1, 2, 3, 4, 5, 6] }) }, [h])
  if (!h) return <p className='text-gray-500'>Cargando…</p>
  const prods = datos.productos.filter(p => p.activo)
  const pron = pronostico({ productos: datos.productos, historia: h.ventas, config: h.config, desde: hoyISO(), dias: 14 })
  const semana = pron.slice(0, 7)
  const totalDia = d => Object.values(d.cant).reduce((a, b) => a + b, 0)
  const plataDia = d => Object.entries(d.cant).reduce((a, [pid, q]) => a + q * (prods.find(p => p.id === pid)?.precio || 0), 0)
  const pedido = pedidoSugerido({ productos: datos.productos, insumos: datos.insumos, pron, config: h.config })
  const porProv = {}
  pedido.filter(x => x.paquetes > 0).forEach(x => { const k = x.i.proveedor || 'Sin proveedor'; (porProv[k] = porProv[k] || []).push(x) })
  const admin = yo.rol === 'admin'

  async function guardarEst() {
    try {
      const limpio = Object.fromEntries(Object.entries(est.estimado).map(([k, v]) => [k, Number(v) || 0]))
      await rpc('gun_guardar_config', { p_clave: 'estimado', p_valor: limpio }, false)
      await rpc('gun_guardar_config', { p_clave: 'ajuste_semana', p_valor: Number(est.ajuste) || 0 }, false)
      await rpc('gun_guardar_config', { p_clave: 'seguridad_pct', p_valor: Number(est.seg) || 0 }, false)
      await rpc('gun_guardar_config', { p_clave: 'dias_abierto', p_valor: est.dias }, false)
      setMsg('✓ Guardado'); recargar(); setTimeout(() => setMsg(null), 2500)
    } catch (e) { setMsg(e.message) }
  }
  const textoPedido = (prov, xs) => `Hola${prov !== 'Sin proveedor' ? ' ' + prov : ''}, para Günter necesito:\n${xs.map(x => `• ${x.paquetes} ${x.i.presentacion_nombre || (x.i.unidad === 'und' ? 'unidades' : x.i.unidad)} de ${x.i.nombre}`).join('\n')}\n¡Gracias!`

  return (
    <div className='space-y-4'>
      <div className='flex gap-2 overflow-x-auto'>{TABS.filter(t => t[0] !== 'est' || admin).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className='flex-none rounded-full px-4 py-2 text-sm font-semibold' style={tab === k ? { background: VERDE, color: '#fff' } : { background: '#fff', color: VERDE }}>{l}</button>)}</div>

      {tab === 'pron' && <>
        <div className='grid grid-cols-2 gap-3'>
          <Cifra t='Ventas esperadas · 7 días' v={pesos(semana.reduce((a, d) => a + plataDia(d), 0))} s={`${Math.round(semana.reduce((a, d) => a + totalDia(d), 0))} productos`} />
          <Cifra t='Base del cálculo' v={semana.some(d => d.fuente === 'historia') ? 'Ventas reales' : 'Estimado'} s={semana.some(d => d.fuente === 'historia') ? 'promedio del mismo día, últimas 4 semanas' : 'hasta tener 2 semanas de ventas'} color={DORADO} />
        </div>
        <Tarjeta>
          <h2 className='font-bold mb-2'>Próximos 7 días</h2>
          {semana.map(d => { const max = Math.max(1, ...semana.map(plataDia)); return (
            <div key={d.dia} className='flex items-center gap-2 py-1.5 text-sm'>
              <span className='w-16 flex-none'>{d.dia === hoyISO() ? 'Hoy' : DIAS3[d.wd]} {Number(d.dia.slice(8))}</span>
              {d.abierto ? <><div className='flex-1 h-6 rounded bg-gray-100 overflow-hidden'><div className='h-full rounded' style={{ width: `${plataDia(d) / max * 100}%`, background: d.fuente === 'historia' ? VERDE : DORADO }} /></div>
                <span className='w-28 text-right flex-none'><b>{pesos(plataDia(d))}</b><span className='text-xs text-gray-500'> · {Math.round(totalDia(d))}</span></span></>
                : <span className='flex-1 text-gray-400'>Cerrado</span>}
            </div>) })}
          <p className='text-xs text-gray-500 mt-2'>🟩 según ventas reales · 🟨 según el estimado</p>
        </Tarjeta>
        <Tarjeta>
          <h2 className='font-bold mb-2'>Por producto · semana</h2>
          {prods.map(p => { const q = semana.reduce((a, d) => a + (d.cant[p.id] || 0), 0); return q > 0 && (
            <div key={p.id} className='flex items-center gap-2 py-1 text-sm border-b last:border-0'>{p.foto && <img src={p.foto} alt='' className='w-8 h-8 rounded object-cover' />}<span className='flex-1'>{p.nombre}</span><b>{Math.round(q)}</b></div>) })}
        </Tarjeta>
      </>}

      {tab === 'pedido' && <>
        <p className='text-sm text-gray-600'>Lo que hay que pedir para cubrir hasta la próxima entrega de cada proveedor, con {h.config.seguridad_pct ?? 20}% de colchón, menos lo que ya hay en el inventario.</p>
        {Object.keys(porProv).length === 0 ? <Tarjeta><p className='text-sm'>✅ Con lo que hay alcanza. No hay que pedir nada por ahora.</p></Tarjeta> :
          Object.entries(porProv).map(([prov, xs]) => (
            <Tarjeta key={prov}>
              <div className='flex justify-between items-center mb-2'><h2 className='font-bold'>🚚 {prov}</h2><b>{pesos(xs.reduce((a, x) => a + x.costo, 0))}</b></div>
              {xs.map(x => (
                <div key={x.i.id} className='flex justify-between gap-2 text-sm border-b py-2'>
                  <span><b>{x.i.nombre}</b><span className='block text-xs text-gray-500'>necesitas {cant(Math.ceil(x.necesita), x.i.unidad)} para {x.horizonte} días · hay {cant(Math.max(x.i.stock, 0), x.i.unidad)}</span></span>
                  <span className='text-right flex-none'><b style={{ color: ROJO }}>{x.paquetes} {x.i.presentacion_nombre || (x.i.unidad === 'und' ? 'und' : x.i.unidad)}</b>{x.costo > 0 && <span className='block text-xs text-gray-500'>{pesos(x.costo)}</span>}</span>
                </div>))}
              <a href={`https://wa.me/?text=${encodeURIComponent(textoPedido(prov, xs))}`} target='_blank' rel='noreferrer' className='block text-center mt-3 rounded-xl py-3 font-bold text-white' style={{ background: '#1FA855' }}>💬 Mandar pedido por WhatsApp</a>
            </Tarjeta>))}
        <p className='text-xs text-gray-500'>Para que el pedido sea exacto, en Ajustes → Insumos pon de cada uno: proveedor, cómo viene (ej. paquete de 10), cada cuántos días se pide y cuántos días tarda en llegar.</p>
      </>}

      {tab === 'hoy' && <Tarjeta><h2 className='font-bold mb-2'>📝 Lista de hoy</h2><ListaHoy datos={datos} h={h} /></Tarjeta>}

      {tab === 'est' && est && <>
        <Tarjeta className='space-y-3'>
          <h2 className='font-bold'>Días que abre el local</h2>
          <div className='flex gap-1 flex-wrap'>{DIAS3.map((d, k) => <button key={k} onClick={() => setEst({ ...est, dias: est.dias.includes(k) ? est.dias.filter(x => x !== k) : [...est.dias, k].sort() })} className='rounded-full px-3 py-1.5 text-sm font-semibold' style={est.dias.includes(k) ? { background: VERDE, color: '#fff' } : { background: '#eee' }}>{d}</button>)}</div>
          <div className='grid grid-cols-2 gap-2'>
            <label className='text-sm font-semibold'>Ajuste de esta semana (%)<input inputMode='numeric' value={est.ajuste} onChange={e => setEst({ ...est, ajuste: e.target.value.replace(/[^\d-]/g, '') })} className='w-full mt-1' /><span className='text-xs text-gray-500 font-normal'>ej. +15 si es quincena o hay partido</span></label>
            <label className='text-sm font-semibold'>Colchón de seguridad (%)<input inputMode='numeric' value={est.seg} onChange={e => setEst({ ...est, seg: e.target.value.replace(/\D/g, '') })} className='w-full mt-1' /><span className='text-xs text-gray-500 font-normal'>de más en cada pedido</span></label>
          </div>
        </Tarjeta>
        <Tarjeta>
          <h2 className='font-bold mb-1'>¿Cuántos crees que vas a vender en un día normal?</h2>
          <p className='text-xs text-gray-500 mb-2'>Se usa hasta que haya 2 semanas de ventas reales; después el sistema calcula solo.</p>
          {prods.map(p => <div key={p.id} className='flex items-center gap-2 py-1 text-sm'>{p.foto && <img src={p.foto} alt='' className='w-8 h-8 rounded object-cover' />}<span className='flex-1'>{p.nombre}</span>
            <input inputMode='numeric' value={est.estimado[p.id] ?? ''} onChange={e => setEst({ ...est, estimado: { ...est.estimado, [p.id]: e.target.value.replace(/\D/g, '') } })} className='w-16 text-right' /></div>)}
          <p className='text-sm mt-2'>Total al día: <b>{Object.values(est.estimado).reduce((a, b) => a + Number(b || 0), 0)} productos</b> · {pesos(prods.reduce((a, p) => a + Number(est.estimado[p.id] || 0) * p.precio, 0))}</p>
        </Tarjeta>
        {msg && <p className='text-sm font-semibold' style={{ color: VERDE }}>{msg}</p>}
        <Boton className='w-full' onClick={guardarEst}>Guardar</Boton>
      </>}
    </div>
  )
}
