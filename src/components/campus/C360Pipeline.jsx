// Campus 360 · CRM de colegios: tablero por etapas, lista, y la ficha de cada colegio
// (contactos, historial, siguiente paso, propuesta con el precio calculado).
import { useEffect, useMemo, useState } from 'react'
import C360Form from './C360Form'
import { ETAPAS, ABIERTAS, ACTIVIDADES, PLANES, NOCHE, ORBITA, ORBITA_TXT, ORBITA_SUAVE, PULSO, MENTA, ALERTA, INK_MUTED, LINE,
  etapa, fuente, actividad, plan, valorEstimado, pesos, millones, hoyISO, sumarDias, fechaCorta, hace, linkWhatsApp } from '@/lib/campus'

const tarjeta = { background: '#fff', border: `1px solid ${LINE}` }

export default function C360Pipeline({ datos, rpc, yo, abrir, ir }) {
  const cs = datos.colegios || [], cfg = datos.config || {}
  const [modo, setModo] = useState('tablero')
  const [q, setQ] = useState('')
  const [resp, setResp] = useState('')
  const [verCerrados, setVerCerrados] = useState(false)
  const [sel, setSel] = useState(abrir || null)
  const [nuevo, setNuevo] = useState(false)
  useEffect(() => { if (abrir) setSel(abrir) }, [abrir])

  const lista = useMemo(() => {
    const t = q.trim().toLowerCase()
    return cs.filter(c => (!resp || c.responsable === resp) && (!t || [c.nombre, c.ciudad, ...(c.contactos || []).map(k => k.nombre)].join(' ').toLowerCase().includes(t)))
  }, [cs, q, resp])
  const columnas = verCerrados ? ETAPAS : ETAPAS.filter(e => ABIERTAS.includes(e.k))
  const actual = cs.find(c => c.id === sel)

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap gap-2 items-center'>
        <button onClick={() => setNuevo(true)} className='rounded-2xl px-4 py-2.5 font-bold text-white' style={{ background: NOCHE }}>➕ Nuevo colegio</button>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder='🔎 Buscar colegio, ciudad o contacto' className='flex-1 min-w-[200px]' />
        <select value={resp} onChange={e => setResp(e.target.value)} aria-label='Responsable' className='w-auto'><option value=''>Todos</option>{(datos.equipo || []).map(n => <option key={n}>{n}</option>)}</select>
        <div className='flex rounded-2xl overflow-hidden' style={{ border: `1px solid ${LINE}` }}>
          {[['tablero', '▦ Tablero'], ['lista', '☰ Lista']].map(([k, l]) => <button key={k} onClick={() => setModo(k)} className='px-3 py-2 text-sm font-semibold' style={modo === k ? { background: NOCHE, color: '#fff' } : { background: '#fff' }}>{l}</button>)}
        </div>
        <label className='text-sm flex items-center gap-1'><input type='checkbox' checked={verCerrados} onChange={e => setVerCerrados(e.target.checked)} style={{ width: 'auto' }} /> Ver clientes y perdidos</label>
      </div>
      {cs.some(c => c.ejemplo) && <p className='text-xs rounded-xl px-3 py-2' style={{ background: '#FFF4E8', color: '#8A4B12' }}>🧪 Los colegios que empiezan con “EJEMPLO” son de muestra. Se borran en Ajustes.</p>}

      {modo === 'tablero' ? (
        <div className='flex gap-3 overflow-x-auto pb-3' style={{ scrollSnapType: 'x mandatory' }}>
          {columnas.map(e => {
            const items = lista.filter(c => c.etapa === e.k)
            const total = items.reduce((s, c) => s + valorEstimado(c, cfg), 0)
            return (
              <div key={e.k} className='flex-none w-72 rounded-3xl p-3 space-y-2' style={{ background: '#EAF0F8', scrollSnapAlign: 'start' }}>
                <div className='flex justify-between items-center px-1'><b className='text-sm'>{e.i} {e.l}</b><span className='text-xs rounded-full px-2 py-0.5 font-bold text-white' style={{ background: e.c }}>{items.length}</span></div>
                <div className='text-xs px-1' style={{ color: INK_MUTED }}>{millones(total)} al mes</div>
                {items.map(c => <Tarjeta key={c.id} c={c} cfg={cfg} abrir={() => setSel(c.id)} />)}
                {!items.length && <p className='text-xs text-center py-4' style={{ color: INK_MUTED }}>Vacío</p>}
              </div>
            )
          })}
        </div>
      ) : (
        <div className='rounded-3xl overflow-hidden' style={tarjeta}>
          {lista.filter(c => verCerrados || ABIERTAS.includes(c.etapa)).map(c => (
            <button key={c.id} onClick={() => setSel(c.id)} className='w-full flex flex-wrap items-center gap-3 px-4 py-3 text-left border-b' style={{ borderColor: LINE }}>
              <span className='text-xl'>{etapa(c.etapa).i}</span>
              <span className='flex-1 min-w-[180px]'><b className='text-sm'>{c.nombre}</b><br /><span className='text-xs' style={{ color: INK_MUTED }}>{c.ciudad || '—'} · {c.estudiantes ? `${c.estudiantes} estudiantes` : 'sin dato'} · {fuente(c.fuente).i} {fuente(c.fuente).l}</span></span>
              <span className='text-sm font-bold' style={{ color: ORBITA_TXT }}>{pesos(valorEstimado(c, cfg))}</span>
              <Proximo c={c} />
            </button>
          ))}
        </div>
      )}

      {nuevo && <Modal titulo='➕ Nuevo colegio' cerrar={() => setNuevo(false)}>
        <C360Form equipo={datos.equipo} inicial={{ responsable: yo.nombre }} cancelar={() => setNuevo(false)} guardar={async f => { const id = await rpc('c360_guardar_colegio', { p_c: f }); setNuevo(false); setSel(id) }} />
      </Modal>}
      {actual && <Ficha c={actual} cfg={cfg} datos={datos} rpc={rpc} yo={yo} ir={ir} cerrar={() => setSel(null)} />}
    </div>
  )
}

