import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { marcarEntregado } from '@/lib/entregar'
import { enviarDisculpa, yaTieneDisculpa, resumenDisculpa, corregirFechaDisculpa } from '@/lib/disculpa'
import AtencionSolicitudes from '@/components/AtencionSolicitudes'
import { planificar, hoyColombia, sumarHabiles, diaAnteriorHabil, fechasDisponibles, cupoLibre, capacidad, primerDiaPlan } from '@/lib/planificador'

/* Atención al cliente.
   Retrasados: pedidos con fecha vencida o que no alcanzan la fecha prometida. Para cada compra se
   sugiere la nueva fecha (la de la programación), se arma un mensaje de disculpa y con un toque se
   abre WhatsApp y se reprograma la fecha de entrega en el ERP. */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const URL_SEGUIMIENTO = 'https://seguimiento.mrchester.com.co'
const URL_RESENA = 'https://g.page/r/CdUhuxBZ7DZNECE/review'
function fechaLarga(iso) { if (!iso) return ''; const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}` }
function fechaCorta(iso) { if (!iso) return '—'; const [, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)}` }
function primerNombre(n) { const x = String(n || '').trim().split(/\s+/)[0] || ''; return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() }
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5)

function mensaje(x, fecha, avisos) {
  const nombre = primerNombre(x.cliente?.nombre)
  const productos = x.items.map(i => i.pedido.tipo_sofa + (Number(i.pedido.cantidad) > 1 ? ` ×${i.pedido.cantidad}` : '')).join(' + ')
  const listo = x.items.every(i => i.etapa_actual === 'despacho')
  const intro = avisos > 0
    ? [`Sabemos que ya te habíamos dado una nueva fecha para tu *${productos}* (pedido ${x.g}) y no pudimos cumplirla. Te pedimos sinceras disculpas: entendemos tu molestia y tienes toda la razón.`,
       'Nuestro equipo está haciendo seguimiento diario a tu pedido para que esta vez sí te cumplamos.']
    : listo
      ? [`Queremos contarte personalmente que tu *${productos}* (pedido ${x.g}) ya está terminado, pero su entrega se retrasó. Lamentamos mucho la espera y entendemos lo importante que es para ti tenerlo en casa.`]
      : [`Queremos escribirte personalmente para contarte que tu *${productos}* (pedido ${x.g}) tiene un retraso en la fabricación. Lamentamos mucho esta situación y entendemos lo importante que es para ti recibirlo a tiempo.`,
         'Cada sofá Mr. Chester se hace a mano, pieza por pieza, y en estas semanas tenemos una demanda muy alta. Preferimos tomarnos el tiempo necesario antes que entregarte algo que no cumpla con nuestra calidad.']
  return [
    '♛ *MR. CHESTER* ♛',
    '',
    `Hola, ${nombre} 🤍`,
    '',
    ...intro.flatMap(t => [t, '']),
    `📅 Tu nueva fecha de entrega es el *${fechaLarga(fecha)}*.`,
    '',
    `Ya quedó reprogramado en nuestro sistema. Puedes seguir el avance de tu sofá aquí: ${URL_SEGUIMIENTO} (con tu número de cédula).`,
    '',
    'Si tienes cualquier inquietud, escríbenos por aquí y con gusto te atendemos.',
    '',
    'Gracias de corazón por tu paciencia y por confiar en nosotros 🙏',
    '*Equipo Mr. Chester*',
  ].join('\n')
}

const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
// Va en todos los mensajes al cliente cuando el pedido está listo o se va a despachar
const ENVIO = '🚚 *Importante:* el valor del envío no está incluido y se paga directamente al transportador.'

function mensajeConfirmar(x, fecha) {
  const nombre = primerNombre(x.cliente?.nombre)
  const productos = x.items.map(i => i.pedido.tipo_sofa + (Number(i.pedido.cantidad) > 1 ? ` ×${i.pedido.cantidad}` : '')).join(' + ')
  const listo = x.items.every(i => i.etapa_actual === 'despacho')
  const saldo = x.items.reduce((a, i) => a + Number(i.pedido.precio_venta || 0) - Number(i.pedido.abono || 0), 0)
  return [
    '♛ *MR. CHESTER* ♛',
    '',
    `Hola, ${nombre} 👋`,
    '',
    listo
      ? `Te contamos que tu *${productos}* (pedido ${x.g}) ya está terminado ✨ y te confirmamos que sale de despacho el *${fechaLarga(fecha)}* 📅`
      : `Te escribimos para confirmarte que tu *${productos}* (pedido ${x.g}) tiene fecha de despacho el *${fechaLarga(fecha)}* 📅`,
    '',
    'Unos días antes te contactamos por aquí para coordinar la hora de entrega 🚚',
    ...(saldo > 0 ? ['', `Te recordamos que el saldo de *${pesos(saldo)}* se paga antes del despacho.`] : []),
    '',
    ENVIO,
    '',
    `Puedes seguir el avance de tu sofá aquí: ${URL_SEGUIMIENTO} (con tu número de cédula).`,
    '',
    'Cualquier inquietud, escríbenos por aquí y con gusto te ayudamos.',
    '',
    '¡Gracias por elegir Mr. Chester! 🛋️',
    '*Equipo Mr. Chester*',
  ].join('\n')
}

