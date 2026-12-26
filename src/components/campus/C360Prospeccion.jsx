// Campus 360 · Prospección: captura rápida (ferias, referidos, LinkedIn), plantillas para escribir y el formulario web
import { useState } from 'react'
import C360Form from './C360Form'
import { NOCHE, ORBITA, ORBITA_TXT, ORBITA_SUAVE, MENTA, INK_MUTED, LINE, fuente, hace } from '@/lib/campus'

const URL_FORM = 'https://mrchester-produccion.vercel.app/campus360'

const PLANTILLAS = [
  { k: 'li_conexion', canal: '💼 LinkedIn · invitación', t: 'Hola {nombre}, trabajo con colegios en una plataforma que une a las familias, la seguridad y la comunidad en una sola app. Me encantaría conectar y conocer cómo lo manejan en {colegio}.' },
  { k: 'li_mensaje', canal: '💼 LinkedIn · después de conectar', t: 'Gracias por conectar, {nombre}. En Campus 360 ayudamos a colegios a tener en una sola app la comunicación con familias, permisos de salida, portería, citas y comunidad. ¿Te parece si te muestro una demo de 20 minutos esta semana?' },
  { k: 'wa_feria', canal: '💚 WhatsApp · después de una feria', t: 'Hola {nombre}, qué gusto haberte conocido en {evento}. Como te conté, Campus 360 reúne en una sola app a las familias, la seguridad y la comunidad del colegio. ¿Te puedo mostrar una demo corta esta semana?' },
  { k: 'wa_referido', canal: '💚 WhatsApp · referido', t: 'Hola {nombre}, {referido} me dio tu contacto. Trabajamos con colegios en una app que conecta familias, portería y comunidad en un solo lugar. ¿Tendrías 20 minutos para una demo?' },
  { k: 'correo_seguimiento', canal: '✉️ Correo · seguimiento', t: 'Hola {nombre}:\n\nTe escribo para retomar nuestra conversación sobre Campus 360 para {colegio}. Quedo atento a tus comentarios sobre la propuesta y, si te sirve, agendamos una reunión con el equipo directivo.\n\nUn saludo,\nEl equipo de Campus 360' },
]

const BUSQUEDAS = [
  ['Rectores en Colombia', 'rector colegio Colombia'],
  ['Directores administrativos', 'director administrativo colegio'],
  ['Coordinadores de convivencia', 'coordinador convivencia colegio'],
  ['Directores de colegios bilingües', 'director colegio bilingüe'],
]