function Proximo({ c }) {
  const hoy = hoyISO()
  if (!c.proxima_fecha) return c.etapa === 'ganado' || c.etapa === 'perdido' ? null : <span className='text-xs font-semibold' style={{ color: PULSO }}>⚠️ Sin siguiente paso</span>
  const tarde = c.proxima_fecha < hoy
  return <span className='text-xs font-semibold whitespace-nowrap' style={{ color: tarde ? ALERTA : c.proxima_fecha === hoy ? ORBITA_TXT : INK_MUTED }}>{tarde ? '⏰ ' : '📅 '}{c.proxima_fecha === hoy ? 'Hoy' : fechaCorta(c.proxima_fecha)}</span>
}

function Tarjeta({ c, cfg, abrir }) {
  const k = c.contactos?.[0]
  return (
    <button onClick={abrir} className='w-full rounded-2xl p-3 text-left space-y-1.5 shadow-sm' style={tarjeta}>
      <div className='flex gap-2 items-start'><b className='text-sm flex-1 leading-snug'>{c.nombre}</b>{c.prioridad === 'alta' && <span title='Prioridad alta'>🔥</span>}</div>
      <div className='text-xs' style={{ color: INK_MUTED }}>{c.ciudad || '—'}{c.estudiantes ? ` · ${c.estudiantes} est.` : ''}{k ? ` · ${k.nombre.split(' ')[0]}` : ''}</div>
      <div className='flex justify-between items-center gap-2'><span className='text-xs font-bold' style={{ color: ORBITA_TXT }}>{millones(valorEstimado(c, cfg))}/mes</span><span className='text-xs'>{fuente(c.fuente).i}</span></div>
      <div className='flex justify-between items-center gap-2'><span className='text-xs truncate' style={{ color: INK_MUTED }}>{c.proxima_accion || ''}</span><Proximo c={c} /></div>
    </button>
  )
}