function mensajeDespacho(x, fecha, hoy, medios) {
  const nombre = primerNombre(x.cliente?.nombre)
  const productos = x.items.map(i => i.pedido.tipo_sofa + (Number(i.pedido.cantidad) > 1 ? ` ×${i.pedido.cantidad}` : '')).join(' + ')
  const saldo = x.items.reduce((a, i) => a + Number(i.pedido.precio_venta || 0) - Number(i.pedido.abono || 0), 0)
  const cuando = fecha === hoy ? `*hoy, ${fechaLarga(fecha)},*` : fecha === sumarHabiles(hoy, 1) || fecha === sumarDiasISO(hoy, 1) ? `*mañana, ${fechaLarga(fecha)}*` : `el *${fechaLarga(fecha)}*`
  return [
    '♛ *MR. CHESTER* ♛',
    '',
    `¡Hola, ${nombre}! 🎉`,
    '',
    `Estamos emocionados de contarte que ${cuando} estaremos haciendo el despacho de tu *${productos}* (pedido ${x.g}) 🚚🛋️`,
    '',
    'Por favor ten en cuenta:',
    '• Que haya alguien en la dirección para recibirlo.',
    '• Revisar que el sofá pase por la puerta, el ascensor o las escaleras.',
    '• Si tu edificio pide autorización para el ingreso de muebles, déjala lista.',
    '',
    ENVIO,
    ...(saldo > 0 ? ['', `💰 Recuerda que el saldo a pagar es de *${pesos(saldo)}* y debe estar cancelado antes del despacho.`, ...(medios ? ['', 'Puedes pagar por:', medios] : []), '', 'Envíanos el comprobante por este chat 🙏'] : ['', '✅ Tu pedido ya está pagado completo.']),
    '',
    'Cualquier inquietud, escríbenos por aquí. ¡Ya casi lo tienes en casa! 🙌',
    '*Equipo Mr. Chester*',
  ].join('\n')
}
function sumarDiasISO(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

export default function Atencion() {
  const [lista, setLista] = useState(null)
  const [todos, setTodos] = useState([])
  const [tab, setTab] = useState('retrasados')
  useEffect(() => { if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'solicitudes') setTab('solicitudes') }, [])
  const [buscar, setBuscar] = useState('')
  const [medios, setMedios] = useState('')
  const [usados, setUsados] = useState({})
  useEffect(() => { supabase.from('ajustes').select('valor').eq('clave', 'medios_pago').maybeSingle().then(({ data }) => setMedios(data?.valor || '')) }, [])
  const [error, setError] = useState(null)
  const hoy = hoyColombia()

  async function cargar() {
    const [{ data: filas, error: e }, { data: productos }, { data: hist }] = await Promise.all([
      supabase.from('programacion_produccion').select('*, pedido:pedidos(id, numero, grupo, tipo_sofa, cantidad, estado, estado_cliente, fecha_pedido, fecha_entrega, precio_venta, abono, observaciones, cliente:clientes(nombre, telefono, ciudad, email))'),
      supabase.from('productos').select('referencia, categoria'),
      supabase.from('historial_estados').select('pedido_id, nota, created_at').ilike('nota', 'Reprogramado%'),
    ])
    if (e) { setError(e.message); return }
    const { plan, usados: us } = planificar(filas || [], productos || [])
    setUsados(us)
    const avisosDe = id => (hist || []).filter(h => h.pedido_id === id)
    const grupos = {}
    plan.forEach(f => { const g = f.pedido.grupo || f.pedido.numero; (grupos[g] = grupos[g] || []).push(f) })
    const out = Object.entries(grupos).map(([g, items]) => {
      const prometida = items.map(i => i.prometida).filter(Boolean).sort()[0] || ''
      const propio = {}
      items.filter(i => i.etapa_actual === 'cola').forEach(i => { propio[i.dia_inicio] = (propio[i.dia_inicio] || 0) + i.cupos })
      const cupos = items.filter(i => i.etapa_actual === 'cola').reduce((a, i) => a + i.cupos, 0)
      const listos = items.every(i => i.etapa_actual !== 'cola')
      const sugerida = listos ? sumarHabiles(primerDiaPlan(hoy), 1) : (fechasDisponibles(us, cupos || 1, 1, propio)[0]?.despacho || items.map(i => i.entrega_max).sort().slice(-1)[0])
      const vencido = prometida && prometida < hoy
      const tarde = items.some(i => i.estado === 'tarde')
      const avisos = avisosDe(items[0].pedido.id)
      return { g, items, cliente: items[0].pedido.cliente, prometida, sugerida, propio, cupos, listos, vencido, tarde, avisos: avisos.length, ultimoAviso: avisos.map(a => a.created_at).sort().slice(-1)[0] }
    }).sort((a, b) => a.prometida.localeCompare(b.prometida))
    setTodos(out.filter(x => !x.items.every(i => i.etapa_actual === 'completado')))
    setLista(out.filter(x => x.vencido || x.tarde))
  }
  useEffect(() => { cargar() }, [])

  if (error) return <div className='p-4 max-w-2xl mx-auto'><p className='rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>No se pudo cargar: {error}</p></div>
  if (!lista) return <div className='p-4 text-gray-500'>Revisando pedidos…</div>

  const vencidos = lista.filter(x => x.vencido)
  const proximos = lista.filter(x => !x.vencido)
  return (
    <div className='p-4 max-w-2xl mx-auto'>
      <h1 className='text-xl font-medium'>Atención al cliente</h1>
      <p className='text-sm text-gray-500 mb-4'>Avísale al cliente antes de que pregunte. La nueva fecha sale de la programación de la fábrica; puedes cambiarla.</p>

      <div className='relative mb-3'>
        <input type='search' aria-label='Buscar cliente' className='w-full pr-9' placeholder='🔍 Buscar cliente, pedido o referencia…' value={buscar} onChange={e => setBuscar(e.target.value)} />
        {buscar && <button type='button' aria-label='Borrar búsqueda' onClick={() => setBuscar('')} className='absolute right-3 top-1/2 -translate-y-1/2 text-gray-400'>✕</button>}
      </div>

      {buscar.trim() ? (() => {
        const sinTilde = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        const q = sinTilde(buscar.trim())
        const vis = todos.filter(x => [x.g, x.cliente?.nombre, x.cliente?.telefono, ...x.items.map(i => i.pedido.tipo_sofa)].some(t => sinTilde(t).includes(q)))
        return (
          <>
            <p className='text-xs text-gray-500 mb-2'>{vis.length ? `${vis.length} resultado${vis.length > 1 ? 's' : ''}. Abre el pedido y elige el mensaje.` : 'No hay pedidos activos con esa búsqueda.'}</p>
            <div className='space-y-3'>{vis.map(x => <Retrasado key={'b' + x.g} x={x} hoy={hoy} recargar={cargar} medios={medios} usados={usados} modo={x.vencido || x.tarde ? 'disculpa' : x.items.every(i => i.etapa_actual === 'despacho') ? 'despacho' : 'confirmar'} />)}</div>
          </>
        )
      })() : (<>
      <div className='flex flex-wrap gap-2 mb-4'>
        {[['retrasados', `⏰ Retrasados (${lista.length})`], ['solicitudes', '📨 Solicitudes'], ['estado', '📍 Estado cliente'], ['confirmar', '✅ Confirmar'], ['resenas', '⭐ Reseñas']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg ${tab === k ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>{l}</button>
        ))}
      </div>

      {tab === 'solicitudes' ? <AtencionSolicitudes todos={todos} /> : tab === 'resenas' ? <Resenas /> : tab === 'estado' ? <EstadosCliente todos={todos} recargar={cargar} /> : tab === 'confirmar' ? (() => {
        const vis = todos
        return (
          <>
            <p className='text-xs text-gray-500 mb-2'>Mensaje para confirmarle al cliente su fecha de entrega, sin disculpas. Si cambias la fecha, también se reprograma en el ERP.</p>
            <div className='space-y-3'>{vis.map(x => <Retrasado key={'c' + x.g} x={x} hoy={hoy} recargar={cargar} medios={medios} usados={usados} modo={x.items.every(i => i.etapa_actual === 'despacho') ? 'despacho' : 'confirmar'} />)}</div>
            {!vis.length && <div className='card text-center text-gray-500 py-6'>No hay pedidos activos.</div>}
          </>
        )
      })() : (<>

      <div className='grid grid-cols-2 gap-3 mb-4'>
        <div className='card text-center'><p className={`text-2xl font-bold ${vencidos.length ? 'text-red-600' : 'text-green-700'}`}>{vencidos.length}</p><p className='text-xs text-gray-500'>con fecha vencida</p></div>
        <div className='card text-center'><p className={`text-2xl font-bold ${proximos.length ? 'text-amber-600' : 'text-green-700'}`}>{proximos.length}</p><p className='text-xs text-gray-500'>van a llegar tarde</p></div>
      </div>

      {lista.length === 0 && <div className='card text-center text-gray-500 py-8'>✅ No hay pedidos retrasados.</div>}
      {vencidos.length > 0 && <h2 className='text-sm font-semibold uppercase tracking-wide text-red-600 mb-2'>Fecha vencida · avisar ya</h2>}
      <div className='space-y-3 mb-6'>
        {vencidos.map(x => <Retrasado key={x.g} x={x} hoy={hoy} recargar={cargar} medios={medios} usados={usados} />)}
      </div>
      {proximos.length > 0 && (
        <>
          <h2 className='text-sm font-semibold uppercase tracking-wide text-amber-600 mb-1'>Van a llegar tarde · avisar con tiempo</h2>
          <p className='text-xs text-gray-500 mb-2'>Todavía no se vence la fecha, pero ya no da tiempo de fabricarlos para ese día. Avisar antes evita que el cliente se moleste.</p>
          <div className='space-y-3'>
            {proximos.map(x => <Retrasado key={x.g} x={x} hoy={hoy} recargar={cargar} medios={medios} usados={usados} />)}
          </div>
        </>
      )}
      </>)}
      </>)}
    </div>
  )
}

