import { useState } from 'react'
import Head from 'next/head'
import { supabase } from '@/lib/supabase'

/* Seguimiento público: el cliente escribe su cédula y ve la etapa, la fecha de entrega
   y las novedades de su sofá. La consulta la hace la función seguimiento_por_cedula,
   que devuelve solo datos no sensibles (sin dirección, teléfono ni valores). */

// Nueva imagen 2027: verde inglés, crema y lima
const VERDE = '#1F3B32', CREMA = '#F2EEE5', LIMA = '#C9EE3A', NEGRO = '#161616', SUAVE = '#5B6B63', LINEA = '#E2DCCF'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// Lo que ve el cliente: 5 estados sencillos. Atención al cliente los mueve a mano;
// si la fábrica va más adelante, se muestra el de la fábrica (nunca se devuelve).
const PASOS = [
  { key: 'confirmado', label: 'Confirmado', titulo: 'Tu pedido está confirmado.', desc: 'Separamos tu cupo de fabricación. Ahora viene lo bueno.' },
  { key: 'fabricacion', label: 'Fabricación', titulo: 'Tu sofá ya está en obra.', desc: 'Nuestros artesanos lo están haciendo a mano, tache por tache.' },
  { key: 'terminando', label: 'Terminando', titulo: 'Últimos detalles.', desc: 'Revisamos cada costura y cada tache. Somos un poco obsesivos, sí.' },
  { key: 'listo', label: 'Listo', titulo: '¡Está listo!', desc: 'Pasó nuestro control de calidad. Coordinamos contigo la entrega.' },
  // Opcional (envíos fuera de Bogotá): solo se muestra si Atención al cliente lo marca
  { key: 'en_ruta', label: 'En camino', titulo: 'Va en camino.', desc: 'Tu sofá ya salió rumbo a tu ciudad. El envío toma unos 5 a 6 días.' },
  { key: 'entregado', label: 'En tu sala', titulo: 'Bienvenido al club.', desc: 'Tu sofá ya está en casa. Disfrútalo (y no te sientas culpable por las siestas).' },
]

function fechaLarga(iso) {
  if (!iso) return ''
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return `${d} de ${MES[m - 1]} de ${y}`
}
function fechaCorta(iso) {
  const d = new Date(iso)
  return `${d.getDate()} de ${MES[d.getMonth()]}`
}

