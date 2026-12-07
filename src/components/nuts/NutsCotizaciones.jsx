import { useEffect, useState } from 'react'
import { CARAMELO, pesos, Modal } from '@/lib/nuts'

/* Mr. Nuts · Cotizaciones (igual que en Mr. Chester): cliente + productos del catálogo u "otro",
   descuento y observaciones. Se envía por correo y como imagen por WhatsApp, tiene alarmas de seguimiento
   cada 2 días y con un botón se convierte en venta (descuenta inventario y entra al cierre de caja).
   Vigencia: 8 días. Todo pasa por funciones seguras nuts_cot_* con usuario + PIN. */

const VIGENCIA = 8
const OTRO = '__otro'
const DIAS_SEGUIMIENTO = 2
const MEDIOS = [['Transferencia', '📲'], ['Efectivo', '💵'], ['Datáfono', '💳'], ['Otro', '🧾']]
const itemVacio = () => ({ producto_id: '', nombre: '', detalle: '', cantidad: 1, precio: '' })
const clienteVacio = { nombre: '', empresa: '', cedula: '', telefono: '', email: '' }
const Card = ({ children, className = '' }) => <div className={`bg-white rounded-2xl p-4 shadow-sm ${className}`}>{children}</div>
const Boton = ({ children, primario, className = '', ...p }) => (
  <button {...p} className={`rounded-xl py-3 px-4 font-semibold disabled:opacity-40 ${className}`}
    style={primario ? { background: CARAMELO, color: '#fff' } : { background: '#fff', color: CARAMELO, border: '1px solid #E7D9C6' }}>{children}</button>
)
const Campo = ({ l, children }) => <label className='block text-sm font-semibold'>{l}<div className='mt-1'>{children}</div></label>
const inp = { fontSize: 16, padding: 10, width: '100%' }

export default function NutsCotizaciones({ datos, rpc, correoCot }) {
  const [vista, setVista] = useState('nueva')
  const [lista, setLista] = useState([])
  const recargar = () => rpc('nuts_cot_lista').then(l => setLista(l || [])).catch(() => {})
  useEffect(() => { recargar() }, [])
  const alarmas = lista.filter(tocaSeguimiento).length
  return (
    <div className='max-w-2xl mx-auto space-y-4'>
      <div className='grid grid-cols-2 gap-2'>
        {[['nueva', '➕ Nueva'], ['todas', `📋 Todas (${lista.length})${alarmas ? ` · 🔔 ${alarmas}` : ''}`]].map(([k, l]) => (
          <button key={k} onClick={() => { setVista(k); if (k === 'todas') recargar() }} className='rounded-xl py-3 font-semibold'
            style={vista === k ? { background: CARAMELO, color: '#fff' } : { background: '#fff', color: CARAMELO, border: '1px solid #E7D9C6' }}>{l}</button>
        ))}
      </div>
      {vista === 'nueva'
        ? <Nueva datos={datos} rpc={rpc} correoCot={correoCot} alGuardar={recargar} verTodas={() => { setVista('todas'); recargar() }} />
        : <Lista lista={lista} rpc={rpc} correoCot={correoCot} recargar={recargar} />}
    </div>
  )
}

/* ---------------- Nueva ---------------- */