function Retrasado({ x, hoy, recargar, medios, usados, modo: modoInicial = 'disculpa' }) {
  const [abierto, setAbierto] = useState(false)
  const [modo, setModo] = useState(modoInicial)
  const manana = sumarHabiles(hoy, 1)
  const actual = String(x.items[0].pedido.fecha_entrega || '').slice(0, 10)
  const baseDe = m => m === 'personal' ? actual : m === 'despacho' ? manana : m === 'confirmar' && x.prometida && !x.vencido && !x.tarde ? x.prometida : x.sugerida
  const fechaBase = baseDe(modoInicial)
  const [fecha, setFecha] = useState(fechaBase)
  const armar = (m, d) => m === 'personal' ? `♛ *MR. CHESTER* ♛\n\nHola, ${primerNombre(x.cliente?.nombre)} 👋\n\n\n\n*Equipo Mr. Chester*` : m === 'despacho' ? mensajeDespacho(x, d, hoy, medios) : m === 'confirmar' ? mensajeConfirmar(x, d) : mensaje(x, d, x.avisos)
  const [texto, setTexto] = useState(() => armar(modoInicial, fechaBase))
  const [editado, setEditado] = useState(false)
  const [hecho, setHecho] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => { if (!editado) setTexto(armar(modo, fecha)) }, [fecha, modo, medios])
  const [disc, setDisc] = useState(() => yaTieneDisculpa(x.items.map(i => i.pedido)) ? 'ya' : '')
  const [discError, setDiscError] = useState(null)
  async function disculpaCorreo() {
    setDisc('enviando'); setDiscError(null)
    const pedidosG = x.items.map(i => i.pedido)
    const r = await enviarDisculpa({ items: pedidosG, cliente: x.cliente, numero: x.g, fecha })
    if (!r.ok) { setDisc(r.ya ? 'ya' : 'error'); setDiscError(r.ya ? null : r.error); return }
    // La fecha del correo queda como la nueva fecha de entrega
    for (const pe of pedidosG) {
      if (fecha && String(pe.fecha_entrega || '').slice(0, 10) !== fecha && !x.listos) {
        await supabase.from('pedidos').update({ fecha_entrega: fecha }).eq('id', pe.id)
        await supabase.from('historial_estados').insert({ pedido_id: pe.id, estado_anterior: pe.estado, estado_nuevo: pe.estado, nota: `Reprogramado: entrega del ${x.prometida || 'sin fecha'} al ${fecha}. Cliente avisado por correo (disculpa).` })
      }
    }
    setDisc('ok')
  }
  const [corr, setCorr] = useState('')
  async function corregirCorreo() {
    setCorr('enviando'); setDiscError(null)
    const r = await corregirFechaDisculpa({ items: x.items.map(i => i.pedido), cliente: x.cliente, numero: x.g, fecha })
    if (!r.ok) { setCorr('error'); setDiscError(r.error); return }
    setCorr('ok')
  }

  const tel = String(x.cliente?.telefono || '').replace(/\D/g, '')
  const telWa = tel.length === 10 ? '57' + tel : tel
  const atraso = x.prometida && x.prometida < hoy ? dias(x.prometida, hoy) : 0
  // Cupo: el pedido se fabrica 1 día hábil antes de la fecha prometida; ese día debe tener cupo
  // El aviso de despacho nunca se bloquea por cupos: el sofá ya está (o queda) listo y solo se avisa el día que sale
  const reprogramando = modo !== 'personal' && modo !== 'despacho' && !!fecha && fecha !== actual && !x.listos
  const fab = fecha ? diaAnteriorHabil(fecha) : null
  const primerDia = primerDiaPlan(hoy)
  const lleno = reprogramando && (fab < primerDia || cupoLibre(usados, fab, x.propio) + 1e-9 < Math.min(x.cupos || 1, capacidad(fab) || 1) || capacidad(fab) === 0)
  const opciones = lleno ? fechasDisponibles(usados, x.cupos || 1, 6, x.propio) : []

  async function reprogramar() {
    setError(null)
    for (const i of x.items) {
      const cambia = modo !== 'personal' && modo !== 'despacho' && String(i.pedido.fecha_entrega || '').slice(0, 10) !== fecha
      if (cambia) {
        const { error: e1 } = await supabase.from('pedidos').update({ fecha_entrega: fecha }).eq('id', i.pedido.id)
        if (e1) { setError('No se pudo cambiar la fecha: ' + e1.message); return }
      }
      await supabase.from('historial_estados').insert({ pedido_id: i.pedido.id, estado_anterior: i.pedido.estado, estado_nuevo: i.pedido.estado,
        nota: modo === 'despacho' ? `Aviso de despacho enviado por WhatsApp: sale el ${fecha}.` : modo === 'personal' ? `Mensaje personalizado enviado por WhatsApp: ${texto.replace(/[*_]/g, '').replace(/\s+/g, ' ').slice(0, 300)}` : cambia ? `Reprogramado: entrega del ${x.prometida || 'sin fecha'} al ${fecha}. Cliente avisado por WhatsApp.` : `Fecha de entrega (${fecha}) confirmada al cliente por WhatsApp.` })
    }
    setHecho(true)
    setTimeout(recargar, 1500)
  }

  return (
    <div className={`card p-0 overflow-hidden ${hecho ? 'opacity-60' : ''}`}>
      <button type='button' className='w-full p-4 text-left flex justify-between gap-3' onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
        <div className='min-w-0'>
          <div className='font-semibold'>{x.g} · {x.cliente?.nombre || 'Sin cliente'}</div>
          <div className='text-sm text-gray-600 truncate'>{x.items.map(i => i.pedido.tipo_sofa).join(' + ')}</div>
          <div className='text-xs text-gray-500'>
            {x.vencido || x.tarde ? <>Prometido {fechaCorta(x.prometida)} → nueva {fechaCorta(x.sugerida)}</> : <>Entrega {fechaCorta(x.prometida)}</>}
            {x.avisos > 0 && <span className='text-amber-700'> · ya avisado {x.avisos} {x.avisos === 1 ? 'vez' : 'veces'}</span>}
          </div>
        </div>
        <div className='text-right flex-none'>
          {hecho ? <span className='text-sm font-semibold text-green-700'>✓ Avisado</span>
            : atraso > 0 ? <span className='text-sm font-semibold text-red-600'>{atraso} día{atraso > 1 ? 's' : ''} tarde</span>
            : x.tarde ? <span className='text-sm font-semibold text-amber-600'>Va a llegar tarde</span>
            : <span className='text-sm font-semibold text-green-700'>A tiempo</span>}
        </div>
      </button>

      {abierto && !hecho && (
        <div className='border-t border-gray-100 p-4 space-y-3'>
          <div className='grid grid-cols-2 sm:grid-cols-4 gap-2'>
            {[['disculpa', '🙏 Disculpa'], ['confirmar', '✅ Confirmar fecha'], ['despacho', '🚚 Despacho'], ['personal', '✏️ Personalizado']].map(([k, l]) => (
              <button key={k} type='button' onClick={() => { setModo(k); setEditado(false); if (k === 'despacho' || k === 'personal' || modo === 'despacho' || modo === 'personal') setFecha(baseDe(k)) }}
                className={`rounded-lg border px-2 py-2 text-sm font-medium ${modo === k ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700'}`}>{l}</button>
            ))}
          </div>
          {modo !== 'personal' && <div>
            <label htmlFor={`f-${x.g}`} className='text-xs text-gray-500 mb-1 block'>{modo === 'despacho' ? 'Día en que sale el despacho' : 'Nueva fecha de entrega'}</label>
            {modo === 'despacho' && (
              <div className='flex gap-2 mb-2'>
                {[[hoy, 'Hoy'], [manana, 'Mañana']].map(([d, l]) => (
                  <button key={l} type='button' onClick={() => setFecha(d)} className={`flex-1 rounded-lg border px-2 py-1.5 text-sm font-medium ${fecha === d ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white'}`}>{l}</button>
                ))}
              </div>
            )}
            <input id={`f-${x.g}`} type='date' value={fecha} onChange={e => setFecha(e.target.value)} />
            {modo === 'despacho' ? <p className='text-xs text-gray-500 mt-1'>Solo avisa al cliente el día que sale; no cambia la fecha de entrega ni revisa cupos.</p> : <p className='text-xs text-gray-500 mt-1'>Primera fecha con cupo: <button type='button' className='underline capitalize' onClick={() => setFecha(x.sugerida)}>{fechaLarga(x.sugerida)}</button>. Se fabrica 1 día hábil antes.</p>}
            {lleno && (
              <div className='mt-2 rounded-lg border-2 border-red-400 bg-red-50 p-3' role='alert'>
                <p className='text-sm font-semibold text-red-800'>⛔ No puedes prometer el {fechaLarga(fecha)}.</p>
                <p className='text-xs text-red-700 mt-0.5'>{fab < primerDia ? 'No da tiempo de fabricarlo antes.' : capacidad(fab) === 0 ? `El ${fechaLarga(fab)} no se trabaja.` : `Se tendría que fabricar el ${fechaLarga(fab)} y ese día ya tiene los cupos llenos.`} Elige una de estas fechas disponibles:</p>
                <div className='grid grid-cols-2 gap-2 mt-2'>
                  {opciones.map(o => (
                    <button key={o.despacho} type='button' onClick={() => setFecha(o.despacho)} className='rounded-lg border border-green-300 bg-white px-2 py-1.5 text-sm font-medium text-green-800 capitalize'>{fechaLarga(o.despacho)}</button>
                  ))}
                </div>
              </div>
            )}
          </div>}
          {(() => {
            const r = resumenDisculpa(x.items.map(i => i.pedido))
            const fechaMal = !fecha || fecha < hoy
            return (
              <div className='rounded-xl border p-3 space-y-2' style={{ borderColor: '#1F3B32', background: '#EEF3EF' }}>
                <p className='text-sm font-semibold text-gray-800'>🤎 Disculpa de fin de año por correo</p>
                {disc === 'ya' || disc === 'ok' ? <>
                  {disc === 'ya' && <p className='text-sm text-green-700'>✓ Este pedido ya tiene la disculpa.</p>}
                  {disc === 'ok' && <p className='text-sm text-green-700'>✓ Disculpa enviada a {x.cliente?.email}. {r.saldo > 0 ? 'El 10% ya quedó descontado' : 'El transporte gratis quedó anotado'} y la fecha quedó actualizada.</p>}
                  {x.cliente?.email && <>
                    <p className='text-xs text-gray-600'>¿Te equivocaste de fecha? Escoge arriba la fecha correcta y envíale una corrección. No se vuelve a aplicar el descuento.</p>
                    <button type='button' className='btn w-full justify-center' disabled={corr === 'enviando' || corr === 'ok' || !fecha || fecha < hoy || lleno} onClick={corregirCorreo}>
                      {corr === 'enviando' ? 'Enviando…' : corr === 'ok' ? `✓ Corrección enviada: entrega el ${fechaLarga(fecha)}` : corr === 'error' ? 'No se pudo enviar · reintentar' : `📧 Enviar corrección de fecha (${fecha ? fechaLarga(fecha) : 'escoge la fecha'})`}
                    </button>
                    {discError && <p className='text-xs text-red-600'>{discError}</p>}
                  </>}
                </>
                  : !x.cliente?.email ? <p className='text-xs text-gray-600'>El cliente no tiene correo registrado. Agrégalo en Pedidos → Editar.</p>
                  : <>
                    <p className='text-xs text-gray-600'>{r.saldo > 0 ? <>Saldo ${Math.round(r.saldo).toLocaleString('es-CO')} → con el 10%: <strong>${Math.round(r.nuevoSaldo).toLocaleString('es-CO')}</strong></> : <>Ya está pago: se le ofrece <strong>transporte gratis</strong>.</>} · Nueva entrega: <strong className='capitalize'>{fecha ? fechaLarga(fecha) : '—'}</strong> (cámbiala arriba)</p>
                    {fechaMal && <p className='text-xs text-red-600'>Pon arriba una fecha de entrega que no haya pasado.</p>}
                    <button type='button' className='btn w-full justify-center' disabled={disc === 'enviando' || disc === 'ok' || fechaMal || lleno} onClick={disculpaCorreo}>
                      {disc === 'enviando' ? 'Enviando…' : disc === 'ok' ? `✓ Disculpa enviada a ${x.cliente.email}` : disc === 'error' ? 'No se pudo enviar · reintentar' : '📧 Enviar disculpa por correo'}
                    </button>
                    {discError && <p className='text-xs text-red-600'>{discError}</p>}
                  </>}
              </div>
            )
          })()}
          <div>
            <label htmlFor={`m-${x.g}`} className='text-xs text-gray-500 mb-1 block'>{modo === 'personal' ? 'Escribe tu mensaje (entre el saludo y la firma)' : 'Mensaje (lo puedes editar)'}</label>
            <textarea id={`m-${x.g}`} rows={12} className='w-full text-sm' value={texto} onChange={e => { setTexto(e.target.value); setEditado(true) }} />
            {editado && <button type='button' className='text-xs underline text-gray-500' onClick={() => { setEditado(false); setTexto(armar(modo, fecha)) }}>Volver al mensaje original</button>}
          </div>
          {error && <p className='text-sm text-red-600'>{error}</p>}
          {telWa ? (
            <a className={`btn w-full text-center block ${lleno ? 'opacity-40 pointer-events-none' : ''}`} aria-disabled={lleno} style={{ background: '#25D366', color: '#fff', borderColor: '#25D366' }}
              href={`https://wa.me/${telWa}?text=${encodeURIComponent(texto)}`} target='_blank' rel='noreferrer' onClick={reprogramar}>
              {modo === 'personal' || modo === 'despacho' || actual === fecha ? '📲 Enviar por WhatsApp' : '📲 Enviar por WhatsApp y reprogramar'}
            </a>
          ) : (
            <div className='space-y-2'>
              <p className='text-sm text-gray-500'>El cliente no tiene teléfono registrado. Copia el mensaje y reprograma.</p>
              <button className='btn w-full' disabled={lleno} onClick={() => { navigator.clipboard?.writeText(texto); reprogramar() }}>Copiar mensaje y reprogramar</button>
            </div>
          )}
          <button type='button' className='w-full text-sm text-gray-600 underline pt-1' onClick={async () => { if (await marcarEntregado(x.items.map(i => i.pedido))) { setHecho(true); setTimeout(recargar, 800) } }}>✓ Ya se entregó (sacarlo de la lista)</button>
          {modo !== 'personal' && modo !== 'despacho' && <p className='text-xs text-gray-500'>Al tocarlo, la fecha de entrega cambia en el ERP{x.items.length > 1 ? ` para los ${x.items.length} productos` : ''}, queda anotado en el historial y el cliente la ve en su seguimiento.</p>}
        </div>
      )}
    </div>
  )
}

