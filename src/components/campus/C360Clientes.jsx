// Campus 360 · Clientes: colegios que ya firmaron, cuánto pagan al mes y cómo va su implementación
import { useState } from 'react'
import { Kpi } from './C360Inicio'
import { NOCHE, ORBITA, MENTA, INK_MUTED, LINE, PASOS_IMPL, plan, valorEstimado, pesos, millones, fechaCorta, linkWhatsApp } from '@/lib/campus'

export default function C360Clientes({ datos, rpc, ir }) {
  const cfg = datos.config || {}
  const clientes = (datos.colegios || []).filter(c => c.etapa === 'ganado')
  const [g, setG] = useState(null)
  const mrr = clientes.reduce((s, c) => s + valorEstimado(c, cfg), 0)
  const listos = clientes.filter(c => PASOS_IMPL.every(([k]) => c.impl?.[k])).length
  const est = clientes.reduce((s, c) => s + (c.estudiantes || 0), 0)

  async function marcar(c, k) {
    setG(c.id + k)
    try { await rpc('c360_guardar_colegio', { p_c: { ...c, estudiantes: c.estudiantes ?? '', valor_mensual: c.valor_mensual ?? '', impl: { ...(c.impl || {}), [k]: !c.impl?.[k] } } }) } finally { setG(null) }
  }

  return (
    <div className='space-y-5'>
      <div className='grid grid-cols-2 md:grid-cols-4 gap-3'>
        <Kpi i='🏫' n={clientes.length} t='colegios clientes' c={MENTA} />
        <Kpi i='💰' n={millones(mrr)} t='ingreso mensual' c={MENTA} />
        <Kpi i='📈' n={millones(mrr * 12)} t='al año' />
        <Kpi i='👩‍🎓' n={est.toLocaleString('es-CO')} t={`estudiantes · ${listos} ${listos === 1 ? 'colegio en marcha' : 'colegios en marcha'}`} />
      </div>
      {!clientes.length && <div className='rounded-3xl p-8 text-center bg-white' style={{ border: `1px solid ${LINE}` }}><div className='text-5xl'>🏫</div><p className='mt-2' style={{ color: INK_MUTED }}>Cuando marques un colegio como “¡Es cliente!” aparece aquí con su lista de implementación.</p></div>}
      <div className='grid md:grid-cols-2 gap-4 items-start'>
        {clientes.map(c => {
          const hechos = PASOS_IMPL.filter(([k]) => c.impl?.[k]).length
          const k = c.contactos?.[0]
          return (
            <div key={c.id} className='bg-white rounded-3xl p-4 space-y-3' style={{ border: `1px solid ${LINE}` }}>
              <div className='flex gap-3 items-start'>
                <div className='flex-1'><button onClick={() => ir('pipeline', c.id)} className='font-bold text-left'>{c.nombre}</button><div className='text-xs' style={{ color: INK_MUTED }}>{c.ciudad || '—'} · {plan(c.plan).l} · cliente desde {fechaCorta(c.cliente_desde || c.actualizado)}</div></div>
                <div className='text-right'><div className='font-bold' style={{ color: MENTA, fontFamily: 'Sora, system-ui, sans-serif' }}>{pesos(valorEstimado(c, cfg))}</div><div className='text-xs' style={{ color: INK_MUTED }}>al mes</div></div>
              </div>
              <div>
                <div className='flex justify-between text-xs mb-1'><b>Implementación</b><span style={{ color: INK_MUTED }}>{hechos} de {PASOS_IMPL.length}</span></div>
                <div className='h-2.5 rounded-full' style={{ background: '#EEF2F8' }}><div className='h-full rounded-full' style={{ width: `${hechos / PASOS_IMPL.length * 100}%`, background: hechos === PASOS_IMPL.length ? MENTA : ORBITA }} /></div>
              </div>
              <div className='space-y-1'>
                {PASOS_IMPL.map(([key, l]) => (
                  <button key={key} disabled={g === c.id + key} onClick={() => marcar(c, key)} className='w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-left' style={{ background: c.impl?.[key] ? '#E8F5EE' : '#F4F7FB' }}>
                    <span className='w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold flex-none' style={c.impl?.[key] ? { background: MENTA, color: '#fff' } : { border: `2px solid ${LINE}`, background: '#fff' }}>{c.impl?.[key] ? '✓' : ''}</span>
                    <span style={c.impl?.[key] ? { color: INK_MUTED } : {}}>{l}</span>
                  </button>
                ))}
              </div>
              {k && <div className='flex gap-2 text-sm'>{k.whatsapp && <a href={linkWhatsApp(k.whatsapp)} target='_blank' rel='noreferrer' className='rounded-xl px-3 py-2 font-semibold text-white' style={{ background: '#1FA855' }}>💚 {k.nombre.split(' ')[0]}</a>}{k.correo && <a href={`mailto:${k.correo}`} className='rounded-xl px-3 py-2 font-semibold' style={{ background: '#F4F7FB' }}>✉️ Correo</a>}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