function Nueva({ datos, rpc, correoCot, alGuardar, verTodas }) {
  const productos = datos.productos.filter(p => p.activo)
  const cats = [...new Set(productos.map(p => p.categoria || 'Otros'))]
  const [cli, setCli] = useState(clienteVacio)
  const [conocido, setConocido] = useState(null)
  const [items, setItems] = useState([itemVacio()])
  const [descuento, setDescuento] = useState('')
  const [obs, setObs] = useState('')
  const [errores, setErrores] = useState([])
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState(null)

  const setC = (k, v) => setCli(c => ({ ...c, [k]: v }))
  const setItem = (i, cambios) => setItems(a => a.map((it, k) => (k === i ? { ...it, ...cambios } : it)))
  const subtotal = items.reduce((s, it) => s + (Number(it.cantidad) || 0) * (Number(it.precio) || 0), 0)
  const desc = Number(descuento) || 0
  const total = Math.max(0, subtotal - desc)

  async function buscar(q) {
    if (String(q || '').trim().length < 5) return
    try {
      const c = await rpc('nuts_buscar_cliente', { p_q: q })
      if (c) { setConocido(c); setCli(x => ({ ...x, nombre: x.nombre || c.nombre || '', telefono: x.telefono || c.telefono || '', email: x.email || c.email || '', cedula: x.cedula || c.cedula || '' })) }
    } catch (e) {}
  }
  function elegir(i, id) {
    if (id === OTRO) return setItem(i, { producto_id: OTRO, nombre: '' })
    const p = productos.find(x => x.id === id)
    setItem(i, { producto_id: id, nombre: p?.nombre || '', precio: p?.precio ? String(p.precio) : items[i].precio })
  }
  function validar() {
    const e = []
    if (!cli.nombre.trim()) e.push('Escribe el nombre del cliente.')
    if (cli.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cli.email.trim())) e.push('El correo del cliente no es válido.')
    items.forEach((it, i) => {
      const n = items.length > 1 ? ` (producto ${i + 1})` : ''
      if (!it.nombre.trim()) e.push(`Elige o escribe el producto${n}.`)
      if (!(Number(it.cantidad) > 0)) e.push(`La cantidad debe ser mayor a 0${n}.`)
      if (!(Number(it.precio) > 0)) e.push(`Escribe el precio${n}.`)
    })
    if (desc > subtotal) e.push('El descuento no puede ser mayor al subtotal.')
    return e
  }
  async function guardar() {
    const e = validar(); setErrores(e)
    if (e.length) { window.scrollTo(0, 0); return }
    setGuardando(true)
    try {
      const cot = await rpc('nuts_cot_guardar', { p: {
        cliente: { nombre: cli.nombre, cedula: cli.cedula, telefono: cli.telefono, email: cli.email },
        empresa: cli.empresa, descuento: desc, observaciones: obs,
        items: items.map(it => ({ producto_id: it.producto_id && it.producto_id !== OTRO ? it.producto_id : null, nombre: it.nombre, detalle: it.detalle, cantidad: Number(it.cantidad), precio: Number(it.precio) })),
      } })
      const correo = cot.cliente?.email ? await correoCot(cot.id) : null
      setResultado({ cot, correo }); alGuardar()
    } catch (er) { setErrores(['La cotización NO se guardó: ' + er.message + '. Tus datos siguen en el formulario.']) }
    setGuardando(false); window.scrollTo(0, 0)
  }
  function otra() { setResultado(null); setErrores([]); setItems([itemVacio()]); setCli(clienteVacio); setConocido(null); setDescuento(''); setObs('') }

  if (resultado) return <Resultado {...resultado} correoCot={correoCot} otra={otra} verTodas={verTodas} />

  return (
    <div className='space-y-4'>
      {errores.length > 0 && (
        <div className='rounded-xl p-3 text-sm' style={{ background: '#FDECEC', color: '#9B1C1C' }} role='alert'>
          <b>Revisa esto antes de enviar:</b><ul className='list-disc ml-5 mt-1'>{errores.map(x => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
      <Card className='space-y-3'>
        <h2 className='font-bold text-lg'>👤 Cliente</h2>
        {conocido && <p className='text-xs font-semibold' style={{ color: '#1F6B3F' }}>💛 Ya nos conoce · {conocido.compras} {conocido.compras === 1 ? 'compra' : 'compras'}</p>}
        <div className='grid sm:grid-cols-2 gap-3'>
          <Campo l='Cédula o NIT'><input style={inp} inputMode='numeric' value={cli.cedula} onChange={e => setC('cedula', e.target.value)} onBlur={e => buscar(e.target.value)} /></Campo>
          <Campo l='Teléfono / WhatsApp'><input style={inp} type='tel' inputMode='tel' value={cli.telefono} onChange={e => setC('telefono', e.target.value)} onBlur={e => !conocido && buscar(e.target.value)} placeholder='Ej: 3001234567' /></Campo>
          <Campo l='Nombre *'><input style={inp} autoCapitalize='words' value={cli.nombre} onChange={e => setC('nombre', e.target.value)} /></Campo>
          <Campo l='Empresa (opcional)'><input style={inp} value={cli.empresa} onChange={e => setC('empresa', e.target.value)} placeholder='Ej: regalos de fin de año' /></Campo>
        </div>
        <Campo l='Correo (le llega la cotización)'><input style={inp} type='email' inputMode='email' autoCapitalize='none' value={cli.email} onChange={e => setC('email', e.target.value)} onBlur={e => !conocido && buscar(e.target.value)} placeholder='correo@ejemplo.com' /></Campo>
      </Card>

      <Card className='space-y-3'>
        <h2 className='font-bold text-lg'>🥜 Productos</h2>
        {items.map((it, i) => (
          <div key={i} className='rounded-xl border p-3 space-y-3' style={{ borderColor: '#EADFCF' }}>
            <div className='flex justify-between items-center'><b className='text-sm'>Producto {i + 1}</b>
              {items.length > 1 && <button type='button' className='text-sm' style={{ color: '#9B1C1C' }} onClick={() => setItems(a => a.filter((_, k) => k !== i))}>Quitar</button>}</div>
            <select style={inp} value={it.producto_id} onChange={e => elegir(i, e.target.value)} aria-label='Producto'>
              <option value=''>Elegir producto</option>
              {cats.map(c => <optgroup key={c} label={c}>{productos.filter(p => (p.categoria || 'Otros') === c).map(p => <option key={p.id} value={p.id}>{p.nombre} · {pesos(p.precio)}</option>)}</optgroup>)}
              <option value={OTRO}>Otro (escribirlo)</option>
            </select>
            {it.producto_id === OTRO && <Campo l='¿Qué producto?'><input style={inp} value={it.nombre} onChange={e => setItem(i, { nombre: e.target.value })} placeholder='Ej: Ancheta corporativa con logo' /></Campo>}
            <Campo l='Detalle (empaque, logo, tarjeta…)'><input style={inp} value={it.detalle} onChange={e => setItem(i, { detalle: e.target.value })} placeholder='Opcional' /></Campo>
            <div className='grid grid-cols-2 gap-3'>
              <Campo l='Cantidad'><input style={inp} type='number' min='1' inputMode='numeric' value={it.cantidad} onChange={e => setItem(i, { cantidad: e.target.value })} /></Campo>
              <Campo l='Precio unidad *'><input style={inp} inputMode='numeric' value={it.precio} onChange={e => setItem(i, { precio: e.target.value.replace(/\D/g, '') })} placeholder='Ej: 65000' /></Campo>
            </div>
            {Number(it.precio) > 0 && Number(it.cantidad) > 1 && <p className='text-sm text-right text-gray-600'>Subtotal: <b>{pesos(it.precio * it.cantidad)}</b></p>}
          </div>
        ))}
        <Boton type='button' className='w-full' onClick={() => setItems(a => [...a, itemVacio()])}>+ Agregar otro producto</Boton>
      </Card>

      <Card className='space-y-3'>
        <h2 className='font-bold text-lg'>💰 Total</h2>
        <Campo l='Descuento en pesos (opcional)'><input style={inp} inputMode='numeric' value={descuento} onChange={e => setDescuento(e.target.value.replace(/\D/g, ''))} placeholder='Ej: 20000' /></Campo>
        <div className='rounded-xl p-3 text-sm space-y-1' style={{ background: '#FBF4EA' }}>
          <div className='flex justify-between'><span className='text-gray-600'>Subtotal</span><span>{pesos(subtotal)}</span></div>
          {desc > 0 && <div className='flex justify-between' style={{ color: '#1F6B3F' }}><span>Descuento</span><span>− {pesos(desc)}</span></div>}
          <div className='flex justify-between text-lg pt-1 border-t' style={{ borderColor: '#EADFCF' }}><b>Total</b><b>{pesos(total)}</b></div>
          <p className='text-xs text-gray-500'>Válida por {VIGENCIA} días.</p>
        </div>
        <Campo l='Observaciones para el cliente'><textarea style={inp} rows={3} value={obs} onChange={e => setObs(e.target.value)} placeholder='Ej: Entrega el 18 de diciembre. Incluye tarjeta personalizada.' /></Campo>
      </Card>
      <Boton primario className='w-full text-lg' onClick={guardar} disabled={guardando}>{guardando ? 'Guardando y enviando…' : 'Guardar y enviar cotización'}</Boton>
    </div>
  )
}

/* ---------------- Después de guardar ---------------- */

function Resultado({ cot, correo: inicial, correoCot, otra, verTodas }) {
  const [correo, setCorreo] = useState(inicial)
  return (
    <Card className='space-y-3'>
      <div className='rounded-xl p-4' style={{ background: '#EAF5EE' }}>
        <p className='text-sm font-semibold' style={{ color: '#1F6B3F' }}>✓ Cotización guardada</p>
        <p className='text-3xl font-bold mt-1'>{cot.numero}</p>
        <p className='text-sm text-gray-600 mt-1'>{cot.cliente?.nombre} · {pesos(cot.total)} · válida hasta el {fechaLarga(venceEl(cot))}</p>
      </div>
      <EstadoCorreo correo={correo} cliente={cot.cliente} />
      <Compartir cot={cot} />
      {cot.cliente?.email && !correo?.cliente_ok && !correo?.enviando && <Boton className='w-full' onClick={async () => { setCorreo({ enviando: true }); setCorreo(await correoCot(cot.id)) }}>Reintentar correo</Boton>}
      <Boton className='w-full' onClick={otra}>Hacer otra cotización</Boton>
      <Boton className='w-full' onClick={verTodas}>Ver todas las cotizaciones</Boton>
    </Card>
  )
}

function EstadoCorreo({ correo, cliente }) {
  if (!correo) return !cliente?.email ? <p className='rounded-xl p-3 text-sm' style={{ background: '#FFF4DB', color: '#8A5300' }}>El cliente no tiene correo. Envíale la cotización por WhatsApp.</p> : null
  const [bg, fg] = correo.enviando ? ['#F3F0EB', '#555'] : correo.cliente_ok ? ['#EAF5EE', '#1F6B3F'] : ['#FFF4DB', '#8A5300']
  return (
    <div className='rounded-xl p-3 text-sm' style={{ background: bg, color: fg }}>
      {correo.enviando ? 'Enviando correo…' : correo.cliente_ok ? <>✓ Cotización enviada a <b>{cliente?.email}</b></> : <>⚠ No se pudo enviar el correo{cliente?.email ? <> a <b>{cliente.email}</b></> : ''}.<br />{correo.error}</>}
      {correo.copia_ok && <div className='text-gray-500 mt-1'>Copia enviada a Joseph</div>}
    </div>
  )
}

function Compartir({ cot }) {
  const [trabajando, setTrabajando] = useState(false)
  const [img, setImg] = useState(null)
  const tel = telWa(cot.cliente?.telefono)
  const msg = textoWhatsApp(cot)
  async function compartir() {
    setTrabajando(true)
    try {
      const blob = await dibujar(cot)
      const archivo = new File([blob], `Cotizacion-${cot.numero}.png`, { type: 'image/png' })
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try { await navigator.share({ files: [archivo], text: msg }) } catch (e) { if (e?.name !== 'AbortError') setImg(URL.createObjectURL(blob)) }
      } else setImg(URL.createObjectURL(blob))
    } catch (e) { alert('No se pudo crear la imagen: ' + e.message) }
    setTrabajando(false)
  }
  return (
    <div className='flex flex-col gap-2'>
      <Boton primario onClick={compartir} disabled={trabajando}>{trabajando ? 'Preparando imagen…' : '📄 Compartir cotización con logo'}</Boton>
      {tel && <a className='rounded-xl py-3 px-4 font-semibold text-center' style={{ background: '#fff', color: CARAMELO, border: '1px solid #E7D9C6' }} href={`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`} target='_blank' rel='noreferrer'>Enviar solo texto por WhatsApp</a>}
      {img && <div className='rounded-xl border p-2 text-center text-sm text-gray-600'>Mantén presionada la imagen para guardarla o compartirla.<img src={img} alt={`Cotización ${cot.numero}`} className='mt-2 rounded-lg' /></div>}
    </div>
  )
}

/* ---------------- Lista ---------------- */

const ESTADOS = {
  enviada: ['Enviada', '#E8F0FB', '#1E4E8C'], vencida: ['Vencida', '#F1EFE8', '#5F5E5A'], aceptada: ['Aceptada', '#EAF5EE', '#1F6B3F'],
  vendida: ['Vendida ✓', '#D8EFDF', '#14532D'], rechazada: ['No aceptó', '#FDECEC', '#9B1C1C'],
}
function estadoReal(c) { return c.estado === 'enviada' && venceEl(c) < hoyBogota() ? 'vencida' : c.estado }

function Lista({ lista, rpc, correoCot, recargar }) {
  const [abierta, setAbierta] = useState(null)
  const porSeguir = lista.filter(tocaSeguimiento)
  const [filtro, setFiltro] = useState(porSeguir.length ? 'seguir' : 'abiertas')
  const visibles = lista.filter(c => filtro === 'todas' ? true : filtro === 'seguir' ? tocaSeguimiento(c) : ['enviada', 'aceptada', 'vencida'].includes(estadoReal(c)))
  if (!lista.length) return <Card><p className='text-gray-500 text-center py-8'>Todavía no hay cotizaciones.</p></Card>
  return (
    <div className='space-y-3'>
      <div className='flex gap-2 text-sm flex-wrap'>
        {[['seguir', `🔔 Alarmas (${porSeguir.length})`], ['abiertas', 'Pendientes'], ['todas', 'Todas']].map(([k, l]) => (
          <button key={k} onClick={() => setFiltro(k)} className='px-3 py-1.5 rounded-full font-semibold'
            style={filtro === k ? { background: CARAMELO, color: '#fff' } : { background: '#fff', color: CARAMELO, border: '1px solid #E7D9C6' }}>{l}</button>
        ))}
      </div>
      {visibles.length === 0 && <p className='text-gray-500 text-center py-6'>{filtro === 'seguir' ? '¡Al día! No hay seguimientos pendientes.' : 'No hay cotizaciones pendientes.'}</p>}
      {visibles.map(c => <Fila key={c.id} c={c} abierta={abierta === c.id} toggle={() => setAbierta(abierta === c.id ? null : c.id)} rpc={rpc} correoCot={correoCot} recargar={recargar} />)}
    </div>
  )
}

function Fila({ c, abierta, toggle, rpc, correoCot, recargar }) {
  const est = estadoReal(c)
  const [lbl, bg, fg] = ESTADOS[est] || [est, '#eee', '#333']
  const [correo, setCorreo] = useState(null)
  const [vender, setVender] = useState(false)
  const resumen = (c.items || []).map(it => `${it.cantidad} × ${it.nombre}`).join(', ')
  const accion = async (fn, args) => { try { await rpc(fn, { p_id: c.id, ...args }); recargar() } catch (e) { alert(e.message) } }
  return (
    <div className='bg-white rounded-2xl shadow-sm overflow-hidden'>
      <button className='w-full text-left p-4' onClick={toggle} aria-expanded={abierta}>
        <div className='flex items-start justify-between gap-2'>
          <div className='min-w-0'>
            <div className='font-bold'>{c.numero} · {c.cliente?.nombre || 'Sin cliente'}{c.empresa ? <span className='font-normal text-gray-500'> · {c.empresa}</span> : ''}</div>
            <div className='text-sm text-gray-600 truncate'>{resumen}</div>
            <div className='text-xs text-gray-500 mt-0.5'>{fechaCorta(c.created_at)} · vence {fechaCorta(venceEl(c))}{c.creado_por ? ` · ${c.creado_por}` : ''}</div>
            {tocaSeguimiento(c) ? <span className='inline-block mt-1 text-xs px-2 py-0.5 rounded-full font-semibold' style={{ background: '#FDECEC', color: '#9B1C1C' }}>🔔 Seguimiento {textoAlarma(proximaAlarma(c) || hoyBogota())}</span>
              : proximaAlarma(c) && <span className='inline-block mt-1 text-xs text-gray-500'>🔔 {textoAlarma(proximaAlarma(c))}</span>}
          </div>
          <div className='text-right flex-none'>
            <div className='font-bold'>{pesos(c.total)}</div>
            <span className='inline-block text-xs px-2 py-0.5 rounded-full mt-1 font-semibold' style={{ background: bg, color: fg }}>{lbl}</span>
          </div>
        </div>
      </button>
      {abierta && (
        <div className='border-t p-4 space-y-3' style={{ borderColor: '#F1E8DC' }}>
          <ul className='text-sm space-y-1'>
            {(c.items || []).map((it, i) => <li key={i} className='flex justify-between gap-2'><span>{it.cantidad} × {it.nombre}{it.detalle ? ` · ${it.detalle}` : ''}</span><span className='flex-none'>{pesos(it.precio * it.cantidad)}</span></li>)}
            {Number(c.descuento) > 0 && <li className='flex justify-between' style={{ color: '#1F6B3F' }}><span>Descuento</span><span>− {pesos(c.descuento)}</span></li>}
          </ul>
          {c.observaciones && <p className='text-xs text-gray-600'>📝 {c.observaciones}</p>}
          {est !== 'vendida' && <Boton primario className='w-full' onClick={() => setVender(true)}>💰 Cobrar y convertir en venta</Boton>}
          <Compartir cot={c} />
          {c.cliente?.email && <Boton className='w-full' disabled={correo?.enviando} onClick={async () => { setCorreo({ enviando: true }); setCorreo(await correoCot(c.id)) }}>Reenviar por correo</Boton>}
          {correo && <EstadoCorreo correo={correo} cliente={c.cliente} />}
          {!['vendida', 'rechazada'].includes(est) && <Alarma c={c} accion={accion} />}
          {!['vendida', 'rechazada'].includes(est) && <Seguimiento c={c} rpc={rpc} correoCot={correoCot} recargar={recargar} />}
          {(c.seguimientos || []).length > 0 && <Historial c={c} />}
          {est !== 'vendida' && (
            <div className='flex gap-2'>
              {est !== 'aceptada' && <Boton className='flex-1 text-sm' onClick={() => accion('nuts_cot_estado', { p_estado: 'aceptada' })}>Aceptó</Boton>}
              {est !== 'rechazada' && <Boton className='flex-1 text-sm' onClick={() => accion('nuts_cot_estado', { p_estado: 'rechazada' })}>No aceptó</Boton>}
              {!['enviada', 'vencida'].includes(est) && <Boton className='flex-1 text-sm' onClick={() => accion('nuts_cot_estado', { p_estado: 'enviada' })}>Pendiente</Boton>}
            </div>
          )}
        </div>
      )}
      {vender && <Vender c={c} rpc={rpc} cerrar={() => setVender(false)} listo={recargar} />}
    </div>
  )
}

function Vender({ c, rpc, cerrar, listo }) {
  const [ocupado, setOcupado] = useState(false)
  const [err, setErr] = useState(null)
  const [hecho, setHecho] = useState(false)
  async function cobrar(medio) {
    setOcupado(true); setErr(null)
    try { await rpc('nuts_cot_vender', { p_id: c.id, p_medio: medio }); setHecho(true); listo() } catch (e) { setErr(e.message) }
    setOcupado(false)
  }
  return (
    <Modal titulo={`Cobrar ${c.numero}`} cerrar={cerrar}>
      {hecho ? <>
        <p className='rounded-xl p-4 text-center font-bold text-lg' style={{ background: '#EAF5EE', color: '#1F6B3F' }}>🎉 Venta registrada por {pesos(c.total)}</p>
        <p className='text-sm text-gray-600'>Se descontó del inventario y entra en el cierre de caja de hoy.</p>
        <Boton primario className='w-full' onClick={cerrar}>Listo</Boton>
      </> : <>
        <div className='rounded-xl p-3 flex justify-between' style={{ background: '#FBF4EA' }}><span>{c.cliente?.nombre}</span><b>{pesos(c.total)}</b></div>
        <p className='text-sm text-gray-600'>Se descuenta del inventario (tarros listos o bandejas) y queda como venta de hoy con el precio cotizado. ¿Cómo pagó?</p>
        <div className='grid grid-cols-2 gap-2'>
          {MEDIOS.map(([m, ic]) => <button key={m} disabled={ocupado} onClick={() => cobrar(m)} className='rounded-xl py-4 font-bold text-white disabled:opacity-40 flex flex-col items-center gap-1' style={{ background: CARAMELO }}><span className='text-2xl'>{ic}</span>{m}</button>)}
        </div>
        {err && <p className='text-sm rounded-lg p-2' style={{ background: '#FDECEC', color: '#9B1C1C' }}>{err}</p>}
      </>}
    </Modal>
  )
}

/* ---------------- Seguimiento y alarmas ---------------- */

function ultimoContacto(c) { return new Date(Math.max(...[c.created_at, ...(c.seguimientos || []).map(s => s.created_at)].map(f => new Date(f).getTime()))) }
function tocaSeguimiento(c) {
  const e = estadoReal(c)
  if (!['enviada', 'vencida', 'aceptada'].includes(e)) return false
  if (c.alarma) return c.alarma <= hoyBogota()
  if (e === 'aceptada') return false
  return (Date.now() - ultimoContacto(c).getTime()) / 86400000 >= DIAS_SEGUIMIENTO
}
function proximaAlarma(c) {
  if (c.alarma) return c.alarma
  if (!['enviada', 'vencida'].includes(estadoReal(c))) return null
  return hoyBogota(new Date(ultimoContacto(c).getTime() + DIAS_SEGUIMIENTO * 86400000))
}
function sumarDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
function textoAlarma(iso) {
  const d = Math.round((new Date(iso + 'T12:00:00Z') - new Date(hoyBogota() + 'T12:00:00Z')) / 86400000)
  return d < 0 ? `vencida hace ${-d} día${d === -1 ? '' : 's'}` : d === 0 ? 'hoy' : d === 1 ? 'mañana' : `el ${fechaCorta(iso)}`
}

function Alarma({ c, accion }) {
  const [nota, setNota] = useState(c.alarma_nota || '')
  const prox = proximaAlarma(c), hoy = hoyBogota(), vence = prox && prox <= hoy
  const poner = f => accion('nuts_cot_alarma', { p_fecha: f, p_nota: nota })
  return (
    <div className='rounded-xl border p-3 space-y-2' style={vence ? { borderColor: '#F5B5B5', background: '#FDECEC' } : { borderColor: '#EADFCF', background: '#FBF8F4' }}>
      <div className='flex justify-between items-center gap-2'>
        <span className='text-sm font-semibold' style={vence ? { color: '#9B1C1C' } : {}}>🔔 {prox ? `Alarma ${textoAlarma(prox)}` : 'Sin alarma'}{!c.alarma && prox ? ' (automática)' : ''}</span>
        {c.alarma && <button type='button' className='text-xs underline text-gray-500' onClick={() => poner(null)}>Quitar</button>}
      </div>
      {c.alarma_nota && <p className='text-xs text-gray-600'>📝 {c.alarma_nota}</p>}
      <div className='flex flex-wrap gap-1.5'>
        {[['Mañana', 1], ['En 3 días', 3], ['En 1 semana', 7]].map(([l, n]) => <button key={l} type='button' className='text-xs px-2.5 py-1 rounded-full border bg-white' onClick={() => poner(sumarDias(hoy, n))}>{l}</button>)}
        <input type='date' aria-label='Elegir fecha de alarma' min={hoy} className='text-xs px-2 py-1 rounded-full border bg-white' onChange={e => e.target.value && poner(e.target.value)} />
      </div>
      <input aria-label='Nota de la alarma' value={nota} onChange={e => setNota(e.target.value)} onBlur={() => c.alarma && nota !== (c.alarma_nota || '') && poner(c.alarma)} placeholder='Nota: ej. "llamar después de las 5"' style={{ ...inp, fontSize: 14, padding: 8 }} />
    </div>
  )
}

function plantillas(c) {
  const n = primerNombre(c.cliente?.nombre)
  return [
    { k: 'pendientes', t: 'Estamos pendientes', m: `Hola ${n}, ¿cómo estás? Te escribe la ardilla de Mr Nuts 🐿️. Queremos saber qué has pensado de la cotización ${c.numero}. Si quieres ajustar cantidades, empaques o la fecha de entrega, con gusto te ayudamos.` },
    { k: 'probar', t: 'Ofrecer muestra', m: `Hola ${n}, si quieres probar antes de decidir, te guardamos una muestra para que la pruebes (advertencia: es difícil comer solo una 😏). ¿Cuándo te queda bien? Cotización ${c.numero}.` },
    { k: 'vence', t: 'Antes de que venza', m: `Hola ${n}, te recordamos que la cotización ${c.numero} es válida hasta el ${fechaLarga(venceEl(c))}. Si la confirmas antes, te sostenemos el precio y separamos tu fecha de producción. ¿Te ayudamos a cerrarla?` },
    { k: 'libre', t: 'Mensaje propio', m: `Hola ${n}, ` },
  ]
}

function Seguimiento({ c, rpc, correoCot, recargar }) {
  const ops = plantillas(c)
  const [elegida, setElegida] = useState(ops[0].k)
  const [texto, setTexto] = useState(ops[0].m)
  const [estado, setEstado] = useState(null)
  const tel = telWa(c.cliente?.telefono)
  const registrar = async canal => { try { await rpc('nuts_cot_seguimiento', { p_id: c.id, p_canal: canal, p_mensaje: texto.trim() }); recargar(); return true } catch (e) { setEstado({ error: 'No quedó registrado: ' + e.message }); return false } }
  async function porWhatsApp() { window.open(`https://wa.me/${tel}?text=${encodeURIComponent(texto.trim())}`, '_blank'); if (await registrar('whatsapp')) setEstado({ ok: 'Seguimiento por WhatsApp registrado.' }) }
  async function porCorreo() {
    setEstado({ enviando: true })
    const r = await correoCot(c.id, texto.trim())
    if (!r.cliente_ok) return setEstado({ error: 'No se pudo enviar el correo: ' + (r.error || 'sin detalle') })
    if (await registrar('correo')) setEstado({ ok: `Seguimiento enviado a ${c.cliente.email}.` })
  }
  return (
    <div className='rounded-xl p-3 space-y-2' style={{ background: '#FFF8EC', border: '1px solid #F1DDB8' }}>
      <div className='font-semibold text-sm'>💬 Hacer seguimiento</div>
      <div className='flex flex-wrap gap-1.5'>
        {ops.map(o => <button key={o.k} type='button' onClick={() => { setElegida(o.k); setTexto(o.m) }} className='text-xs px-2.5 py-1 rounded-full border'
          style={elegida === o.k ? { background: CARAMELO, color: '#fff', borderColor: CARAMELO } : { background: '#fff' }}>{o.t}</button>)}
      </div>
      <textarea rows={5} value={texto} onChange={e => setTexto(e.target.value)} aria-label='Mensaje de seguimiento' style={{ ...inp, fontSize: 15 }} />
      <div className='flex gap-2'>
        {tel && <Boton primario className='flex-1' onClick={porWhatsApp} disabled={!texto.trim()}>WhatsApp</Boton>}
        {c.cliente?.email && <Boton className='flex-1' onClick={porCorreo} disabled={!texto.trim() || estado?.enviando}>{estado?.enviando ? 'Enviando…' : 'Correo'}</Boton>}
      </div>
      {!tel && !c.cliente?.email && <p className='text-sm text-gray-600'>El cliente no tiene WhatsApp ni correo.</p>}
      {estado?.ok && <p className='text-sm' style={{ color: '#1F6B3F' }}>✓ {estado.ok}</p>}
      {estado?.error && <p className='text-sm' style={{ color: '#9B1C1C' }}>{estado.error}</p>}
    </div>
  )
}

function Historial({ c }) {
  const l = [...(c.seguimientos || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  return (
    <div>
      <div className='font-semibold text-sm mb-1'>Historial</div>
      <ul className='space-y-1.5'>
        {l.map(s => <li key={s.id} className='text-sm rounded-lg p-2' style={{ background: '#FBF8F4' }}><div className='text-xs text-gray-500'>{s.canal === 'correo' ? '✉️ Correo' : '🟢 WhatsApp'} · {fechaHora(s.created_at)}{s.usuario ? ` · ${s.usuario}` : ''}</div><div className='line-clamp-2'>{s.mensaje}</div></li>)}
        <li className='text-xs text-gray-500 px-2'>📄 Cotización creada · {fechaHora(c.created_at)}</li>
      </ul>
    </div>
  )
}

/* ---------------- Utilidades ---------------- */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
function hoyBogota(d = new Date()) { return new Date(d.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10) }
function venceEl(c) { return sumarDias(hoyBogota(new Date(c.created_at || Date.now())), Number(c.vigencia_dias || VIGENCIA)) }
function fechaLarga(iso) { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${y}` }
function fechaCorta(iso) { const s = String(iso).length > 10 ? hoyBogota(new Date(iso)) : String(iso); const [, m, d] = s.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)}` }
function fechaHora(iso) { const d = new Date(new Date(iso).getTime() - 5 * 3600 * 1000); const h = d.getUTCHours(); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()].slice(0, 3)}, ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}` }
function primerNombre(n) { const s = String(n || '').trim().split(/\s+/)[0] || ''; return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() }
function telWa(t) { const n = String(t || '').replace(/\D/g, ''); return n.length === 10 ? '57' + n : n }

function textoWhatsApp(c) {
  const l = [`🐿️ *MR NUTS* · Fresh roasted nuts`, `━━━━━━━━━━━━━━`, `Hola ${primerNombre(c.cliente?.nombre)}, te comparto tu *cotización ${c.numero}*:`, ``]
  ;(c.items || []).forEach(it => { l.push(`🥜 *${it.cantidad} × ${it.nombre}* — ${pesos(it.precio * it.cantidad)}`); if (it.detalle) l.push(`   ${it.detalle}`) })
  l.push(``)
  if (Number(c.descuento) > 0) l.push(`🎁 Descuento: −${pesos(c.descuento)}`)
  l.push(`💰 *Total: ${pesos(c.total)}*`, `⏳ Válida hasta el ${fechaLarga(venceEl(c))}`)
  if (c.observaciones) l.push(``, `📝 ${c.observaciones}`)
  l.push(`━━━━━━━━━━━━━━`, `¿La confirmamos? Escríbenos por aquí y la ardilla se pone manos a la obra.`, `mrnuts.com.co · @mr.nutscol`)
  return l.join('\n')
}

function cargarImagen(src) { return new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('logo')); i.src = src }) }

async function dibujar(cot) {
  const items = cot.items || []
  const W = 1080, CAFE = '#663D1F', CREMA = '#F6EFE6', DORADO = '#E8A23A', TEXTO = '#3B2414', SUAVE = '#8A6F5A'
  const serif = 'Georgia, "Times New Roman", serif', sans = 'Helvetica, Arial, sans-serif'
  const altoItem = it => 70 + (it.detalle ? 40 : 0)
  const desc = Number(cot.descuento) > 0
  const obs = cot.observaciones ? cot.observaciones.slice(0, 200) : ''
  const x0 = 70, y0 = 430, cw = W - 140
  const ch = 290 + items.reduce((s, it) => s + altoItem(it), 0) + (desc ? 60 : 0) + 140
  const H = y0 + ch + 60 + (obs ? 60 + Math.ceil(obs.length / 55) * 36 : 0) + 120 + 150
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  const rect = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill() }
  const corta = (t, max) => { let s = String(t); while (g.measureText(s).width > max && s.length > 3) s = s.slice(0, -2); return s === String(t) ? s : s + '…' }

  g.fillStyle = CREMA; g.fillRect(0, 0, W, H)
  g.fillStyle = CAFE; g.fillRect(0, 0, W, 320)
  try { const logo = await cargarImagen('/nuts-logo.jpg'); const lw = 240; g.save(); g.beginPath(); g.roundRect ? g.roundRect((W - lw) / 2, 40, lw, logo.height * (lw / logo.width), 24) : g.rect((W - lw) / 2, 40, lw, lw); g.clip(); g.drawImage(logo, (W - lw) / 2, 40, lw, logo.height * (lw / logo.width)); g.restore() } catch (e) {}
  g.fillStyle = DORADO; rect(W / 2 - 220, 330, 440, 70, 35)
  g.textAlign = 'center'; g.fillStyle = CAFE; g.font = `bold 30px ${sans}`; g.fillText('C O T I Z A C I Ó N', W / 2, 376)

  g.fillStyle = '#ffffff'; rect(x0, y0, cw, ch, 32)
  g.textAlign = 'left'; g.fillStyle = SUAVE; g.font = `26px ${sans}`; g.fillText('COTIZACIÓN', x0 + 50, y0 + 70)
  g.fillStyle = CAFE; g.font = `bold 76px ${serif}`; g.fillText(cot.numero || '', x0 + 50, y0 + 155)
  g.fillStyle = SUAVE; g.font = `30px ${sans}`; g.fillText(corta([cot.cliente?.nombre, cot.empresa].filter(Boolean).join(' · '), cw - 100), x0 + 50, y0 + 205)
  g.fillStyle = DORADO; g.fillRect(x0 + 50, y0 + 235, 90, 5)
  let y = y0 + 310
  items.forEach(it => {
    g.textAlign = 'left'; g.fillStyle = TEXTO; g.font = `bold 32px ${sans}`; g.fillText(corta(`${it.cantidad} × ${it.nombre}`, cw - 420), x0 + 50, y)
    g.textAlign = 'right'; g.fillText(pesos(it.precio * it.cantidad), x0 + cw - 50, y)
    if (it.detalle) { g.textAlign = 'left'; g.fillStyle = SUAVE; g.font = `26px ${sans}`; g.fillText(corta(it.detalle, cw - 100), x0 + 50, y + 40) }
    const yl = y + altoItem(it) - 42; g.strokeStyle = '#F1E8DC'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 50, yl); g.lineTo(x0 + cw - 50, yl); g.stroke()
    y += altoItem(it)
  })
  if (desc) { g.textAlign = 'left'; g.fillStyle = SUAVE; g.font = `28px ${sans}`; g.fillText('Descuento', x0 + 50, y); g.textAlign = 'right'; g.fillStyle = '#1F6B3F'; g.font = `bold 30px ${sans}`; g.fillText('− ' + pesos(cot.descuento), x0 + cw - 50, y); y += 60 }
  const by = y0 + ch - 136
  g.fillStyle = CAFE; rect(x0 + 40, by, cw - 80, 96, 24)
  g.textAlign = 'left'; g.fillStyle = DORADO; g.font = `bold 28px ${sans}`; g.fillText('TOTAL', x0 + 80, by + 60)
  g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.font = `bold 48px ${serif}`; g.fillText(pesos(cot.total), x0 + cw - 80, by + 66)
  let y2 = y0 + ch + 60
  g.textAlign = 'center'; g.fillStyle = CAFE; g.font = `bold 30px ${sans}`; g.fillText(`Válida hasta el ${fechaLarga(venceEl(cot))}`, W / 2, y2)
  if (obs) {
    g.fillStyle = SUAVE; g.font = `26px ${sans}`; let linea = ''; y2 += 50
    obs.split(/\s+/).forEach(p => { const pr = linea ? linea + ' ' + p : p; if (g.measureText(pr).width > cw - 60) { g.fillText(linea, W / 2, y2); y2 += 36; linea = p } else linea = pr })
    if (linea) g.fillText(linea, W / 2, y2)
  }
  g.fillStyle = SUAVE; g.font = `22px ${sans}`; g.fillText(`Emitida el ${fechaLarga(hoyBogota(new Date(cot.created_at || Date.now())))} · Precios en pesos colombianos`, W / 2, H - 190)
  g.fillStyle = CAFE; g.fillRect(0, H - 150, W, 150)
  g.fillStyle = '#ffffff'; g.font = `30px ${serif}`; g.fillText('Mr Nuts · Fresh roasted nuts 🐿️', W / 2, H - 88)
  g.fillStyle = DORADO; g.font = `bold 24px ${sans}`; g.fillText('mrnuts.com.co  ·  @mr.nutscol', W / 2, H - 46)
  return new Promise((ok, mal) => cv.toBlob(b => (b ? ok(b) : mal(new Error('no se generó la imagen'))), 'image/png'))
}