function Seguimiento() {
  const [cedula, setCedula] = useState('')
  const [cargando, setCargando] = useState(false)
  const [pedidos, setPedidos] = useState(null)
  const [error, setError] = useState(null)

  async function buscar(e) {
    e.preventDefault()
    const limpia = cedula.replace(/\D/g, '')
    if (limpia.length < 5) { setError('Escribe tu número de cédula completo, solo números.'); return }
    setCargando(true); setError(null)
    const { data, error: err } = await supabase.rpc('seguimiento_por_cedula', { p_cedula: limpia })
    setCargando(false)
    if (err) { setError('No pudimos consultar en este momento. Intenta de nuevo en unos minutos.'); return }
    setPedidos(data || [])
  }

  const marca = (size, sub = true) => (
    <div style={{ lineHeight: 1 }}>
      <div style={{ fontWeight: 900, fontSize: size, letterSpacing: '-0.035em', color: CREMA }}>MR. CHESTER<span style={{ color: LIMA }}>.</span></div>
      {sub && <div style={{ fontWeight: 700, fontSize: Math.max(8, size * 0.33), letterSpacing: '0.42em', color: CREMA, marginTop: size * 0.3 }}>THE SOFA COMPANY</div>}
    </div>
  )
  const hayPedidos = pedidos && pedidos.length > 0
  return (
    <div style={{ minHeight: '100vh', background: hayPedidos ? CREMA : VERDE, color: NEGRO, fontFamily: "'Schibsted Grotesk', system-ui, sans-serif" }}>
      <Head>
        <title>¿Cómo va mi sofá? · Mr. Chester</title>
        <meta name='description' content='Consulta en qué etapa va tu sofá Mr. Chester' />
        <meta name='theme-color' content={VERDE} />
      </Head>

      {!hayPedidos ? (
        <main className='max-w-md mx-auto px-6 flex flex-col' style={{ minHeight: '100vh', paddingTop: 'calc(env(safe-area-inset-top, 0px) + 48px)', paddingBottom: 32 }}>
          {marca(26)}
          <svg width='240' height='96' viewBox='0 0 300 120' aria-hidden='true' style={{ marginTop: 56 }}>
            <g fill='none' stroke='#3C5A4F' strokeWidth='7' strokeLinejoin='round'><path d='M30 92 V48 a18 18 0 0 1 36 0 V66 H234 V48 a18 18 0 0 1 36 0 V92 Z' /><path d='M40 92 V108 M260 92 V108' /></g>
          </svg>
          <h1 style={{ margin: '24px 0 0', fontWeight: 900, fontSize: 44, lineHeight: 0.95, letterSpacing: '-0.035em', color: CREMA }}>¿Cómo va<br />mi sofá<span style={{ color: LIMA }}>?</span></h1>
          <p style={{ margin: '14px 0 0', fontSize: 16, lineHeight: 1.45, color: CREMA, opacity: 0.85 }}>Escribe tu cédula y te mostramos todo. Sin llamar, sin esperar, sin WhatsApp.</p>

          <form onSubmit={buscar} className='space-y-3' style={{ marginTop: 'auto', paddingTop: 32 }}>
            <label htmlFor='seg-ced' className='sr-only'>Número de cédula</label>
            <input id='seg-ced' inputMode='numeric' autoComplete='off' value={cedula} onChange={e => setCedula(e.target.value)}
              placeholder='Número de cédula' style={{ fontSize: 18, padding: '16px 18px', borderRadius: 14, border: 'none' }} />
            {error && <p className='rounded-xl p-3 text-sm' style={{ background: '#FDECEC', color: '#8A1C1C' }}>{error}</p>}
            {pedidos && pedidos.length === 0 && (
              <div className='rounded-xl p-4 text-sm' style={{ background: 'rgba(255,255,255,0.08)', color: CREMA }}>
                <b>No encontramos pedidos con esa cédula.</b> Revisa el número. Si el pedido está a nombre de otra persona, usa su cédula. Para coordinar tu entrega, escríbenos al WhatsApp 323 245 2121.
              </div>
            )}
            <button className='w-full py-4 text-lg font-black' style={{ background: LIMA, color: NEGRO, borderRadius: 999 }} disabled={cargando}>
              {cargando ? 'Buscando…' : 'Ver mi sofá →'}
            </button>
            <p className='text-center' style={{ margin: '14px 0 0', fontWeight: 800, fontSize: 10, letterSpacing: '0.26em', color: CREMA, opacity: 0.7 }}>BRITISH BY DESIGN. REBEL BY NATURE.</p>
          </form>
        </main>
      ) : (
        <>
          <header style={{ background: VERDE, paddingTop: 'env(safe-area-inset-top, 0px)' }}>
            <div className='max-w-xl mx-auto px-5 pt-5 pb-2 flex items-center justify-between'>
              {marca(20, false)}
              <button type='button' onClick={() => { setPedidos(null); setCedula('') }} style={{ color: CREMA, opacity: 0.8, fontSize: 13, fontWeight: 700 }}>Salir</button>
            </div>
          </header>
          <main className='max-w-xl mx-auto pb-16'>
            {pedidos.map(p => <Pedido key={p.numero} p={p} nombre={pedidos[0].nombre} />)}
            <div className='px-5 mt-5'><Pregunta cedula={cedula.replace(/\D/g, '')} pedidos={pedidos} /></div>
            <p className='text-center text-xs mt-8' style={{ color: SUAVE }}>Tienda 85: Cra 19A #85-69, Bogotá · @mrchestersofas</p>
          </main>
        </>
      )}
    </div>
  )
}
Seguimiento.sinLayout = true
export default Seguimiento

