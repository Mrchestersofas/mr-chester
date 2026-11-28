import { useEffect, useState } from 'react'
import { CARAMELO, pesos, gramos, colorNuez, tipoEmpaque, Empaque, Modal } from '@/lib/nuts'

/* Planear: Mónica escribe qué necesita para una feria o un pedido grande (ej. 50 tarros, 30 conos)
   y el sistema calcula todo: cuánta nuez caramelizada, cuántos batches, cuánto crudo, azúcar y canela,
   tiempo de máquina, envases, y qué falta comprar comparado con lo que hay. Los planes se guardan para volver a ellos. */

const MIN_MAQUINA = 17 // minutos por batch
const RENDIMIENTO = 920 // gramos que salen de un batch si todavía no hay lotes para promediar
const ENVASE = { tarro: 'Tarros', frasco: 'Frascos', cono: 'Conos', caja: 'Cajas' }
const kg = g => (g / 1000).toLocaleString('es-CO', { maximumFractionDigits: 2 }) + ' kg'
const NUEVO = { id: '', nombre: '', fecha: '', items: {} }

export default function NutsPlanear({ datos, rpc }) {
  const productos = datos.productos.filter(p => p.activo)
  const nueces = datos.nueces.filter(n => n.activo)
  const cats = ['Todos', ...Array.from(new Set(productos.map(p => p.categoria || 'Otros')))]
  const [planes, setPlanes] = useState([])
  const [plan, setPlan] = useState(null)
  const [cat, setCat] = useState('Todos')
  const [usarListos, setUsarListos] = useState(true)
  const [usarBandejas, setUsarBandejas] = useState(false)
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [borrar, setBorrar] = useState(false)

  async function cargarPlanes() { try { setPlanes(await rpc('nuts_planes_lista') || []) } catch (e) { setMsg({ ok: false, t: e.message }) } }
  useEffect(() => { cargarPlanes() }, [])

  const items = plan?.items || {}
  const poner = (id, n) => setPlan(p => { const it = { ...p.items }; const v = Math.max(0, Math.floor(Number(n) || 0)); if (v > 0) it[id] = v; else delete it[id]; return { ...p, items: it } })

  // ——— El cálculo ———
  const lineas = Object.entries(items).map(([id, cant]) => ({ p: productos.find(x => x.id === id), cant })).filter(x => x.p)
  const unidades = lineas.reduce((a, x) => a + x.cant, 0)
  const valor = lineas.reduce((a, x) => a + x.cant * x.p.precio, 0)
  const envases = {}
  const porNuez = {}
  lineas.forEach(({ p, cant }) => {
    const aHacer = Math.max(0, cant - (usarListos ? Number(p.stock || 0) : 0))
    const tipo = tipoEmpaque(p.nombre)
    envases[tipo] = (envases[tipo] || 0) + aHacer
    Object.entries(p.receta || {}).forEach(([nid, g]) => { porNuez[nid] = (porNuez[nid] || 0) + Number(g) * aHacer })
  })
  const calc = nueces.filter(n => porNuez[n.id] > 0).map(n => {
    const lotes = datos.lotes.filter(l => l.nuez_id === n.id)
    const rinde = lotes.length ? Math.round(lotes.reduce((a, l) => a + Number(l.salida), 0) / lotes.length) : RENDIMIENTO
    const enBandeja = usarBandejas ? lotes.reduce((a, l) => a + Number(l.restante), 0) : 0
    const caramelizado = Math.max(0, porNuez[n.id] - enBandeja)
    const batches = Math.ceil(caramelizado / rinde)
    const armados = Number(datos.batches[n.id] || 0)
    const porArmar = Math.max(0, batches - armados)
    const crudoNecesario = porArmar * n.nuez_g
    const crudoHay = Number(datos.crudo[n.id] || 0)
    const falta = Math.max(0, crudoNecesario - crudoHay)
    const precioKg = n.precio_compra && n.caja_kg ? n.precio_compra / n.caja_kg : null
    return { n, total: porNuez[n.id], enBandeja, caramelizado, rinde, batches, armados, porArmar, crudoNecesario, crudoHay, falta, azucar: porArmar * n.azucar_g, canela: porArmar * n.canela_g, costoFalta: precioKg ? falta / 1000 * precioKg : null }
  })
  const totBatches = calc.reduce((a, c) => a + c.batches, 0)
  const horas = totBatches * MIN_MAQUINA / 60
  const azucar = calc.reduce((a, c) => a + c.azucar, 0)
  const canela = calc.reduce((a, c) => a + c.canela, 0)
  const faltantes = calc.filter(c => c.falta > 0)
  const costoCompra = faltantes.reduce((a, c) => a + (c.costoFalta || 0), 0)

  async function guardar() {
    setOcupado(true); setMsg(null)
    try {
      const id = await rpc('nuts_guardar_plan', { p: { id: plan.id, nombre: plan.nombre, fecha: plan.fecha, items: plan.items } })
      setPlan(p => ({ ...p, id })); await cargarPlanes(); setMsg({ ok: true, t: '✓ Plan guardado' }); setTimeout(() => setMsg(null), 2500)
    } catch (e) { setMsg({ ok: false, t: e.message }) }
    setOcupado(false)
  }
  async function eliminar() {
    setOcupado(true)
    try { await rpc('nuts_borrar_plan', { p_id: plan.id }); setPlan(null); setBorrar(false); await cargarPlanes() } catch (e) { setMsg({ ok: false, t: e.message }) }
    setOcupado(false)
  }

  // ——— Lista de planes ———
  if (!plan) return (
    <div className='space-y-4'>
      <button onClick={() => setPlan({ ...NUEVO })} className='w-full rounded-2xl py-5 font-bold text-white text-lg shadow-sm' style={{ background: CARAMELO }}>+ Nuevo plan (feria, evento, pedido grande)</button>
      {msg && !msg.ok && <p className='rounded-xl p-3 text-sm' style={{ background: '#FDECEC', color: '#9B1C1C' }}>{msg.t}</p>}
      {planes.length === 0 ? <p className='bg-white rounded-2xl p-5 text-gray-600'>Todavía no hay planes guardados.</p> : (
        <div className='grid gap-3' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {planes.map(pl => {
            const n = Object.values(pl.items || {}).reduce((a, v) => a + Number(v), 0)
            return (
              <button key={pl.id} onClick={() => setPlan({ id: pl.id, nombre: pl.nombre, fecha: pl.fecha || '', items: pl.items || {} })} className='bg-white rounded-2xl p-4 text-left shadow-sm' style={{ border: '1px solid #E7D9C6' }}>
                <div className='text-2xl'>📅</div>
                <div className='font-bold text-lg leading-tight mt-1'>{pl.nombre}</div>
                <div className='text-sm text-gray-500'>{pl.fecha ? new Date(pl.fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }) : 'Sin fecha'} · {n} unidades</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )

  // ——— Editor del plan ———
  const vis = productos.filter(p => cat === 'Todos' || (p.categoria || 'Otros') === cat)
  return (
    <div className='space-y-4'>
      <div className='flex items-center gap-3'>
        <button onClick={() => setPlan(null)} className='text-sm underline' style={{ color: CARAMELO }}>← Planes</button>
      </div>
      <div className='bg-white rounded-2xl p-4 shadow-sm grid gap-3 sm:grid-cols-2'>
        <label className='block text-sm font-semibold'>Nombre del plan
          <input value={plan.nombre} onChange={e => setPlan(p => ({ ...p, nombre: e.target.value }))} placeholder='Ej. Feria Buró diciembre' className='w-full mt-1' style={{ fontSize: 16, padding: 10 }} />
        </label>
        <label className='block text-sm font-semibold'>Fecha
          <input type='date' value={plan.fecha} onChange={e => setPlan(p => ({ ...p, fecha: e.target.value }))} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }} />
        </label>
      </div>

      <h2 className='font-bold text-lg'>1. ¿Qué necesitas?</h2>
      <div className='flex gap-2 overflow-x-auto pb-1'>
        {cats.map(c => <button key={c} onClick={() => setCat(c)} className='rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap' style={c === cat ? { background: CARAMELO, color: '#fff' } : { background: '#fff', color: CARAMELO, border: '1px solid #E7D9C6' }}>{c}</button>)}
      </div>
      <div className='grid gap-2' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
        {vis.map(p => {
          const v = items[p.id] || 0
          return (
            <div key={p.id} className='bg-white rounded-xl p-2 flex items-center gap-2' style={{ border: v ? `2px solid ${CARAMELO}` : '1px solid #E7D9C6' }}>
              <div className='w-12 h-12 rounded-lg flex-none overflow-hidden' style={{ background: '#EFE6DA' }}>{p.foto && <img src={p.foto} alt='' className='w-full h-full' style={{ objectFit: 'cover' }} />}</div>
              <div className='flex-1 min-w-0'><div className='text-sm font-semibold leading-tight'>{p.nombre}</div>{p.stock > 0 && <div className='text-[11px]' style={{ color: '#2F7A4C' }}>{p.stock} ya armados</div>}</div>
              <button aria-label={`Menos ${p.nombre}`} onClick={() => poner(p.id, v - 1)} className='w-9 h-9 rounded-lg border text-lg flex-none'>−</button>
              <input aria-label={`Cantidad de ${p.nombre}`} type='number' inputMode='numeric' min='0' value={v || ''} placeholder='0' onChange={e => poner(p.id, e.target.value)} className='w-14 text-center flex-none' style={{ fontSize: 16, padding: 6 }} />
              <button aria-label={`Más ${p.nombre}`} onClick={() => poner(p.id, v + 1)} className='w-9 h-9 rounded-lg border text-lg flex-none'>+</button>
            </div>
          )
        })}
      </div>

      <h2 className='font-bold text-lg pt-2'>2. Lo que hay que preparar</h2>
      {unidades === 0 ? <p className='bg-white rounded-2xl p-5 text-gray-600'>Escribe arriba las cantidades y aquí aparece todo calculado.</p> : <>
        <div className='grid gap-2 sm:grid-cols-2 text-sm'>
          <label className='flex items-center gap-3 bg-white rounded-xl px-4 py-3 font-semibold'><input type='checkbox' className='w-5 h-5 flex-none' checked={usarListos} onChange={e => setUsarListos(e.target.checked)} /><span>Descontar lo que ya está armado</span></label>
          <label className='flex items-center gap-3 bg-white rounded-xl px-4 py-3 font-semibold'><input type='checkbox' className='w-5 h-5 flex-none' checked={usarBandejas} onChange={e => setUsarBandejas(e.target.checked)} /><span>Descontar lo que hay en bandejas</span></label>
        </div>

        <div className='grid grid-cols-2 sm:grid-cols-4 gap-2 text-center'>
          <Cifra v={unidades} t='unidades' />
          <Cifra v={totBatches} t='batches a la máquina' />
          <Cifra v={horas.toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' h'} t={`de máquina (${MIN_MAQUINA} min c/u)`} />
          <Cifra v={pesos(valor)} t='si se vende todo' />
        </div>

        <div className='grid gap-3' style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {calc.map(c => (
            <div key={c.n.id} className='bg-white rounded-2xl overflow-hidden shadow-sm'>
              <div className='px-4 py-2 font-bold text-lg' style={{ background: colorNuez(c.n.nombre) }}>{c.n.nombre}</div>
              <div className='p-4 space-y-2 text-sm'>
                <Fila t='Caramelizado que se necesita' v={gramos(c.caramelizado)} />
                {c.enBandeja > 0 && <Fila t='(ya hay en bandejas)' v={gramos(c.enBandeja)} />}
                <Fila t={`Batches a la máquina (sale ~${c.rinde} g c/u)`} v={c.batches} fuerte />
                {c.armados > 0 && <Fila t='Batches ya armados' v={c.armados} />}
                <Fila t='Batches por armar' v={c.porArmar} />
                <div className='border-t pt-2' />
                <Fila t='Crudo necesario' v={kg(c.crudoNecesario)} />
                <Fila t='Crudo que hay' v={kg(c.crudoHay)} />
                <div className='rounded-lg px-3 py-2 font-bold text-center' style={c.falta > 0 ? { background: '#FDECEC', color: '#9B1C1C' } : { background: '#EAF5EE', color: '#1F6B3F' }}>
                  {c.falta > 0 ? `Faltan ${kg(c.falta)}` : '✓ Alcanza el crudo'}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className='grid gap-3 sm:grid-cols-2'>
          <section className='bg-white rounded-2xl p-4 shadow-sm space-y-3'>
            <h3 className='font-bold'>Envases</h3>
            <div className='flex flex-wrap gap-3'>
              {Object.entries(envases).filter(([, n]) => n > 0).map(([t, n]) => (
                <div key={t} className='flex items-center gap-2 rounded-xl px-3 py-2' style={{ background: CARAMELO, color: '#fff' }}>
                  <Empaque tipo={t} size={30} /><div><div className='text-xl font-bold leading-none'>{n}</div><div className='text-xs'>{ENVASE[t]}</div></div>
                </div>
              ))}
            </div>
            <p className='text-xs text-gray-500'>Más etiquetas, bolsas y cucharitas para la feria.</p>
          </section>
          <section className='bg-white rounded-2xl p-4 shadow-sm space-y-2'>
            <h3 className='font-bold'>🛒 Lista de compras</h3>
            {faltantes.length === 0 ? <p className='text-sm' style={{ color: '#1F6B3F' }}>✓ No hay que comprar nuez: alcanza con lo que hay.</p> : faltantes.map(c => (
              <Fila key={c.n.id} t={`${c.n.nombre} crudo`} v={`${kg(c.falta)}${c.costoFalta ? ' · ~' + pesos(c.costoFalta) : ''}`} fuerte />
            ))}
            <Fila t='Azúcar para los batches' v={kg(azucar)} />
            <Fila t='Canela' v={gramos(canela)} />
            {costoCompra > 0 && <p className='text-xs text-gray-500'>Costo aproximado de la nuez que falta, con el último precio registrado.</p>}
          </section>
        </div>
      </>}

      {msg && <p className='rounded-xl p-3 font-semibold' style={{ background: msg.ok ? '#EAF5EE' : '#FDECEC', color: msg.ok ? '#1F6B3F' : '#9B1C1C' }}>{msg.t}</p>}
      <div className='flex gap-2'>
        <button disabled={ocupado || !plan.nombre.trim() || unidades === 0} onClick={guardar} className='flex-1 rounded-xl py-4 font-bold text-white disabled:opacity-40' style={{ background: CARAMELO }}>Guardar plan</button>
        {plan.id && <button onClick={() => setBorrar(true)} className='rounded-xl px-4 py-4 font-semibold border' style={{ color: '#9B1C1C' }}>Borrar</button>}
      </div>
      {borrar && (
        <Modal titulo='¿Borrar este plan?' cerrar={() => setBorrar(false)}>
          <p className='text-sm text-gray-600'>Se borra "{plan.nombre}". No se puede deshacer. No afecta el inventario.</p>
          <button disabled={ocupado} onClick={eliminar} className='w-full rounded-xl py-3 font-bold text-white' style={{ background: '#9B1C1C' }}>Sí, borrar</button>
        </Modal>
      )}
    </div>
  )
}

function Cifra({ v, t }) { return <div className='bg-white rounded-xl py-3 shadow-sm'><div className='text-xl font-bold' style={{ color: CARAMELO }}>{v}</div><div className='text-xs text-gray-500'>{t}</div></div> }
function Fila({ t, v, fuerte }) { return <div className='flex justify-between gap-3'><span className='text-gray-600'>{t}</span><span className={fuerte ? 'font-bold' : ''}>{v}</span></div> }