export function Modal({ titulo, cerrar, children, ancho = 'max-w-2xl' }) {
  useEffect(() => { const f = e => e.key === 'Escape' && cerrar(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])
  return (
    <div className='fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6' style={{ background: 'rgba(13,27,76,.45)' }} onClick={cerrar}>
      <div className={`w-full ${ancho} max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl p-5`} style={{ background: '#fff' }} onClick={e => e.stopPropagation()} role='dialog' aria-modal='true' aria-label={titulo}>
        <div className='flex justify-between items-start gap-3 mb-4'><h2 className='text-xl font-bold' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>{titulo}</h2><button onClick={cerrar} aria-label='Cerrar' className='text-2xl leading-none w-9 h-9 rounded-full' style={{ background: '#F4F7FB' }}>×</button></div>
        {children}
      </div>
    </div>
  )
}

function Ficha({ c, cfg, datos, rpc, yo, ir, cerrar }) {
  const [tab, setTab] = useState('resumen')
  const [editar, setEditar] = useState(false)
  const [perder, setPerder] = useState(false)
  const e = etapa(c.etapa), i = ETAPAS.findIndex(x => x.k === c.etapa)
  const mover = async (k, motivo) => { await rpc('c360_mover', { p_id: c.id, p_etapa: k, p_motivo: motivo || null }); setPerder(false) }
  if (editar) return <Modal titulo={`✏️ ${c.nombre}`} cerrar={() => setEditar(false)}><C360Form inicial={c} equipo={datos.equipo} cancelar={() => setEditar(false)} guardar={async f => { await rpc('c360_guardar_colegio', { p_c: f }); setEditar(false) }} /></Modal>
  return (
    <Modal titulo={c.nombre} cerrar={cerrar} ancho='max-w-3xl'>
      <div className='space-y-4'>
        <div className='flex flex-wrap gap-2 items-center text-sm'>
          <span className='rounded-full px-3 py-1 font-bold text-white' style={{ background: e.c }}>{e.i} {e.l}</span>
          <span style={{ color: INK_MUTED }}>{c.ciudad || '—'} · {c.estudiantes ? `${c.estudiantes} estudiantes` : 'estudiantes sin dato'} · {fuente(c.fuente).i} {fuente(c.fuente).l}{c.evento ? ` (${c.evento})` : ''}</span>
          {c.ejemplo && <span className='text-xs rounded-full px-2 py-0.5' style={{ background: '#FFF4E8', color: '#8A4B12' }}>Ejemplo</span>}
        </div>

        {/* Mover de etapa: un toque */}
        {c.etapa !== 'ganado' && c.etapa !== 'perdido' ? (
          <div className='flex flex-wrap gap-2'>
            {i < ABIERTAS.length - 1 && <button onClick={() => mover(ABIERTAS[i + 1])} className='rounded-2xl px-4 py-2.5 font-bold text-white' style={{ background: NOCHE }}>Pasar a {etapa(ABIERTAS[i + 1]).i} {etapa(ABIERTAS[i + 1]).l}</button>}
            <button onClick={() => mover('ganado')} className='rounded-2xl px-4 py-2.5 font-bold text-white' style={{ background: MENTA }}>🎉 ¡Es cliente!</button>
            <button onClick={() => setPerder(true)} className='rounded-2xl px-4 py-2.5 font-semibold' style={{ border: `1px solid ${LINE}` }}>Se perdió</button>
            <select value={c.etapa} onChange={ev => mover(ev.target.value)} aria-label='Cambiar etapa' className='w-auto'>{ETAPAS.map(x => <option key={x.k} value={x.k}>{x.i} {x.l}</option>)}</select>
          </div>
        ) : <button onClick={() => mover('negociacion')} className='text-sm underline' style={{ color: INK_MUTED }}>↩︎ Volver a abrir la negociación</button>}
        {perder && <Perder perder={m => mover('perdido', m)} cancelar={() => setPerder(false)} />}
        {c.etapa === 'perdido' && c.motivo_perdida && <p className='text-sm rounded-xl p-3' style={{ background: '#F4F7FB' }}>Motivo: {c.motivo_perdida}</p>}

        <div className='flex gap-1 rounded-2xl p-1' style={{ background: '#F4F7FB' }}>
          {[['resumen', '👤 Resumen'], ['historial', `🕓 Historial (${c.actividades?.length || 0})`], ['propuesta', '📄 Propuesta']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className='flex-1 rounded-xl py-2 text-sm font-semibold' style={tab === k ? { background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.08)' } : {}}>{l}</button>)}
        </div>
        {tab === 'resumen' && <Resumen c={c} cfg={cfg} rpc={rpc} editar={() => setEditar(true)} />}
        {tab === 'historial' && <Historial c={c} rpc={rpc} />}
        {tab === 'propuesta' && <><button onClick={() => ir('cotizador', c.id)} className='w-full rounded-2xl py-3 font-bold text-white' style={{ background: PULSO }}>🧾 Hacer la cotización en PDF</button><Propuesta c={c} cfg={cfg} rpc={rpc} /></>}
        {yo.rol === 'admin' && <div className='text-right'><button className='text-xs underline' style={{ color: INK_MUTED }} onClick={async () => { if (confirm(`¿Borrar ${c.nombre} con todo su historial? No se puede deshacer.`)) { await rpc('c360_borrar_colegio', { p_id: c.id }); cerrar() } }}>🗑️ Borrar colegio</button></div>}
      </div>
    </Modal>
  )
}

function Perder({ perder, cancelar }) {
  const [m, setM] = useState('')
  return (
    <div className='rounded-2xl p-3 space-y-2' style={{ background: '#FDF2F2' }}>
      <b className='text-sm'>¿Por qué se perdió?</b>
      <div className='flex flex-wrap gap-2'>{['Precio', 'Se quedó con su plataforma actual', 'No es el momento', 'No respondió', 'Escogió otra empresa'].map(x => <button key={x} type='button' onClick={() => setM(x)} className='rounded-full px-3 py-1 text-sm' style={m === x ? { background: NOCHE, color: '#fff' } : { background: '#fff', border: `1px solid ${LINE}` }}>{x}</button>)}</div>
      <div className='flex gap-2'><button onClick={() => perder(m)} className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: ALERTA }}>Marcar como perdido</button><button onClick={cancelar} className='rounded-xl px-4 py-2' style={{ background: '#fff' }}>Cancelar</button></div>
    </div>
  )
}

function Resumen({ c, cfg, rpc, editar }) {
  const [acc, setAcc] = useState({ t: c.proxima_accion || '', f: c.proxima_fecha || '' })
  useEffect(() => setAcc({ t: c.proxima_accion || '', f: c.proxima_fecha || '' }), [c.id, c.proxima_accion, c.proxima_fecha])
  const saludo = k => `Hola ${k.nombre.split(' ')[0]}, te escribe el equipo de Campus 360.`
  return (
    <div className='space-y-4'>
      <div className='grid md:grid-cols-3 gap-3'>
        <div className='rounded-2xl p-3' style={{ background: ORBITA_SUAVE }}><div className='text-xs font-bold' style={{ color: ORBITA_TXT }}>VALOR ESTIMADO</div><div className='text-xl font-bold' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>{pesos(valorEstimado(c, cfg))}<span className='text-sm font-normal'>/mes</span></div><div className='text-xs' style={{ color: INK_MUTED }}>{plan(c.plan).l}{c.valor_mensual ? ' · según la propuesta' : c.estudiantes ? ` · ${c.estudiantes} × ${pesos(cfg.planes?.[c.plan] || 0)}` : ' · mensualidad fija'}</div></div>
        <div className='rounded-2xl p-3' style={{ background: '#F4F7FB' }}><div className='text-xs font-bold' style={{ color: INK_MUTED }}>RESPONSABLE</div><div className='font-semibold'>{c.responsable || '—'}</div><div className='text-xs' style={{ color: INK_MUTED }}>Prioridad {c.prioridad === 'alta' ? '🔥 alta' : c.prioridad}</div></div>
        <div className='rounded-2xl p-3' style={{ background: '#F4F7FB' }}><div className='text-xs font-bold' style={{ color: INK_MUTED }}>EN EL CRM DESDE</div><div className='font-semibold'>{fechaCorta(c.created_at)}</div><div className='text-xs' style={{ color: INK_MUTED }}>Movido {hace(c.actualizado)}</div></div>
      </div>

      {c.etapa !== 'ganado' && c.etapa !== 'perdido' && (
        <div className='rounded-2xl p-3 space-y-2' style={{ border: `2px solid ${ORBITA}` }}>
          <b className='text-sm'>👉 Siguiente paso</b>
          <div className='flex flex-wrap gap-2'>
            <input value={acc.t} onChange={e => setAcc(s => ({ ...s, t: e.target.value }))} className='flex-1 min-w-[200px]' placeholder='¿Qué sigue?' />
            <input type='date' value={acc.f} onChange={e => setAcc(s => ({ ...s, f: e.target.value }))} className='w-auto' />
            <button onClick={() => rpc('c360_actividad', { p_id: c.id, p_tipo: 'nota', p_texto: '', p_accion: acc.t, p_fecha: acc.f || null })} className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: NOCHE }}>Guardar</button>
          </div>
          <div className='flex flex-wrap gap-2'>{[['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([l, n]) => <button key={l} onClick={() => setAcc(s => ({ ...s, f: sumarDias(hoyISO(), n) }))} className='text-xs rounded-full px-3 py-1' style={{ background: '#F4F7FB' }}>{l}</button>)}</div>
        </div>
      )}

      <div className='space-y-2'>
        <div className='flex justify-between items-center'><b>👤 Contactos</b><button onClick={editar} className='text-sm font-semibold' style={{ color: ORBITA_TXT }}>✏️ Editar colegio</button></div>
        {(c.contactos || []).map(k => (
          <div key={k.id} className='rounded-2xl p-3 flex flex-wrap gap-2 items-center' style={{ background: '#F4F7FB' }}>
            <span className='flex-1 min-w-[160px]'><b className='text-sm'>{k.nombre}</b><br /><span className='text-xs' style={{ color: INK_MUTED }}>{k.cargo || ''}{k.correo ? ` · ${k.correo}` : ''}</span></span>
            {k.whatsapp && <a href={linkWhatsApp(k.whatsapp, saludo(k))} target='_blank' rel='noreferrer' className='rounded-xl px-3 py-2 text-sm font-semibold text-white' style={{ background: '#1FA855' }}>💚 WhatsApp</a>}
            {k.whatsapp && <a href={`tel:${k.whatsapp}`} className='rounded-xl px-3 py-2 text-sm font-semibold' style={{ background: '#fff' }}>📞 Llamar</a>}
            {k.correo && <a href={`mailto:${k.correo}`} className='rounded-xl px-3 py-2 text-sm font-semibold' style={{ background: '#fff' }}>✉️ Correo</a>}
            {k.linkedin && <a href={k.linkedin} target='_blank' rel='noreferrer' className='rounded-xl px-3 py-2 text-sm font-semibold' style={{ background: '#fff' }}>💼 LinkedIn</a>}
          </div>
        ))}
        {!c.contactos?.length && <p className='text-sm' style={{ color: INK_MUTED }}>Sin contactos todavía.</p>}
      </div>
      {c.notas && <div className='rounded-2xl p-3 text-sm whitespace-pre-line' style={{ background: '#FFFBEA' }}>📝 {c.notas}</div>}
    </div>
  )
}

function Historial({ c, rpc }) {
  const [tipo, setTipo] = useState('llamada')
  const [texto, setTexto] = useState('')
  const [acc, setAcc] = useState('')
  const [fecha, setFecha] = useState('')
  const [g, setG] = useState(false)
  async function guardar(e) {
    e.preventDefault(); if (!texto.trim()) return
    setG(true)
    try { await rpc('c360_actividad', { p_id: c.id, p_tipo: tipo, p_texto: texto, p_accion: acc || null, p_fecha: fecha || null }); setTexto(''); setAcc(''); setFecha('') } finally { setG(false) }
  }
  return (
    <div className='space-y-4'>
      <form onSubmit={guardar} className='rounded-2xl p-3 space-y-2' style={{ background: '#F4F7FB' }}>
        <div className='flex flex-wrap gap-2'>{ACTIVIDADES.map(a => <button type='button' key={a.k} onClick={() => setTipo(a.k)} className='rounded-full px-3 py-1.5 text-sm' style={tipo === a.k ? { background: NOCHE, color: '#fff' } : { background: '#fff' }}>{a.i} {a.l}</button>)}</div>
        <textarea rows={2} value={texto} onChange={e => setTexto(e.target.value)} placeholder='¿Qué pasó? Ej.: Hablé con la rectora, quiere una demo con coordinación.' className='w-full' />
        <div className='flex flex-wrap gap-2'>
          <input value={acc} onChange={e => setAcc(e.target.value)} placeholder='Siguiente paso (opcional)' className='flex-1 min-w-[180px]' />
          <input type='date' value={fecha} onChange={e => setFecha(e.target.value)} className='w-auto' />
          <button disabled={g} className='rounded-xl px-4 py-2 font-bold text-white' style={{ background: NOCHE }}>Registrar</button>
        </div>
      </form>
      <div className='space-y-2'>
        {(c.actividades || []).map(a => (
          <div key={a.id} className='flex gap-3'>
            <span className='text-lg w-7 text-center'>{actividad(a.tipo).i}</span>
            <div className='flex-1 pb-2 border-b' style={{ borderColor: LINE }}>
              <div className='text-sm' style={a.tipo === 'sistema' ? { color: INK_MUTED } : {}}>{a.texto}</div>
              <div className='text-xs' style={{ color: INK_MUTED }}>{a.por} · {hace(a.at)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Propuesta({ c, cfg, rpc }) {
  const [modelo, setModelo] = useState(c.estudiantes ? 'estudiante' : 'fijo')
  const [pl, setPl] = useState(c.plan || cfg.plan_defecto || 'seguro')
  const [est, setEst] = useState(c.estudiantes || '')
  const [exa, setExa] = useState(false)
  const [impl, setImpl] = useState(cfg.implementacion || 0)
  const [desc, setDesc] = useState(0)
  const [ok, setOk] = useState('')
  const precio = cfg.planes?.[pl] || 0
  const base = modelo === 'fijo' ? Number(cfg.fijo || 0) : modelo === 'familias' ? 0 : Number(est || 0) * precio
  const mensual = Math.round((base + (exa ? Number(cfg.exalumnos || 0) : 0)) * (1 - Number(desc || 0) / 100))
  const porFamilia = modelo === 'familias' ? precio : 0
  const texto = `Propuesta Campus 360 para ${c.nombre}\n\n` +
    (modelo === 'familias' ? `• Plan ${plan(pl).l}: ${pesos(precio)} por estudiante al mes, pagado por las familias (el colegio no paga mensualidad).\n` : modelo === 'fijo' ? `• Mensualidad fija: ${pesos(cfg.fijo)} al mes.\n` : `• Plan ${plan(pl).l}: ${pesos(precio)} por estudiante al mes × ${est} estudiantes = ${pesos(base)} al mes.\n`) +
    (exa ? `• Red de exalumnos: ${pesos(cfg.exalumnos)} al mes.\n` : '') + (desc ? `• Descuento: ${desc}%.\n` : '') +
    (modelo !== 'familias' ? `\nTotal mensual: ${pesos(mensual)}\n` : '') + `Implementación (una sola vez): ${pesos(impl)}\n\nIncluye usuarios ilimitados, implementación en 15 días, una semana de capacitación con manuales por sección y soporte continuo.`
  async function guardar() {
    await rpc('c360_propuesta', { p_p: { colegio_id: c.id, modelo, plan: pl, estudiantes: est || '', mensual: modelo === 'familias' ? Number(est || 0) * precio : mensual, implementacion: Number(impl), adicionales: exa ? ['exalumnos'] : [], estado: 'enviada' } })
    setOk('✓ Propuesta guardada. El colegio pasó a “Propuesta enviada”.')
  }
  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap gap-2'>{[['estudiante', '👩‍🎓 Por estudiante'], ['fijo', '📅 Mensualidad fija'], ['familias', '👨‍👩‍👧 La pagan las familias']].map(([k, l]) => <button key={k} onClick={() => setModelo(k)} className='rounded-full px-3 py-1.5 text-sm font-semibold' style={modelo === k ? { background: NOCHE, color: '#fff' } : { background: '#F4F7FB' }}>{l}</button>)}</div>
      {modelo !== 'fijo' && (
        <div className='grid grid-cols-3 gap-2'>{PLANES.map(p => (
          <button key={p.k} onClick={() => setPl(p.k)} className='rounded-2xl p-3 text-left' style={pl === p.k ? { background: ORBITA_SUAVE, border: `2px solid ${ORBITA}` } : { background: '#F4F7FB', border: '2px solid transparent' }}>
            <b className='text-sm'>{p.l}</b><div className='text-lg font-bold' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>{pesos(cfg.planes?.[p.k])}</div><div className='text-xs' style={{ color: INK_MUTED }}>por estudiante/mes</div>
          </button>
        ))}</div>
      )}
      <div className='grid md:grid-cols-3 gap-3'>
        {modelo !== 'fijo' && <label className='text-sm font-semibold'>Estudiantes<input className='w-full mt-1' inputMode='numeric' value={est} onChange={e => setEst(e.target.value.replace(/\D/g, ''))} /></label>}
        <label className='text-sm font-semibold'>Implementación<input className='w-full mt-1' inputMode='numeric' value={impl} onChange={e => setImpl(e.target.value.replace(/\D/g, ''))} /></label>
        {modelo !== 'familias' && <label className='text-sm font-semibold'>Descuento %<input className='w-full mt-1' inputMode='numeric' value={desc} onChange={e => setDesc(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>}
      </div>
      {modelo !== 'familias' && <label className='text-sm flex items-center gap-2'><input type='checkbox' checked={exa} onChange={e => setExa(e.target.checked)} style={{ width: 'auto' }} /> Red de exalumnos (+{pesos(cfg.exalumnos)} al mes)</label>}
      <div className='rounded-3xl p-4 flex flex-wrap gap-4 items-center' style={{ background: NOCHE, color: '#fff' }}>
        <div className='flex-1'><div className='text-xs' style={{ color: ORBITA }}>{modelo === 'familias' ? 'CADA FAMILIA PAGA' : 'EL COLEGIO PAGA'}</div><div className='text-3xl font-bold' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>{pesos(modelo === 'familias' ? porFamilia : mensual)}<span className='text-base font-normal'>{modelo === 'familias' ? ' por estudiante/mes' : '/mes'}</span></div></div>
        <div><div className='text-xs' style={{ color: ORBITA }}>IMPLEMENTACIÓN</div><div className='text-xl font-bold'>{pesos(impl)}</div></div>
        {modelo !== 'familias' && <div><div className='text-xs' style={{ color: ORBITA }}>PRIMER AÑO</div><div className='text-xl font-bold'>{millones(mensual * 12 + Number(impl))}</div></div>}
      </div>
      <div className='flex flex-wrap gap-2'>
        <button onClick={guardar} className='rounded-2xl px-4 py-3 font-bold text-white' style={{ background: NOCHE }}>💾 Guardar propuesta</button>
        <button onClick={async () => { try { await navigator.clipboard.writeText(texto); setOk('✓ Texto copiado: pégalo en el correo o WhatsApp.') } catch (e) { setOk('No se pudo copiar.') } }} className='rounded-2xl px-4 py-3 font-semibold' style={{ border: `1px solid ${LINE}` }}>📋 Copiar texto</button>
      </div>
      {ok && <p className='text-sm' style={{ color: MENTA }}>{ok}</p>}
      {(c.propuestas || []).length > 0 && (
        <div className='space-y-2'><b className='text-sm'>Propuestas anteriores</b>
          {c.propuestas.map(p => (
            <div key={p.id} className='rounded-2xl p-3 flex flex-wrap gap-2 items-center text-sm' style={{ background: '#F4F7FB' }}>
              <span className='flex-1'>{p.numero ? <b>C360-{p.numero} · </b> : null}{fechaCorta(p.created_at)} · {plan(p.plan).l} · <b>{pesos(p.mensual)}</b>/mes + {pesos(p.implementacion)}</span>
              <select value={p.estado} onChange={e => rpc('c360_propuesta', { p_p: { id: p.id, estado: e.target.value } })} className='w-auto'>{['borrador', 'enviada', 'aceptada', 'rechazada'].map(x => <option key={x}>{x}</option>)}</select>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