/* Estado que ve el cliente en /seguimiento: 5 pasos que se mueven a mano desde aquí.
   La programación de la fábrica sigue igual (solo interna). Si la fábrica va más adelante,
   el cliente ve el estado de la fábrica: el estado nunca se devuelve. */
const EST_CLI = [['confirmado', '📝', 'Confirmado'], ['fabricacion', '🔨', 'En fabricación'], ['terminando', '✨', 'Terminando'], ['listo', '📦', 'Listo para entrega'], ['en_ruta', '🚚', 'En ruta (fuera de Bogotá)'], ['entregado', '✅', 'Entregado']]
function estadoAuto(etapa) { return etapa === 'completado' ? 5 : etapa === 'despacho' ? 3 : (etapa === 'terminado' || etapa === 'control_calidad') ? 2 : etapa === 'cola' ? 0 : 1 }
function EstadosCliente({ todos, recargar }) {
  const [guardando, setGuardando] = useState(null)
  const [confirmar, setConfirmar] = useState(null) // { x, k } — antes de cambiar, preguntar si se avisa por correo
  const [resultado, setResultado] = useState(null)
  async function poner(x, k, avisar) {
    setGuardando(x.g)
    const ids = x.items.map(i => i.pedido.id)
    const { error } = await supabase.from('pedidos').update({ estado_cliente: k }).in('id', ids)
    if (error) { setGuardando(null); setResultado({ ok: false, t: 'No se pudo guardar: ' + error.message }); return }
    let t = '✓ Estado cambiado. No se envió correo.'
    let ok = true
    if (avisar) {
      try {
        const { data: s } = await supabase.auth.getSession()
        const r = await fetch('/api/estado-cliente', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (s?.session?.access_token || '') }, body: JSON.stringify({ ids, estado: k }) }).then(r => r.json())
        ok = !!r.ok
        t = r.ok ? `✓ Estado cambiado y ${r.detalle.charAt(0).toLowerCase() + r.detalle.slice(1)}` : `Estado cambiado, pero el correo no salió: ${r.detalle}`
      } catch (e) { ok = false; t = 'Estado cambiado, pero el correo no salió.' }
    }
    setGuardando(null)
    setResultado({ ok, t })
    recargar()
  }
  return (
    <>
      <p className='text-xs text-gray-500 mb-2'>Esto es lo que el cliente ve en su seguimiento. Tócalo para cambiarlo. La producción interna no cambia. 🚚 <b>En ruta</b> es opcional: úsalo solo para envíos fuera de Bogotá; si no lo marcas, el cliente no lo ve.</p>
      {confirmar && (() => {
        const { x, k } = confirmar
        const [, ic, l] = EST_CLI.find(e => e[0] === k)
        const email = x.cliente?.email
        return (
          <div className='fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4' style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => !guardando && (setConfirmar(null), setResultado(null))}>
            <div className='bg-white rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4' onClick={e => e.stopPropagation()} role='dialog' aria-label='Confirmar cambio de estado'>
              <div className='text-center'>
                <div className='text-4xl'>{ic}</div>
                <h3 className='font-semibold text-lg mt-1'>¿Cambiar a "{l}"?</h3>
                <p className='text-sm text-gray-500'>{x.cliente?.nombre || 'Cliente'} · {x.g}</p>
              </div>
              {resultado ? <>
                <p className={`rounded-xl p-3 text-sm font-medium ${resultado.ok ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>{resultado.t}</p>
                <button className='btn w-full justify-center' onClick={() => { setConfirmar(null); setResultado(null) }}>Cerrar</button>
              </> : <>
                {email ? (
                  <button disabled={!!guardando} onClick={() => poner(x, k, true)} className='w-full rounded-xl py-3 px-4 font-semibold text-left' style={{ background: '#1F3B32', color: '#F2EEE5' }}>
                    <div>📧 Cambiar y avisarle por correo</div>
                    <div className='text-xs font-normal opacity-80'>Le llega a {email}</div>
                  </button>
                ) : <p className='text-xs text-gray-500 text-center'>Este cliente no tiene correo registrado, así que no se le puede avisar por correo.</p>}
                <button disabled={!!guardando} onClick={() => poner(x, k, false)} className='btn w-full justify-center'>Cambiar sin avisar</button>
                <button disabled={!!guardando} onClick={() => setConfirmar(null)} className='w-full text-sm text-gray-500 underline'>Cancelar</button>
                {guardando && <p className='text-xs text-center text-gray-500'>Guardando…</p>}
              </>}
            </div>
          </div>
        )
      })()}
      <div className='space-y-3'>
        {todos.map(x => {
          const manual = Math.max(...x.items.map(i => EST_CLI.findIndex(e => e[0] === i.pedido.estado_cliente)))
          const auto = Math.min(...x.items.map(i => estadoAuto(i.etapa_actual)))
          const actual = Math.max(manual, auto)
          return (
            <div key={'e' + x.g} className='card'>
              <div className='flex justify-between gap-2 mb-2'>
                <div><div className='font-semibold'>{x.cliente?.nombre || 'Cliente'}</div><div className='text-xs text-gray-500'>{x.g} · {x.items.map(i => i.pedido.tipo_sofa).join(', ')}</div></div>
                <div className='text-xs text-gray-500 text-right whitespace-nowrap'>Entrega<br /><b>{fechaCorta(x.prometida)}</b></div>
              </div>
              <div className='grid grid-cols-3 gap-1'>
                {EST_CLI.map(([k, ic, l], i) => (
                  <button key={k} disabled={guardando === x.g || i < auto} onClick={() => { setResultado(null); setConfirmar({ x, k }) }}
                    className={`rounded-xl py-2 px-1 text-[11px] leading-tight font-semibold border ${k === 'en_ruta' && i !== actual ? 'border-dashed ' : ''}${i === actual ? 'bg-gray-900 text-white border-gray-900' : i < actual ? 'bg-green-50 text-green-800 border-green-200' : 'bg-white text-gray-600 border-gray-200'} disabled:opacity-60`}>
                    <div className='text-lg'>{i < actual ? '✓' : ic}</div>{l}
                  </button>
                ))}
              </div>
              {auto > manual && <p className='text-[11px] text-gray-500 mt-1.5'>La fábrica ya va en este paso, así que el cliente lo ve automático.</p>}
            </div>
          )
        })}
        {!todos.length && <div className='card text-center text-gray-500 py-6'>No hay pedidos activos.</div>}
      </div>
    </>
  )
}

/* Posventa: pedir reseña en Google a clientes con pedidos entregados (opcional, uno por uno). */
function mensajeResena(nombre, modelos) {
  return `Hola ${primerNombre(nombre)}, esperamos que estés disfrutando tu ${modelos} 🛋️\n\nPara nosotros es muy importante saber cómo te fue con *Mr. Chester*. ¿Nos regalas un minuto para dejarnos tu opinión en Google? Nos ayuda muchísimo:\n${URL_RESENA}\n\n¡Gracias por confiar en nosotros!`
}

function Resenas() {
  const [lista, setLista] = useState(null)
  const [ver, setVer] = useState('pendientes')
  const [error, setError] = useState(null)
  async function cargar() {
    const { data: peds, error: e } = await supabase.from('pedidos').select('id, numero, grupo, tipo_sofa, estado, cliente:clientes(nombre, telefono)').eq('estado', 'entregado')
    if (e) { setError(e.message); return }
    const ids = (peds || []).map(p => p.id)
    const { data: hist } = ids.length ? await supabase.from('historial_estados').select('pedido_id, estado_nuevo, nota, created_at').in('pedido_id', ids) : { data: [] }
    const grupos = {}
    ;(peds || []).forEach(p => { const g = p.grupo || p.numero; (grupos[g] = grupos[g] || []).push(p) })
    const out = Object.entries(grupos).map(([g, items]) => {
      const h = (hist || []).filter(x => items.some(i => i.id === x.pedido_id))
      const entregado = h.filter(x => x.estado_nuevo === 'entregado').map(x => x.created_at).sort().slice(-1)[0] || ''
      const pedida = h.filter(x => String(x.nota || '').startsWith('Reseña pedida')).map(x => x.created_at).sort().slice(-1)[0] || ''
      return { g, items, cliente: items[0].cliente, entregado, pedida }
    }).sort((a, b) => b.entregado.localeCompare(a.entregado))
    setLista(out)
  }
  useEffect(() => { cargar() }, [])
  if (error) return <p className='rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>No se pudo cargar: {error}</p>
  if (!lista) return <p className='text-gray-500'>Cargando entregados…</p>
  const pend = lista.filter(x => !x.pedida), hechas = lista.filter(x => x.pedida)
  const vis = ver === 'pendientes' ? pend : hechas
  return (
    <>
      <p className='text-xs text-gray-500 mb-2'>Clientes con pedido entregado. Es opcional: pídele la reseña solo a quien quedó contento. Al tocar el botón se abre WhatsApp con el mensaje y queda anotado.</p>
      <div className='flex gap-2 mb-3'>
        {[['pendientes', `Sin pedir (${pend.length})`], ['hechas', `Ya pedidas (${hechas.length})`]].map(([k, l]) => (
          <button key={k} onClick={() => setVer(k)} className={`px-3 py-1.5 text-xs font-medium rounded-full ${ver === k ? 'bg-amber-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>{l}</button>
        ))}
      </div>
      <div className='space-y-3'>{vis.map(x => <FilaResena key={x.g} x={x} recargar={cargar} />)}</div>
      {!vis.length && <div className='card text-center text-gray-500 py-6'>{ver === 'pendientes' ? 'No hay clientes pendientes.' : 'Todavía no se ha pedido ninguna reseña.'}</div>}
    </>
  )
}

function FilaResena({ x, recargar }) {
  const modelos = x.items.map(i => i.tipo_sofa).filter(Boolean).join(' y ') || 'sofá'
  const [texto, setTexto] = useState(() => mensajeResena(x.cliente?.nombre, modelos))
  const [abierto, setAbierto] = useState(false)
  const tel = String(x.cliente?.telefono || '').replace(/\D/g, '')
  const telWa = tel.length === 10 ? '57' + tel : tel
  async function anotar() {
    for (const i of x.items) await supabase.from('historial_estados').insert({ pedido_id: i.id, estado_anterior: i.estado, estado_nuevo: i.estado, nota: 'Reseña pedida por WhatsApp (Google)' })
    setTimeout(recargar, 800)
  }
  return (
    <div className='card'>
      <div className='flex items-start justify-between gap-2'>
        <div>
          <p className='font-medium'>{x.cliente?.nombre || 'Cliente'} <span className='text-xs text-gray-400'>{x.g}</span></p>
          <p className='text-xs text-gray-500'>{modelos}{x.entregado ? ` · entregado ${fechaCorta(x.entregado)}` : ''}</p>
          {x.pedida && <p className='text-xs text-amber-700 mt-0.5'>⭐ Reseña pedida el {fechaCorta(x.pedida)}</p>}
        </div>
        <button type='button' onClick={() => setAbierto(!abierto)} className='text-xs underline text-gray-500 shrink-0'>{abierto ? 'Cerrar' : 'Ver mensaje'}</button>
      </div>
      {abierto && <textarea aria-label='Mensaje de reseña' className='w-full mt-2 text-sm' rows={7} value={texto} onChange={e => setTexto(e.target.value)} />}
      {telWa ? (
        <a className='mt-2 block text-center rounded-lg bg-amber-500 text-white py-2 text-sm font-medium' href={`https://wa.me/${telWa}?text=${encodeURIComponent(texto)}`} target='_blank' rel='noreferrer' onClick={anotar}>
          ⭐ {x.pedida ? 'Pedir reseña otra vez' : 'Pedir reseña por WhatsApp'}
        </a>
      ) : <p className='mt-2 text-xs text-red-600'>Este cliente no tiene teléfono en el ERP.</p>}
    </div>
  )
}
