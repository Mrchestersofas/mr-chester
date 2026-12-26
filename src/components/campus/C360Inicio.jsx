// Campus 360 · Inicio: cómo va la empresa hoy (leads, embudo, clientes, mensualidad) y qué hacer hoy
import { ETAPAS, ABIERTAS, FUENTES, NOCHE, ORBITA, ORBITA_TXT, PULSO, MENTA, ALERTA, INK_MUTED, LINE, etapa, fuente, valorEstimado, pesos, millones, hoyISO, fechaCorta, sumarDias } from '@/lib/campus'

export function Kpi({ i, n, t, c }) {
  return (
    <div className='bg-white rounded-2xl p-4' style={{ border: `1px solid ${LINE}` }}>
      <div className='text-2xl'>{i}</div>
      <div className='text-2xl font-bold mt-1' style={{ color: c || NOCHE, fontFamily: 'Sora, system-ui, sans-serif' }}>{n}</div>
      <div className='text-sm' style={{ color: INK_MUTED }}>{t}</div>
    </div>
  )
}

export default function C360Inicio({ datos, ir }) {
  const cs = datos.colegios || [], cfg = datos.config || {}, hoy = hoyISO()
  const abiertos = cs.filter(c => ABIERTAS.includes(c.etapa))
  const clientes = cs.filter(c => c.etapa === 'ganado')
  const nuevos7 = cs.filter(c => (Date.now() - new Date(c.created_at)) / 864e5 <= 7)
  const mrr = clientes.reduce((s, c) => s + valorEstimado(c, cfg), 0)
  const potencial = abiertos.reduce((s, c) => s + valorEstimado(c, cfg), 0)
  const cerrados = cs.filter(c => c.etapa === 'ganado' || c.etapa === 'perdido')
  const tasa = cerrados.length ? Math.round(clientes.length / cerrados.length * 100) : null
  const pendientes = abiertos.filter(c => c.proxima_fecha && c.proxima_fecha <= hoy).sort((a, b) => a.proxima_fecha.localeCompare(b.proxima_fecha))
  const manana = abiertos.filter(c => c.proxima_fecha === sumarDias(hoy, 1))
  const sinAccion = abiertos.filter(c => !c.proxima_fecha)
  const porEtapa = ABIERTAS.map(k => ({ e: etapa(k), n: cs.filter(c => c.etapa === k).length, v: cs.filter(c => c.etapa === k).reduce((s, c) => s + valorEstimado(c, cfg), 0) }))
  const maxN = Math.max(1, ...porEtapa.map(x => x.n))
  const porFuente = FUENTES.map(f => ({ f, n: cs.filter(c => c.fuente === f.k).length, g: cs.filter(c => c.fuente === f.k && c.etapa === 'ganado').length })).filter(x => x.n)
  const maxF = Math.max(1, ...porFuente.map(x => x.n))

  const Fila = ({ c, tarde }) => (
    <button onClick={() => ir('pipeline', c.id)} className='w-full flex items-center gap-3 rounded-2xl p-3 text-left' style={{ background: '#F4F7FB' }}>
      <span className='text-xl'>{etapa(c.etapa).i}</span>
      <span className='flex-1 min-w-0'><b className='text-sm block truncate'>{c.nombre}</b><span className='text-xs' style={{ color: INK_MUTED }}>{c.proxima_accion || 'Definir el siguiente paso'}</span></span>
      <span className='text-xs font-bold whitespace-nowrap' style={{ color: tarde ? ALERTA : ORBITA_TXT }}>{c.proxima_fecha === hoy ? 'Hoy' : tarde ? `Vencido ${fechaCorta(c.proxima_fecha)}` : fechaCorta(c.proxima_fecha)}</span>
    </button>
  )

  return (
    <div className='space-y-5'>
      <p className='text-base' style={{ color: INK_MUTED }}>Hola, <b style={{ color: NOCHE }}>{datos.yo.nombre.split(' ')[0]}</b>. Así va Campus 360.</p>
      <div className='grid grid-cols-2 md:grid-cols-5 gap-3'>
        <Kpi i='🆕' n={nuevos7.length} t='leads nuevos en 7 días' />
        <Kpi i='🎯' n={abiertos.length} t='colegios en proceso' />
        <Kpi i='💡' n={millones(potencial)} t='al mes si cerramos todo' c={ORBITA_TXT} />
        <Kpi i='🏫' n={clientes.length} t={clientes.length === 1 ? 'colegio cliente' : 'colegios clientes'} c={MENTA} />
        <Kpi i='💰' n={millones(mrr)} t={`al mes${tasa != null ? ` · cerramos el ${tasa}%` : ''}`} c={MENTA} />
      </div>

      <div className='grid md:grid-cols-2 gap-4 items-start'>
        <div className='bg-white rounded-3xl p-4 space-y-2' style={{ border: `1px solid ${LINE}` }}>
          <div className='flex justify-between items-center'><h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>🔔 Para hoy</h2><span className='text-xs font-bold rounded-full px-2 py-1' style={{ background: pendientes.length ? '#FDECEC' : '#E8F5EE', color: pendientes.length ? ALERTA : MENTA }}>{pendientes.length}</span></div>
          {pendientes.length ? pendientes.map(c => <Fila key={c.id} c={c} tarde={c.proxima_fecha < hoy} />) : <p className='text-sm' style={{ color: INK_MUTED }}>Nada vencido. 🎉</p>}
          {manana.length > 0 && <><p className='text-xs font-bold pt-2' style={{ color: INK_MUTED }}>MAÑANA</p>{manana.map(c => <Fila key={c.id} c={c} />)}</>}
          {sinAccion.length > 0 && <p className='text-xs pt-1' style={{ color: PULSO }}>⚠️ {sinAccion.length} {sinAccion.length === 1 ? 'colegio sin siguiente paso' : 'colegios sin siguiente paso'} definido.</p>}
        </div>

        <div className='bg-white rounded-3xl p-4 space-y-3' style={{ border: `1px solid ${LINE}` }}>
          <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>🔻 Embudo de ventas</h2>
          {porEtapa.map(({ e, n, v }) => (
            <button key={e.k} onClick={() => ir('pipeline')} className='w-full text-left space-y-1'>
              <div className='flex justify-between text-sm'><span>{e.i} {e.l}</span><span style={{ color: INK_MUTED }}><b style={{ color: NOCHE }}>{n}</b> · {millones(v)}/mes</span></div>
              <div className='h-3 rounded-full' style={{ background: '#EEF2F8' }}><div className='h-full rounded-full' style={{ width: `${Math.max(n ? 6 : 0, n / maxN * 100)}%`, background: e.c }} /></div>
            </button>
          ))}
        </div>
      </div>

      <div className='grid md:grid-cols-2 gap-4 items-start'>
        <div className='bg-white rounded-3xl p-4 space-y-3' style={{ border: `1px solid ${LINE}` }}>
          <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>🧲 De dónde llegan</h2>
          {porFuente.length ? porFuente.map(({ f, n, g }) => (
            <div key={f.k} className='space-y-1'>
              <div className='flex justify-between text-sm'><span>{f.i} {f.l}</span><span style={{ color: INK_MUTED }}><b style={{ color: NOCHE }}>{n}</b>{g ? ` · ${g} ${g === 1 ? 'cliente' : 'clientes'}` : ''}</span></div>
              <div className='h-3 rounded-full' style={{ background: '#EEF2F8' }}><div className='h-full rounded-full' style={{ width: `${n / maxF * 100}%`, background: ORBITA }} /></div>
            </div>
          )) : <p className='text-sm' style={{ color: INK_MUTED }}>Aún no hay leads.</p>}
        </div>
        <div className='rounded-3xl p-5 space-y-3' style={{ background: NOCHE, color: '#fff' }}>
          <h2 className='font-bold text-lg' style={{ fontFamily: 'Sora, system-ui, sans-serif' }}>⚡ Atajos</h2>
          <div className='grid grid-cols-2 gap-2'>
            {[['🧲', 'Agregar un colegio', 'prospeccion'], ['🎯', 'Ver el CRM', 'pipeline'], ['🧾', 'Hacer una cotización', 'cotizador'], ['💼', 'Plantillas LinkedIn', 'prospeccion']].map(([i, t, k]) => (
              <button key={t} onClick={() => ir(k)} className='rounded-2xl p-3 text-left font-semibold text-sm' style={{ background: 'rgba(255,255,255,.1)' }}><span className='text-xl block'>{i}</span>{t}</button>
            ))}
          </div>
          <p className='text-xs' style={{ color: ORBITA }}>Los colegios que llenan el formulario de la página web llegan solos al CRM y te avisan por correo.</p>
        </div>
      </div>
    </div>
  )
}
