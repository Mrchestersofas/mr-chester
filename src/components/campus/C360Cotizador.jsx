// Campus 360 · Cotizador: arma la cotización de un colegio, la muestra como hoja lista para imprimir/PDF,
// la guarda en el CRM con número (C360-1001…) y la manda por WhatsApp.
import { useEffect, useMemo, useRef, useState } from 'react'
import Simbolo from './Simbolo'
import { NOCHE, ORBITA, ORBITA_TXT, ORBITA_SUAVE, PULSO, MENTA, INK_MUTED, LINE, PLANES, plan, pesos, hoyISO, sumarDias, linkWhatsApp } from '@/lib/campus'

const INCLUYE = {
  familias: ['👨‍👩‍👧 App para familias', '📣 Avisos y comunicados', '✍️ Autorizaciones con firma', '📅 Citas con profesores', '🚗 Permisos de salida', '🏥 Enfermería y excusas'],
  seguro: ['👨‍👩‍👧 Todo el plan Familias', '🛡️ Portería con QR', '🚘 Control de placas', '🚨 Alarmas y protocolos', '🧒 Entrega segura de estudiantes', '📋 Minuta y rondas'],
  campus: ['🛡️ Todo el plan Seguro', '🤝 Comunidad y noticias', '🚗 Carpool entre familias', '🎁 Beneficios', '🏷️ Clasificados', '📸 Galería de fotos'],
}
const SIEMPRE = ['Usuarios ilimitados', 'Implementación en 15 días', 'Capacitación de 1 semana', 'Manuales por sección', 'Soporte continuo']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const fechaLarga = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${y}` }
const nuevoColegio = { nombre: '', ciudad: '', contacto: '', cargo: '', whatsapp: '', correo: '' }

export default function C360Cotizador({ datos, rpc, abrir }) {
  const cfg = datos.config || {}
  const cs = datos.colegios || []
  const [colId, setColId] = useState(abrir || cs.find(c => c.etapa !== 'ganado' && c.etapa !== 'perdido')?.id || 'nuevo')
  const [nc, setNc] = useState(nuevoColegio)
  const col = cs.find(c => c.id === colId)
  const [modelo, setModelo] = useState('estudiante')
  const [pl, setPl] = useState(cfg.plan_defecto || 'seguro')
  const [est, setEst] = useState('')
  const [precio, setPrecio] = useState('')
  const [impl, setImpl] = useState(String(cfg.implementacion || 0))
  const [desc, setDesc] = useState('0')
  const [exa, setExa] = useState(false)
  const [dias, setDias] = useState(30)
  const [notas, setNotas] = useState('Valores en pesos colombianos.')
  const [guardada, setGuardada] = useState(null) // { numero, fecha }
  const [msg, setMsg] = useState('')
  const [g, setG] = useState(false)

  const saltarCol = useRef(false), saltarPrecio = useRef(false)
  // Al cambiar de colegio, toma sus datos (estudiantes y plan)
  useEffect(() => {
    if (saltarCol.current) { saltarCol.current = false; return }
    if (!col) return
    setEst(col.estudiantes ? String(col.estudiantes) : ''); setPl(col.plan || cfg.plan_defecto || 'seguro')
    setModelo(col.estudiantes ? 'estudiante' : 'fijo'); setGuardada(null); setMsg('')
  }, [colId])
  useEffect(() => { if (abrir) setColId(abrir) }, [abrir])
  useEffect(() => { if (saltarPrecio.current) { saltarPrecio.current = false; return } setPrecio(String(cfg.planes?.[pl] || 0)) }, [pl])

  const n = s => Number(String(s || '').replace(/\D/g, '') || 0)
  const precioN = n(precio), estN = n(est), implN = n(impl), descN = Math.min(90, n(desc))
  const base = modelo === 'fijo' ? n(cfg.fijo) : modelo === 'estudiante' ? estN * precioN : 0
  const extra = exa ? n(cfg.exalumnos) : 0
  const descuento = Math.round((base + extra) * descN / 100)
  const mensual = base + extra - descuento
  const fecha = guardada?.fecha || hoyISO()
  const vence = sumarDias(fecha, dias)
  const para = col ? { nombre: col.nombre.replace(/^EJEMPLO · /, ''), ciudad: col.ciudad, contacto: col.contactos?.[0]?.nombre, cargo: col.contactos?.[0]?.cargo, whatsapp: col.contactos?.[0]?.whatsapp }
    : { nombre: nc.nombre, ciudad: nc.ciudad, contacto: nc.contacto, cargo: nc.cargo, whatsapp: nc.whatsapp }
  const listo = para.nombre.trim() && (modelo === 'fijo' || (modelo === 'estudiante' ? estN > 0 : precioN > 0))

  const recientes = useMemo(() => cs.flatMap(c => (c.propuestas || []).filter(p => p.numero).map(p => ({ ...p, colegio: c }))).sort((a, b) => b.numero - a.numero).slice(0, 8), [cs])

  function cargar(p) {
    const dt = p.detalle || {}
    if (p.colegio.id !== colId) saltarCol.current = true
    if ((p.plan || 'seguro') !== pl) saltarPrecio.current = true
    setColId(p.colegio.id)
    setModelo(p.modelo || 'estudiante'); setPl(p.plan || 'seguro'); setEst(p.estudiantes ? String(p.estudiantes) : '')
    setPrecio(String(dt.precio || cfg.planes?.[p.plan] || 0))
    setImpl(String(p.implementacion || 0)); setDesc(String(dt.descuento || 0)); setExa((p.adicionales || []).includes('exalumnos'))
    setDias(dt.dias || 30); setNotas(dt.notas ?? 'Valores en pesos colombianos.')
    setGuardada({ numero: p.numero, fecha: String(p.created_at).slice(0, 10) }); setMsg('')
    window.scrollTo(0, 0)
  }

  async function guardar() {
    if (!listo) { setMsg('Falta el colegio o el número de estudiantes.'); return }
    setG(true); setMsg('')
    try {
      let cid = colId
      if (!col) {
        cid = await rpc('c360_guardar_colegio', { p_c: { nombre: nc.nombre, ciudad: nc.ciudad, estudiantes: est, fuente: 'otro', plan: pl, proxima_accion: 'Hacer seguimiento a la cotización', proxima_fecha: sumarDias(hoyISO(), 3), contactos: nc.contacto ? [{ nombre: nc.contacto, cargo: nc.cargo, whatsapp: nc.whatsapp, correo: nc.correo, principal: true }] : [] } }, false)
      }
      const r = await rpc('c360_propuesta', { p_p: { colegio_id: cid, modelo, plan: pl, estudiantes: modelo === 'fijo' ? '' : String(estN || ''), mensual: modelo === 'familias' ? estN * precioN : mensual, implementacion: implN, adicionales: exa ? ['exalumnos'] : [], estado: 'enviada', detalle: { precio: precioN, descuento: descN, dias, notas } } })
      setGuardada({ numero: r.numero, fecha: hoyISO() })
      if (!col) { saltarCol.current = true; setColId(cid); setNc(nuevoColegio) }
      setMsg(`✓ Cotización C360-${r.numero} guardada en el CRM.`)
    } catch (e) { setMsg(e.message) } finally { setG(false) }
  }

  const textoWA = `Hola${para.contacto ? ' ' + para.contacto.split(' ')[0] : ''}, te comparto la cotización de Campus 360 para ${para.nombre}${guardada ? ` (C360-${guardada.numero})` : ''}:\n\n` +
    (modelo === 'familias' ? `• Plan ${plan(pl).l}: ${pesos(precioN)} por estudiante al mes, lo pagan las familias.\n` : `• Plan ${modelo === 'fijo' ? 'mensualidad fija' : plan(pl).l}: ${pesos(mensual)} al mes.\n`) +
    `• Implementación (una sola vez): ${pesos(implN)}\n\nIncluye usuarios ilimitados, implementación en 15 días, capacitación y soporte continuo. Válida hasta el ${fechaLarga(vence)}.\n\nEl equipo de Campus 360`

  const chip = on => on ? { background: NOCHE, color: '#fff' } : { background: '#fff', border: `1px solid ${LINE}` }
  return (
    <div className='grid lg:grid-cols-[380px_1fr] gap-5 items-start'>
      <style>{`@media print { @page { size: letter; margin: 10mm } .c360-noprint { display: none !important } body, main, .c360-fondo { background: #fff !important; padding: 0 !important; min-height: 0 !important } .hoja-cot { box-shadow: none !important; border: 0 !important; max-width: none !important } .hoja-cot * { -webkit-print-color-adjust: exact; print-color-adjust: exact } }`}</style>

      {/* Controles */}
      <div className='c360-noprint space-y-4 lg:sticky lg:top-4'>
        <div className='bg-white rounded-3xl p-4 space-y-3' style={{ border: `1px solid ${LINE}` }}>
          <label className='text-sm font-semibold block'>🏫 Colegio
            <select className='w-full mt-1' value={colId} onChange={e => setColId(e.target.value)}>
              <option value='nuevo'>➕ Colegio nuevo</option>
              {cs.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          {!col && <div className='grid grid-cols-2 gap-2'>
            {[['nombre', 'Nombre del colegio'], ['ciudad', 'Ciudad'], ['contacto', 'Contacto'], ['cargo', 'Cargo'], ['whatsapp', 'WhatsApp'], ['correo', 'Correo']].map(([k, l]) => <input key={k} className={k === 'nombre' ? 'col-span-2' : ''} placeholder={l} value={nc[k]} onChange={e => setNc({ ...nc, [k]: e.target.value })} />)}
          </div>}
          <div className='flex flex-wrap gap-2'>{[['estudiante', '👩‍🎓 Por estudiante'], ['fijo', '📅 Fija'], ['familias', '👨‍👩‍👧 Pagan familias']].map(([k, l]) => <button key={k} onClick={() => setModelo(k)} className='rounded-full px-3 py-1.5 text-sm font-semibold' style={chip(modelo === k)}>{l}</button>)}</div>
          {modelo !== 'fijo' && <div className='grid grid-cols-3 gap-2'>{PLANES.map(p => <button key={p.k} onClick={() => setPl(p.k)} className='rounded-2xl p-2 text-left' style={pl === p.k ? { background: ORBITA_SUAVE, border: `2px solid ${ORBITA}` } : { background: '#F4F7FB', border: '2px solid transparent' }}><b className='text-xs block'>{p.l}</b><span className='text-sm font-bold'>{pesos(cfg.planes?.[p.k])}</span></button>)}</div>}
          <div className='grid grid-cols-2 gap-2'>
            {modelo !== 'fijo' && <label className='text-xs font-semibold'>Estudiantes<input className='w-full mt-1' inputMode='numeric' value={est} onChange={e => setEst(e.target.value.replace(/\D/g, ''))} /></label>}
            {modelo !== 'fijo' && <label className='text-xs font-semibold'>Precio por estudiante<input className='w-full mt-1' inputMode='numeric' value={precio} onChange={e => setPrecio(e.target.value.replace(/\D/g, ''))} /></label>}
            <label className='text-xs font-semibold'>Implementación<input className='w-full mt-1' inputMode='numeric' value={impl} onChange={e => setImpl(e.target.value.replace(/\D/g, ''))} /></label>
            {modelo !== 'familias' && <label className='text-xs font-semibold'>Descuento %<input className='w-full mt-1' inputMode='numeric' value={desc} onChange={e => setDesc(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>}
          </div>
          {modelo !== 'familias' && <label className='text-sm flex items-center gap-2'><input type='checkbox' style={{ width: 'auto' }} checked={exa} onChange={e => setExa(e.target.checked)} /> Red de exalumnos (+{pesos(cfg.exalumnos)}/mes)</label>}
          <div className='flex items-center gap-2 text-sm'><span className='font-semibold'>Válida</span>{[15, 30, 60].map(d => <button key={d} onClick={() => setDias(d)} className='rounded-full px-3 py-1' style={chip(dias === d)}>{d} días</button>)}</div>
          <label className='text-xs font-semibold block'>Condiciones / notas<textarea rows={2} className='w-full mt-1' value={notas} onChange={e => setNotas(e.target.value)} placeholder='Ej.: Valores no incluyen IVA.' /></label>
        </div>

        <div className='grid grid-cols-2 gap-2'>
          <button disabled={g} onClick={guardar} className='rounded-2xl py-3 font-bold text-white col-span-2' style={{ background: NOCHE }}>{g ? 'Guardando…' : guardada ? '💾 Guardar como nueva versión' : '💾 Guardar en el CRM'}</button>
          <button onClick={() => window.print()} className='rounded-2xl py-3 font-bold text-white' style={{ background: PULSO }}>📄 PDF / Imprimir</button>
          {para.whatsapp ? <a href={linkWhatsApp(para.whatsapp, textoWA)} target='_blank' rel='noreferrer' className='rounded-2xl py-3 font-bold text-white text-center' style={{ background: '#1FA855' }}>💚 WhatsApp</a>
            : <button onClick={async () => { try { await navigator.clipboard.writeText(textoWA); setMsg('✓ Texto copiado.') } catch (e) {} }} className='rounded-2xl py-3 font-bold' style={{ background: '#fff', border: `1px solid ${LINE}` }}>📋 Copiar texto</button>}
        </div>
        {msg && <p className='text-sm font-semibold' style={{ color: msg.startsWith('✓') ? MENTA : '#9B1C1C' }}>{msg}</p>}

        {recientes.length > 0 && <div className='bg-white rounded-3xl p-4 space-y-2' style={{ border: `1px solid ${LINE}` }}>
          <b className='text-sm'>🕓 Cotizaciones recientes</b>
          {recientes.map(p => <button key={p.id} onClick={() => cargar(p)} className='w-full flex justify-between gap-2 text-left text-sm rounded-xl px-3 py-2' style={{ background: '#F4F7FB' }}>
            <span className='truncate'><b>C360-{p.numero}</b> · {p.colegio.nombre.replace(/^EJEMPLO · /, '')}</span><span className='whitespace-nowrap' style={{ color: ORBITA_TXT }}>{pesos(p.mensual)}</span>
          </button>)}
        </div>}
      </div>

      {/* Hoja de la cotización */}
      <Hoja {...{ para, modelo, pl, estN, precioN, base, extra, exa, descN, descuento, mensual, implN, fecha, vence, notas, numero: guardada?.numero }} cfg={cfg} />
    </div>
  )
}

function Hoja({ para, modelo, pl, estN, precioN, base, extra, exa, descN, descuento, mensual, implN, fecha, vence, notas, numero, cfg }) {
  const F = 'Sora, system-ui, sans-serif'
  const fila = (l, v, fuerte) => <tr><td style={{ padding: '10px 0', borderBottom: `1px solid ${LINE}`, color: fuerte ? NOCHE : INK_MUTED, fontWeight: fuerte ? 700 : 400 }}>{l}</td><td style={{ padding: '10px 0', borderBottom: `1px solid ${LINE}`, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{v}</td></tr>
  const nombrePlan = modelo === 'fijo' ? 'Mensualidad fija' : `Plan ${plan(pl).l}`
  return (
    <div className='hoja-cot bg-white rounded-3xl overflow-hidden shadow-sm w-full max-w-[820px] mx-auto' style={{ border: `1px solid ${LINE}`, color: NOCHE }}>
      <div style={{ background: NOCHE, color: '#fff', padding: '26px 30px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Simbolo size={46} /><div><div style={{ fontFamily: F, fontWeight: 800, fontSize: 24, lineHeight: 1 }}>Campus 360</div><div style={{ fontSize: 11, letterSpacing: 1.5, color: ORBITA, fontWeight: 700, marginTop: 5 }}>TODO TU COLEGIO EN UNA SOLA APP</div></div></div>
        <div style={{ textAlign: 'right' }}><div style={{ fontFamily: F, fontWeight: 800, fontSize: 22 }}>Cotización</div><div style={{ color: ORBITA, fontWeight: 700 }}>{numero ? `C360-${numero}` : 'Borrador'}</div></div>
      </div>
      <div style={{ padding: '26px 30px', display: 'grid', gap: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div><div style={{ fontSize: 11, fontWeight: 700, color: INK_MUTED, letterSpacing: 1 }}>PARA</div><div style={{ fontFamily: F, fontWeight: 800, fontSize: 20 }}>{para.nombre || 'Nombre del colegio'}</div><div style={{ color: INK_MUTED, fontSize: 14 }}>{[para.contacto, para.cargo, para.ciudad].filter(Boolean).join(' · ')}</div></div>
          <div style={{ textAlign: 'right', fontSize: 14 }}><div><span style={{ color: INK_MUTED }}>Fecha:</span> <b>{fechaLarga(fecha)}</b></div><div><span style={{ color: INK_MUTED }}>Válida hasta:</span> <b>{fechaLarga(vence)}</b></div></div>
        </div>

        <div style={{ background: NOCHE, color: '#fff', borderRadius: 20, padding: '20px 22px', display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 200 }}><div style={{ fontSize: 12, color: ORBITA, fontWeight: 700 }}>{modelo === 'familias' ? 'CADA FAMILIA PAGA' : 'INVERSIÓN MENSUAL'}</div><div style={{ fontFamily: F, fontWeight: 800, fontSize: 36, lineHeight: 1.1 }}>{pesos(modelo === 'familias' ? precioN : mensual)}<span style={{ fontSize: 15, fontWeight: 400 }}>{modelo === 'familias' ? ' por estudiante/mes' : ' /mes'}</span></div>{modelo === 'familias' && <div style={{ fontSize: 13, color: '#C9D6FF' }}>El colegio no paga mensualidad.</div>}</div>
          <div><div style={{ fontSize: 12, color: ORBITA, fontWeight: 700 }}>IMPLEMENTACIÓN</div><div style={{ fontFamily: F, fontWeight: 800, fontSize: 22 }}>{pesos(implN)}</div><div style={{ fontSize: 12, color: '#C9D6FF' }}>una sola vez</div></div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}><tbody>
          {modelo === 'estudiante' && fila(`${nombrePlan} · ${estN.toLocaleString('es-CO')} estudiantes × ${pesos(precioN)}`, pesos(base))}
          {modelo === 'fijo' && fila(nombrePlan, pesos(base))}
          {modelo === 'familias' && fila(`${nombrePlan} · ${pesos(precioN)} por estudiante al mes${estN ? ` (${estN.toLocaleString('es-CO')} estudiantes)` : ''}`, 'Pagan las familias')}
          {exa && modelo !== 'familias' && fila('Red de exalumnos', pesos(extra))}
          {descN > 0 && modelo !== 'familias' && fila(`Descuento ${descN}%`, `−${pesos(descuento)}`)}
          {modelo !== 'familias' && fila('Total mensual', pesos(mensual), true)}
          {fila('Implementación (una sola vez)', pesos(implN), modelo === 'familias')}
          {modelo !== 'familias' && fila('Total primer año', pesos(mensual * 12 + implN), true)}
        </tbody></table>

        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: INK_MUTED, letterSpacing: 1, marginBottom: 10 }}>{modelo === 'fijo' ? 'INCLUYE' : `QUÉ INCLUYE EL ${nombrePlan.toUpperCase()}`}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
            {(INCLUYE[modelo === 'fijo' ? (cfg.plan_defecto || 'seguro') : pl] || []).map(x => <div key={x} style={{ background: ORBITA_SUAVE, borderRadius: 12, padding: '10px 12px', fontSize: 14, fontWeight: 600 }}>{x}</div>)}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{SIEMPRE.map(x => <span key={x} style={{ border: `1px solid ${LINE}`, borderRadius: 999, padding: '6px 12px', fontSize: 13 }}>✓ {x}</span>)}</div>
        {notas && <div style={{ fontSize: 13, color: INK_MUTED, whiteSpace: 'pre-line' }}>{notas}</div>}
        <div style={{ borderTop: `1px solid ${LINE}`, paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <b style={{ fontFamily: F }}>El equipo de Campus 360</b><span style={{ fontSize: 12, color: INK_MUTED }}>Gracias por considerarnos para {para.nombre || 'su colegio'}.</span>
        </div>
      </div>
    </div>
  )
}