function Pedido({ p, nombre }) {
  const pasos = PASOS.filter(s => s.key !== 'en_ruta' || p.estado_cliente === 'en_ruta')
  const idx = Math.max(0, pasos.findIndex(s => s.key === p.estado_cliente))
  const actual = pasos[idx]
  const entregado = p.estado_cliente === 'entregado'
  const pct = entregado ? 100 : Math.round((idx + 0.5) / pasos.length * 100)
  const primer = String(nombre || '').trim().split(/\s+/)[0]
  return (
    <section>
      <div style={{ background: VERDE }} className='px-5 pt-5 pb-7'>
        <div style={{ fontWeight: 800, fontSize: 11, letterSpacing: '0.22em', color: LIMA }}>{primer ? `HOLA, ${primer.toUpperCase()} · ` : ''}PEDIDO {p.numero}</div>
        <h1 style={{ margin: '10px 0 0', fontWeight: 900, fontSize: 36, lineHeight: 0.98, letterSpacing: '-0.035em', color: CREMA }}>{actual.titulo}</h1>
        <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.4, color: CREMA, opacity: 0.85 }}>{actual.desc}</p>
        <div style={{ marginTop: 18, height: 8, borderRadius: 999, background: '#2E5045' }}><div style={{ width: pct + '%', height: 8, borderRadius: 999, background: LIMA }} /></div>
        {!entregado && p.fecha_entrega && <p style={{ margin: '8px 0 0', fontSize: 12, fontWeight: 700, color: CREMA, opacity: 0.8 }}>Entrega estimada: {fechaLarga(p.fecha_entrega)}</p>}
      </div>

      <div className='px-5 space-y-4' style={{ marginTop: 18 }}>
        <div className='bg-white rounded-2xl px-2 py-4 flex'>
          {pasos.map((s, i) => {
            const hecho = i < idx || entregado
            const esActual = i === idx && !entregado
            return (
              <div key={s.key} className='flex-1 flex flex-col items-center gap-1.5'>
                <span className='w-8 h-8 rounded-full flex items-center justify-center text-sm font-black'
                  style={{ background: hecho ? VERDE : esActual ? LIMA : LINEA, color: hecho ? CREMA : NEGRO }}>{hecho ? '✓' : i + 1}</span>
                <span className='text-center leading-tight' style={{ fontSize: 10, fontWeight: esActual ? 800 : 600, color: hecho || esActual ? NEGRO : SUAVE }}>{s.label}</span>
              </div>
            )
          })}
        </div>

        <div className='bg-white rounded-2xl p-4'>
          <div style={{ fontWeight: 800, fontSize: 11, letterSpacing: '0.2em', color: VERDE }}>TU SOFÁ</div>
          <div className='text-lg font-extrabold mt-1' style={{ letterSpacing: '-0.01em' }}>{p.sofa}{p.cantidad > 1 ? ` × ${p.cantidad}` : ''}</div>
          {p.tela && <div className='text-sm' style={{ color: SUAVE }}>{p.tela}</div>}
        </div>

        <div className='bg-white rounded-2xl p-4'>
          <div style={{ fontWeight: 900, fontSize: 17, letterSpacing: '-0.02em' }}>Novedades</div>
          {p.novedades && p.novedades.length > 0 ? (
            <ul className='space-y-2 mt-2'>
              {p.novedades.map((n, i) => (
                <li key={i} className='rounded-xl p-3' style={{ background: CREMA }}>
                  <div className='text-sm'>{n.texto}</div>
                  <div className='text-xs mt-0.5' style={{ color: SUAVE }}>{fechaCorta(n.fecha)}</div>
                </li>
              ))}
            </ul>
          ) : <p className='text-sm mt-1' style={{ color: SUAVE }}>Sin novedades por ahora. Todo va según lo planeado.</p>}
        </div>
      </div>
    </section>
  )
}

const TEMAS = [['entrega', '📅 Fecha o día de entrega'], ['pagos', '💵 Pagos y saldo'], ['direccion', '🏠 Cambio de dirección o datos'], ['garantia', '🛠️ Garantía o arreglo'], ['otro', '💬 Otro tema']]

