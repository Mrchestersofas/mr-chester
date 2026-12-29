// Solicitudes que los clientes escriben desde el seguimiento público, y el comunicado de la nueva atención.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const TEMAS = { entrega: '📅 Entrega', pagos: '💵 Pagos', direccion: '🏠 Dirección o datos', garantia: '🛠️ Garantía', otro: '💬 Otro' }
const TIPO_COMUNICADO = 'nueva_atencion_2026'

// Respuestas rápidas: el texto se pone en la caja y se puede editar antes de enviar.
// El saludo ("Hola, Nombre:") y la firma de El equipo de Mr. Chester ya los pone el correo.
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
function fechaLarga(iso) { const [y, m, d] = iso.split('-').map(Number); const f = new Date(y, m - 1, d); return `${DIAS[f.getDay()]} ${d} de ${MESES[m - 1]} de ${y}` }
// Buenos días / buenas tardes / buenas noches según la hora de Bogotá
function saludo() { const h = new Date(Date.now() - 5 * 36e5).getUTCHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches' }
const RAPIDAS = [
  { k: 'entrega', t: '📅 Fecha de despacho', fecha: true,
    texto: (num, f) => `¡${saludo()}!\n\nTenemos buenas noticias: tu pedido${num ? ' ' + num : ''} ya tiene fecha de despacho. Saldrá de nuestra fábrica el ${fechaLarga(f)}.\n\nAntes del despacho te escribiremos para coordinar todos los detalles. Mientras tanto, puedes ver cómo va tu pedido en cualquier momento en seguimiento.mrchester.com.co.\n\n¡Muchas gracias por confiar en nosotros y que tengas un feliz día!` },
  { k: 'retraso', tema: 'entrega', t: '🙏 Disculpas por retraso', fecha: true, etiqueta: 'Nueva fecha de entrega',
    texto: (num, f) => `${saludo()}.\n\nQueremos pedirte una sincera disculpa: tu pedido${num ? ' ' + num : ''} no va a estar listo en la fecha que te habíamos dado. Sabemos lo importante que es para ti y lamentamos mucho este retraso.\n\nTu nueva fecha de entrega es el ${fechaLarga(f)}.\n\nEstamos cuidando cada detalle para que tu sofá llegue tal como lo esperas, y antes de la entrega te escribiremos para coordinar todo. Puedes ver cómo va tu pedido en cualquier momento en seguimiento.mrchester.com.co.\n\nDe verdad, gracias por tu paciencia y tu comprensión.` },
]

async function token() { const { data } = await supabase.auth.getSession(); return data?.session?.access_token || '' }
function haceCuanto(iso) {
  const h = (Date.now() - new Date(iso).getTime()) / 36e5
  if (h < 1) return 'hace un momento'
  if (h < 24) return `hace ${Math.floor(h)} h`
  return `hace ${Math.floor(h / 24)} d`
}

export default function AtencionSolicitudes({ todos }) {
  const [lista, setLista] = useState(null)
  const [ver, setVer] = useState('nueva')
  const [error, setError] = useState(null)
  async function cargar() {
    const { data, error: e } = await supabase.from('solicitudes_cliente').select('*, cliente:clientes(nombre, telefono, email)').order('created_at', { ascending: false }).limit(200)
    if (e) { setError(e.message); return }
    setLista(data || [])
  }
  useEffect(() => { cargar() }, [])

  const vis = (lista || []).filter(s => ver === 'todas' || s.estado === ver)
  const nuevas = (lista || []).filter(s => s.estado === 'nueva').length
  return (
    <div className='space-y-4'>
      <Navidad />
      <Comunicado todos={todos} />
      <EstadoCorreos />
      <div className='card space-y-3'>
        <div className='flex items-center justify-between gap-2'>
          <h2 className='font-semibold'>📨 Solicitudes de clientes</h2>
          <span className={`text-sm font-bold ${nuevas ? 'text-red-600' : 'text-green-700'}`}>{nuevas} sin responder</span>
        </div>
        <p className='text-xs text-gray-500'>Llegan desde seguimiento.mrchester.com.co. Promesa: respuesta por correo en máximo 1 día hábil.</p>
        <div className='flex gap-2'>
          {[['nueva', 'Sin responder'], ['respondida', 'Respondidas'], ['todas', 'Todas']].map(([k, l]) => (
            <button key={k} type='button' onClick={() => setVer(k)} className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-medium ${ver === k ? 'bg-gray-900 text-white' : 'border border-gray-200 bg-white text-gray-600'}`}>{l}</button>
          ))}
        </div>
        {error && <p className='text-sm text-red-600'>No se pudo cargar: {error}</p>}
        {!lista && !error && <p className='text-sm text-gray-500'>Cargando…</p>}
        {lista && !vis.length && <p className='text-center text-sm text-gray-500 py-4'>✅ No hay solicitudes aquí.</p>}
        <div className='space-y-3'>{vis.map(s => <Solicitud key={s.id} s={s} recargar={cargar} />)}</div>
      </div>
    </div>
  )
}

function Solicitud({ s, recargar }) {
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState('')
  const [msg, setMsg] = useState('')
  const [rapida, setRapida] = useState(null)
  const [fecha, setFecha] = useState('')
  async function abrirRapida(r) {
    if (rapida?.k === r.k) { setRapida(null); return }
    setRapida(r)
    if (r.fecha && !fecha && s.pedido_numero) {
      const { data } = await supabase.from('pedidos').select('fecha_entrega').eq('numero', s.pedido_numero).maybeSingle()
      if (data?.fecha_entrega) setFecha(String(data.fecha_entrega).slice(0, 10))
    }
  }
  function usarRapida() {
    if (rapida.fecha && !fecha) return
    setTexto(rapida.texto(s.pedido_numero, fecha)); setRapida(null)
    setTimeout(() => document.getElementById('r-' + s.id)?.focus(), 50)
  }
  const vencida = s.estado === 'nueva' && (Date.now() - new Date(s.created_at).getTime()) > 24 * 36e5
  async function responder() {
    setEstado('enviando'); setMsg('')
    const r = await fetch('/api/responder-solicitud', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await token() }, body: JSON.stringify({ id: s.id, respuesta: texto }) }).then(r => r.json()).catch(e => ({ ok: false, detalle: e.message }))
    setEstado(r.ok ? 'ok' : 'error'); setMsg(r.detalle || '')
    if (r.ok) setTimeout(recargar, 1200)
  }
  return (
    <div className={`rounded-xl border p-3 space-y-2 ${vencida ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-white'}`}>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='text-sm font-semibold'>#{s.radicado} · {s.ejemplo ? 'Cliente de ejemplo' : (s.cliente?.nombre || 'Cliente')}{s.pedido_numero ? ` · ${s.pedido_numero}` : ''}</p>
        <span className='text-xs text-gray-500'>{TEMAS[s.tema] || s.tema} · {haceCuanto(s.created_at)}{vencida ? ' · ⚠️ más de 1 día' : ''}</span>
      </div>
      {s.ejemplo && <span className='inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800'>EJEMPLO · se puede borrar</span>}
      <p className='whitespace-pre-line rounded-lg bg-gray-50 p-2 text-sm'>{s.mensaje}</p>
      {s.estado !== 'nueva' ? (
        <div className='rounded-lg bg-green-50 p-2 text-sm'><span className='text-xs font-semibold text-green-700'>✓ Respondida {s.respondida_at ? haceCuanto(s.respondida_at) : ''}</span><p className='whitespace-pre-line'>{s.respuesta}</p></div>
      ) : (
        <>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-xs font-semibold text-gray-500'>⚡ Respuestas rápidas:</span>
            {RAPIDAS.map(r => (
              <button key={r.k} type='button' onClick={() => abrirRapida(r)} className={`rounded-full px-3 py-1 text-sm font-medium ${rapida?.k === r.k ? 'bg-gray-900 text-white' : s.tema === (r.tema || r.k) ? 'border-2 border-amber-400 bg-amber-50 text-gray-800' : 'border border-gray-200 bg-white text-gray-700'}`}>{r.t}</button>
            ))}
          </div>
          {rapida && (
            <div className='rounded-lg border border-amber-300 bg-amber-50 p-2 space-y-2'>
              {rapida.fecha && (
                <label className='flex flex-wrap items-center gap-2 text-sm'>
                  <span className='font-medium'>{rapida.etiqueta || 'Fecha de despacho'}:</span>
                  <input type='date' value={fecha} onChange={e => setFecha(e.target.value)} className='w-auto' aria-label={rapida.etiqueta || 'Fecha de despacho'} />
                  {fecha && <span className='text-xs text-gray-600'>{fechaLarga(fecha)}</span>}
                </label>
              )}
              <button type='button' className='btn btn-primary w-full justify-center' disabled={rapida.fecha && !fecha} onClick={usarRapida}>Poner esta respuesta</button>
              <p className='text-xs text-gray-500'>{s.pedido_numero ? 'Si el pedido tiene fecha en el ERP, ya viene puesta. ' : ''}Después puedes cambiar el texto antes de enviar.</p>
            </div>
          )}
          <label htmlFor={'r-' + s.id} className='text-xs text-gray-500'>Respuesta (le llega al cliente por correo, firmada por El equipo de Mr. Chester)</label>
          <textarea id={'r-' + s.id} rows={4} className='w-full' value={texto} onChange={e => setTexto(e.target.value)} placeholder='Hola, claro que sí…' />
          <button type='button' className='btn w-full justify-center' disabled={estado === 'enviando' || estado === 'ok' || texto.trim().length < 2} onClick={responder}>
            {estado === 'enviando' ? 'Enviando…' : estado === 'ok' ? '✓ Respondida' : '📧 Responder por correo'}
          </button>
          {msg && <p className={`text-xs ${estado === 'error' ? 'text-red-600' : 'text-gray-500'}`}>{msg}</p>}
        </>
      )}
      {s.ejemplo && <BorrarEjemplo id={s.id} recargar={recargar} />}
    </div>
  )
}

function BorrarEjemplo({ id, recargar }) {
  return <button type='button' className='text-xs text-gray-500 underline' onClick={async () => { await supabase.from('solicitudes_cliente').delete().eq('id', id).eq('ejemplo', true); recargar() }}>Borrar este ejemplo</button>
}

// Saludo de Navidad 2026: a los clientes con pedidos entregados
const TIPO_NAVIDAD = 'navidad_2026'
function Navidad() {
  const [datos, setDatos] = useState(null)
  const [estado, setEstado] = useState('')
  const [avance, setAvance] = useState({ hechos: 0, total: 0, errores: [] })
  async function cargar() {
    const [{ data: ya }, { data: entregados }] = await Promise.all([
      supabase.from('comunicados_cliente').select('cliente_id').eq('tipo', TIPO_NAVIDAD),
      supabase.from('pedidos').select('cliente_id, cliente:clientes(email)').eq('estado', 'entregado'),
    ])
    const yaSet = new Set((ya || []).map(x => x.cliente_id))
    const ids = [...new Set((entregados || []).filter(p => String(p.cliente?.email || '').trim()).map(p => p.cliente_id))]
    setDatos({ yaSet, ids })
  }
  useEffect(() => { cargar() }, [])
  async function enviar() {
    const pendientes = datos.ids.filter(id => !datos.yaSet.has(id))
    if (!pendientes.length) return
    setEstado('enviando'); setAvance({ hechos: 0, total: pendientes.length, errores: [] })
    const errores = []
    for (let i = 0; i < pendientes.length; i += 10) {
      const lote = pendientes.slice(i, i + 10)
      const r = await fetch('/api/navidad', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await token() }, body: JSON.stringify({ cliente_ids: lote }) }).then(r => r.json()).catch(e => ({ ok: false, detalle: e.message }))
      if (!r.ok) errores.push(r.detalle || 'Error'); else (r.resultados || []).filter(x => !x.ok).forEach(x => errores.push(x.detalle))
      setAvance({ hechos: Math.min(i + lote.length, pendientes.length), total: pendientes.length, errores: [...errores] })
    }
    setEstado(errores.length ? 'con_errores' : 'ok')
    cargar()
  }
  if (!datos) return <div className='card text-sm text-gray-500'>Cargando saludo de Navidad…</div>
  const faltan = datos.ids.filter(id => !datos.yaSet.has(id)).length
  return (
    <div className='rounded-xl border p-3 space-y-2' style={{ borderColor: '#123B2C', background: '#EEF5F0' }}>
      <p className='font-semibold'>🎄 Saludo de Navidad · clientes con sofá entregado</p>
      <p className='text-xs text-gray-600'>Les da las gracias por elegirnos, les pide perdón de corazón si en algún momento no los atendimos como merecían y les desea feliz Navidad y próspero 2027. Firmado por El equipo de Mr. Chester. Nunca se le envía dos veces al mismo cliente.</p>
      <a href='/api/navidad-vista' target='_blank' rel='noreferrer' className='text-sm underline' style={{ color: '#123B2C' }}>👀 Ver cómo se ve el correo</a>
      <button type='button' className='btn w-full justify-center' disabled={estado === 'enviando' || !faltan} onClick={enviar}>
        🎄 Enviar a los clientes entregados ({faltan} pendientes)
      </button>
      {estado === 'enviando' && <p className='text-sm'>Enviando… {avance.hechos} de {avance.total}</p>}
      {estado === 'ok' && <p className='text-sm text-green-700'>✓ Enviados {avance.total} correos. ¡Feliz Navidad!</p>}
      {estado === 'con_errores' && <p className='text-sm text-red-600'>Se enviaron con {avance.errores.length} errores: {avance.errores.slice(0, 3).join(' · ')}</p>}
      <p className='text-xs text-gray-500'>Ya lo recibieron: {datos.yaSet.size} clientes.</p>
    </div>
  )
}

// Comunicado: la nueva forma de atención al cliente
function Comunicado({ todos }) {
  const [datos, setDatos] = useState(null)
  const [estado, setEstado] = useState('')
  const [avance, setAvance] = useState({ hechos: 0, total: 0, errores: [] })

  async function cargar() {
    const [{ data: ya }, { data: hist }] = await Promise.all([
      supabase.from('comunicados_cliente').select('cliente_id').eq('tipo', TIPO_COMUNICADO),
      supabase.from('historial_estados').select('pedido_id, nota').like('nota', 'Disculpa enviada por correo%'),
    ])
    const yaSet = new Set((ya || []).map(x => x.cliente_id))
    // Pedidos con disculpa → clientes
    const pedidosDisc = new Set((hist || []).map(h => h.pedido_id))
    const ids = [...pedidosDisc]
    let disc = []
    if (ids.length) { const { data } = await supabase.from('pedidos').select('cliente_id').in('id', ids); disc = [...new Set((data || []).map(p => p.cliente_id).filter(Boolean))] }
    const { data: activos } = await supabase.from('pedidos').select('cliente_id, cliente:clientes(email)').not('estado', 'in', '(entregado,cancelado)')
    const conCorreo = [...new Set((activos || []).filter(p => String(p.cliente?.email || '').trim()).map(p => p.cliente_id))]
    setDatos({ yaSet, disc, activos: conCorreo })
  }
  useEffect(() => { cargar() }, [])

  async function enviar(ids) {
    const pendientes = ids.filter(id => !datos.yaSet.has(id))
    if (!pendientes.length) return
    setEstado('enviando'); setAvance({ hechos: 0, total: pendientes.length, errores: [] })
    const errores = []
    for (let i = 0; i < pendientes.length; i += 10) {
      const lote = pendientes.slice(i, i + 10)
      const r = await fetch('/api/comunicado-atencion', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await token() }, body: JSON.stringify({ cliente_ids: lote, disculpa_ids: datos.disc }) }).then(r => r.json()).catch(e => ({ ok: false, detalle: e.message }))
      if (!r.ok) errores.push(r.detalle || 'Error'); else (r.resultados || []).filter(x => !x.ok).forEach(x => errores.push(x.detalle))
      setAvance({ hechos: Math.min(i + lote.length, pendientes.length), total: pendientes.length, errores: [...errores] })
    }
    setEstado(errores.length ? 'con_errores' : 'ok')
    cargar()
  }

  if (!datos) return <div className='card text-sm text-gray-500'>Cargando comunicado…</div>
  const faltanDisc = datos.disc.filter(id => !datos.yaSet.has(id)).length
  const faltanTodos = [...new Set([...datos.disc, ...datos.activos])].filter(id => !datos.yaSet.has(id)).length
  return (
    <div className='rounded-xl border p-3 space-y-2' style={{ borderColor: '#C9A84C', background: '#FBF7EC' }}>
      <p className='font-semibold'>📢 Comunicado: nuestra nueva atención al cliente</p>
      <p className='text-xs text-gray-600'>Reconoce que la comunicación ha fallado y presenta los 4 canales: seguimiento en línea, avisos por correo, preguntas con radicado (respuesta en 1 día hábil) y WhatsApp 323 245 2121 solo para coordinar entregas. A quien recibió la disculpa, le corrige el número de WhatsApp. Nunca se le envía dos veces al mismo cliente.</p>
      <div className='grid gap-2 sm:grid-cols-2'>
        <button type='button' className='btn justify-center' disabled={estado === 'enviando' || !faltanDisc} onClick={() => enviar(datos.disc)}>
          1️⃣ Los de la disculpa ({faltanDisc} pendientes)
        </button>
        <button type='button' className='btn justify-center' disabled={estado === 'enviando' || !faltanTodos} onClick={() => enviar([...new Set([...datos.disc, ...datos.activos])])}>
          2️⃣ Todos los activos ({faltanTodos} pendientes)
        </button>
      </div>
      {estado === 'enviando' && <p className='text-sm'>Enviando… {avance.hechos} de {avance.total}</p>}
      {estado === 'ok' && <p className='text-sm text-green-700'>✓ Enviados {avance.total} correos.</p>}
      {estado === 'con_errores' && <p className='text-sm text-red-600'>Se enviaron con {avance.errores.length} errores: {avance.errores.slice(0, 3).join(' · ')}</p>}
      <p className='text-xs text-gray-500'>Ya lo recibieron: {datos.yaSet.size} clientes.</p>
    </div>
  )
}

// Estado de los correos enviados a clientes (consulta a Resend)
const ESTADOS = {
  clicked: ['👆', 'Hizo clic', 'text-green-700'],
  opened: ['👀', 'Lo abrió', 'text-green-700'],
  delivered: ['📬', 'Entregado', 'text-gray-700'],
  sent: ['📤', 'Enviado', 'text-gray-500'],
  delivery_delayed: ['⏳', 'Demorado', 'text-amber-600'],
  bounced: ['⚠️', 'Rebotó', 'text-red-600'],
  complained: ['🚫', 'Lo marcó como spam', 'text-red-600'],
}
const TIPOS_CORREO = [['navidad', 'Navidad'], ['disculpa', 'Disculpas'], ['comunicado', 'Comunicado'], ['correccion', 'Corrección de fecha'], ['solicitud', 'Solicitudes'], ['todos', 'Todos']]
function EstadoCorreos() {
  const [abierto, setAbierto] = useState(false)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [tipo, setTipo] = useState('disculpa')
  async function cargar() {
    setCargando(true)
    const r = await fetch('/api/correos-estado', { headers: { Authorization: 'Bearer ' + await token() } }).then(r => r.json()).catch(e => ({ ok: false, detalle: e.message }))
    setDatos(r); setCargando(false)
  }
  if (!abierto) return <button type='button' className='btn w-full justify-center' onClick={() => { setAbierto(true); cargar() }}>📬 ¿Quién abrió los correos?</button>
  const lista = (datos?.correos || []).filter(c => tipo === 'todos' || c.tipo === tipo)
  const cuenta = k => lista.filter(c => c.estado === k).length
  const abrieron = cuenta('opened') + cuenta('clicked')
  return (
    <div className='card space-y-3'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='font-semibold'>📬 Estado de los correos</h2>
        <button type='button' className='btn' onClick={cargar} disabled={cargando}>{cargando ? 'Cargando…' : '🔄 Actualizar'}</button>
      </div>
      <div className='flex flex-wrap gap-2'>
        {TIPOS_CORREO.map(([k, l]) => <button key={k} type='button' onClick={() => setTipo(k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tipo === k ? 'bg-gray-900 text-white' : 'border border-gray-200 bg-white text-gray-600'}`}>{l}</button>)}
      </div>
      {datos && !datos.ok && <p className='rounded-lg bg-red-50 p-3 text-sm text-red-700'>{datos.detalle}</p>}
      {datos?.ok && <>
        <div className='grid grid-cols-3 gap-2 text-center'>
          <div className='rounded-lg bg-gray-50 p-2'><p className='text-xl font-bold'>{lista.length}</p><p className='text-xs text-gray-500'>enviados</p></div>
          <div className='rounded-lg bg-green-50 p-2'><p className='text-xl font-bold text-green-700'>{abrieron}</p><p className='text-xs text-gray-500'>abiertos o clic</p></div>
          <div className='rounded-lg bg-red-50 p-2'><p className='text-xl font-bold text-red-600'>{cuenta('bounced') + cuenta('complained')}</p><p className='text-xs text-gray-500'>rebotaron</p></div>
        </div>
        <p className='text-xs text-gray-500'>"Abierto" solo aparece si está activado Open tracking en Resend, y no es 100% exacto: iPhone a veces lo marca solo. El clic sí es seguro.</p>
        <div className='divide-y rounded-lg border'>
          {lista.map(c => { const [ico, txt, cls] = ESTADOS[c.estado] || ['•', c.estado, 'text-gray-500']; return (
            <div key={c.id} className='flex items-center justify-between gap-2 p-2 text-sm'>
              <div className='min-w-0'><p className='truncate font-medium'>{c.cliente || c.para}</p><p className='truncate text-xs text-gray-500'>{c.para} · {new Date(c.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</p></div>
              <span className={`flex-none text-xs font-semibold ${cls}`}>{ico} {txt}</span>
            </div>) })}
          {!lista.length && <p className='p-3 text-center text-sm text-gray-500'>No hay correos de este tipo en los últimos envíos.</p>}
        </div>
      </>}
    </div>
  )
}