export default function C360Prospeccion({ datos, rpc, yo, ir }) {
  const [fuenteIni, setFuenteIni] = useState(null)
  const [ok, setOk] = useState('')
  const [copiado, setCopiado] = useState('')
  const [vars, setVars] = useState({ nombre: '', colegio: '', evento: '', referido: '' })
  const web = (datos.colegios || []).filter(c => c.fuente === 'web').slice(0, 6)

  const llenar = t => t.replace(/\{(\w+)\}/g, (_, k) => vars[k] || `[${k}]`)
  const copiar = async (k, t) => { try { await navigator.clipboard.writeText(t); setCopiado(k); setTimeout(() => setCopiado(''), 1800) } catch (e) {} }
  const caja = { background: '#fff', border: `1px solid ${LINE}` }

  return (
    <div className='space-y-5'>
      {/* Captura rápida */}
      <div className='rounded-3xl p-4 space-y-3' style={caja}>
        <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>⚡ Agregar un colegio en 20 segundos</h2>
        {!fuenteIni ? (
          <div className='grid grid-cols-2 md:grid-cols-4 gap-2'>
            {[['feria', '🎪', 'Lo conocí en una feria'], ['referido', '🤝', 'Me lo refirieron'], ['linkedin', '💼', 'Lo encontré en LinkedIn'], ['whatsapp', '💚', 'Me escribió por WhatsApp']].map(([k, i, t]) => (
              <button key={k} onClick={() => { setFuenteIni(k); setOk('') }} className='rounded-2xl p-4 text-left font-semibold' style={{ background: ORBITA_SUAVE }}><span className='text-3xl block mb-1'>{i}</span>{t}</button>
            ))}
          </div>
        ) : (
          <C360Form rapido equipo={datos.equipo} inicial={{ fuente: fuenteIni, responsable: yo.nombre, proxima_accion: fuenteIni === 'linkedin' ? 'Enviar invitación de LinkedIn' : 'Escribirle para agendar demo' }}
            cancelar={() => setFuenteIni(null)}
            guardar={async f => { await rpc('c360_guardar_colegio', { p_c: f }); setFuenteIni(null); setOk(`✓ ${f.nombre} quedó en el CRM como “Nuevo”.`) }} />
        )}
        {ok && <p className='text-sm font-semibold' style={{ color: MENTA }}>{ok} <button className='underline' onClick={() => ir('pipeline')}>Ver el CRM</button></p>}
      </div>

      <div className='grid md:grid-cols-2 gap-4 items-start'>
        {/* Formulario web */}
        <div className='rounded-3xl p-4 space-y-3' style={{ background: NOCHE, color: '#fff' }}>
          <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>🌐 Formulario de la página web</h2>
          <p className='text-sm' style={{ color: '#C9D6FF' }}>Los colegios que lo llenan entran solos al CRM como “Nuevo”, con prioridad según su número de estudiantes, y les llega un correo a ti y a Elie.</p>
          <div className='rounded-2xl p-3 text-sm break-all' style={{ background: 'rgba(255,255,255,.1)' }}>{URL_FORM}</div>
          <div className='flex flex-wrap gap-2'>
            <button onClick={() => copiar('url', URL_FORM)} className='rounded-xl px-4 py-2 font-bold' style={{ background: ORBITA, color: NOCHE }}>{copiado === 'url' ? '✓ Copiado' : '📋 Copiar enlace'}</button>
            <a href='/campus360' target='_blank' rel='noreferrer' className='rounded-xl px-4 py-2 font-semibold' style={{ background: 'rgba(255,255,255,.12)' }}>👀 Verlo</a>
          </div>
          <p className='text-xs' style={{ color: '#C9D6FF' }}>Úsalo en la bio de Instagram, la firma del correo, un QR en las ferias o el botón de la página.</p>
          {web.length > 0 && <div className='space-y-1 pt-1'><p className='text-xs font-bold' style={{ color: ORBITA }}>ÚLTIMOS QUE LLEGARON</p>{web.map(c => <button key={c.id} onClick={() => ir('pipeline', c.id)} className='w-full text-left text-sm flex justify-between gap-2'><span className='truncate'>{c.nombre}</span><span className='text-xs whitespace-nowrap' style={{ color: '#C9D6FF' }}>{hace(c.created_at)}</span></button>)}</div>}
        </div>

        {/* LinkedIn */}
        <div className='rounded-3xl p-4 space-y-3' style={caja}>
          <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>💼 Buscar en LinkedIn</h2>
          <p className='text-sm' style={{ color: INK_MUTED }}>Abre la búsqueda, escoge personas, y agrégalas aquí con “Lo encontré en LinkedIn”. Escribe a mano, sin robots: LinkedIn bloquea las cuentas que automatizan.</p>
          <div className='grid grid-cols-2 gap-2'>
            {BUSQUEDAS.map(([l, q]) => <a key={l} href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(q)}`} target='_blank' rel='noreferrer' className='rounded-2xl p-3 text-sm font-semibold' style={{ background: ORBITA_SUAVE, color: NOCHE }}>🔎 {l}</a>)}
          </div>
          <p className='text-xs' style={{ color: INK_MUTED }}>Meta sana: 10 a 15 invitaciones al día, con mensaje corto.</p>
        </div>
      </div>

      {/* Plantillas */}
      <div className='rounded-3xl p-4 space-y-3' style={caja}>
        <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>✍️ Mensajes listos para copiar</h2>
        <div className='grid grid-cols-2 md:grid-cols-4 gap-2'>
          {[['nombre', 'Nombre de la persona'], ['colegio', 'Colegio'], ['evento', 'Feria o evento'], ['referido', 'Quién lo refirió']].map(([k, l]) => <input key={k} value={vars[k]} onChange={e => setVars({ ...vars, [k]: e.target.value })} placeholder={l} />)}
        </div>
        <div className='grid md:grid-cols-2 gap-3'>
          {PLANTILLAS.map(p => (
            <div key={p.k} className='rounded-2xl p-3 space-y-2' style={{ background: '#F4F7FB' }}>
              <b className='text-sm'>{p.canal}</b>
              <p className='text-sm whitespace-pre-line'>{llenar(p.t)}</p>
              <button onClick={() => copiar(p.k, llenar(p.t))} className='rounded-xl px-3 py-1.5 text-sm font-bold text-white' style={{ background: copiado === p.k ? MENTA : NOCHE }}>{copiado === p.k ? '✓ Copiado' : '📋 Copiar'}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