function Pregunta({ cedula, pedidos }) {
  const [abierta, setAbierta] = useState(false)
  const [tema, setTema] = useState('')
  const [pedido, setPedido] = useState(pedidos[0]?.numero || '')
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState('')
  const [radicado, setRadicado] = useState(null)
  const [error, setError] = useState(null)
  async function enviar(e) {
    e.preventDefault()
    if (!tema) { setError('Escoge el tema de tu pregunta.'); return }
    if (texto.trim().length < 3) { setError('Escribe tu pregunta.'); return }
    setEstado('enviando'); setError(null)
    const { data, error: err } = await supabase.rpc('crear_solicitud', { p_cedula: cedula, p_pedido: pedido || null, p_tema: tema, p_mensaje: texto })
    if (err || !data?.ok) { setEstado(''); setError(data?.error || 'No pudimos enviar tu pregunta. Intenta de nuevo en unos minutos.'); return }
    setRadicado(data.radicado); setEstado('ok')
    fetch('/api/solicitud-aviso', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ radicado: data.radicado, cedula }) }).catch(() => {})
  }
  if (estado === 'ok') return (
    <div className='rounded-2xl p-5 text-center space-y-2' style={{ background: VERDE, color: CREMA }}>
      <div className='text-4xl'>✅</div>
      <p style={{ fontWeight: 900, fontSize: 24, letterSpacing: '-0.02em' }}>Te leímos<span style={{ color: LIMA }}>.</span></p>
      <p>Tu número de radicado es <b>#{radicado}</b>.</p>
      <p className='text-sm' style={{ opacity: 0.85 }}>Te respondemos por correo en máximo 1 día hábil. Palabra de caballero.</p>
    </div>
  )
  if (!abierta) return (
    <button type='button' onClick={() => setAbierta(true)} className='w-full rounded-2xl p-4 flex items-center gap-3 text-left' style={{ background: NEGRO }}>
      <span className='w-11 h-11 rounded-full flex items-center justify-center text-xl flex-none' style={{ background: LIMA }}>💬</span>
      <span className='flex-1'><span className='block font-black' style={{ color: CREMA, fontSize: 16 }}>Tengo una pregunta</span><span className='block text-xs' style={{ color: CREMA, opacity: 0.75 }}>Te respondemos por correo en máximo 1 día hábil.</span></span>
      <span className='font-black text-lg' style={{ color: LIMA }}>→</span>
    </button>
  )
  return (
    <form onSubmit={enviar} className='bg-white rounded-2xl p-5 space-y-3'>
      <p style={{ fontWeight: 900, fontSize: 22, letterSpacing: '-0.02em' }}>¿En qué te ayudamos?</p>
      <p className='text-sm text-gray-600'>Te respondemos por correo en máximo 1 día hábil.</p>
      <div className='grid gap-2'>
        {TEMAS.map(([k, l]) => (
          <button key={k} type='button' onClick={() => setTema(k)} className='rounded-xl px-4 py-3 text-left font-medium'
            style={{ border: `2px solid ${tema === k ? VERDE : LINEA}`, background: tema === k ? '#E6EEE9' : '#fff' }}>{l}</button>
        ))}
      </div>
      {pedidos.length > 1 && (
        <div>
          <label htmlFor='pq-ped' className='block text-sm font-semibold mb-1'>¿Sobre cuál pedido?</label>
          <select id='pq-ped' value={pedido} onChange={e => setPedido(e.target.value)}>
            {pedidos.map(p => <option key={p.numero} value={p.numero}>{p.numero} · {p.sofa}</option>)}
          </select>
        </div>
      )}
      <div>
        <label htmlFor='pq-txt' className='block text-sm font-semibold mb-1'>Tu pregunta</label>
        <textarea id='pq-txt' rows={4} maxLength={2000} value={texto} onChange={e => setTexto(e.target.value)} placeholder='Escríbenos aquí…' style={{ fontSize: 16 }} />
      </div>
      {error && <p className='text-red-700 bg-red-50 rounded-lg p-3 text-sm'>{error}</p>}
      <button className='w-full py-3.5 text-lg font-black' style={{ background: VERDE, color: CREMA, borderRadius: 999 }} disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : 'Enviar pregunta'}
      </button>
    </form>
  )
}
