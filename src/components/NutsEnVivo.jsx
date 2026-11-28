import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

/* Mr. Nuts en vivo: ventas de hoy y del mes de la tienda de nueces, para el dashboard y el TV de Mr. Chester.
   Los datos salen de la función nuts_resumen_erp (solo administradores del ERP). Se actualiza cada 30 s
   y cuando entra una venta nueva sale el aviso 🥜. tv = versión grande y oscura. */

const pesos = n => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
const hora = ts => new Date(ts).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })
const corto = n => String(n || '').trim().split(/\s+/)[0]
const MEDIO = { Efectivo: '💵', Datáfono: '💳', Transferencia: '📲', Rappi: '🛵', Otro: '•' }
const DORADO = '#E8A23A', CAFE = '#663D1F'

export default function NutsEnVivo({ tv = false, onVenta = null }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [fiesta, setFiesta] = useState(null)
  const vistos = useRef(null)

  async function cargar() {
    const { data, error: e } = await supabase.rpc('nuts_resumen_erp')
    if (e) { setError(e.message.includes('permiso') ? 'Tu usuario no tiene acceso a las ventas de Mr. Nuts.' : e.message); return }
    const ids = new Set((data.ultimas || []).map(v => v.id))
    if (vistos.current) {
      const nuevas = (data.ultimas || []).filter(v => !vistos.current.has(v.id))
      if (nuevas.length) {
        setFiesta({ total: nuevas.reduce((a, v) => a + Number(v.total || 0), 0), cliente: corto(nuevas[0].cliente), item: nuevas[0].items?.[0]?.nombre, n: nuevas.length })
        if (onVenta) onVenta()
      }
    }
    vistos.current = ids
    setD(data); setError(null)
  }
  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 30000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!fiesta) return
    const t = setTimeout(() => setFiesta(null), 12000)
    return () => clearTimeout(t)
  }, [fiesta])

  if (error) return <div className={tv ? 'text-lg text-red-400 mb-4' : 'card text-sm text-red-700 mb-4'}>Mr. Nuts: {error}</div>
  if (!d) return <div className={tv ? 'text-gray-400 text-2xl mb-4' : 'card text-gray-400 mb-4'}>Cargando Mr. Nuts…</div>

  const C = tv
    ? { fondo: '#0b0b0f', tarjeta: '#1c1611', borde: '#3a2c1f', texto: '#f5f5f5', suave: '#b8a48f' }
    : { fondo: '#ffffff', tarjeta: '#FBF4EA', borde: '#EADFCF', texto: '#2B1A0E', suave: '#8A6F5A' }
  const vHoy = Number(d.hoy?.total || 0), vAyer = Number(d.ayer || 0)
  const dif = vAyer ? Math.round((vHoy - vAyer) / vAyer * 100) : null
  const medios = Object.entries(d.por_medio || {}).sort((a, b) => b[1] - a[1])
  const resumenItems = items => (items || []).map(i => `${i.cant > 1 ? i.cant + '× ' : ''}${String(i.nombre).split(' · ')[0]}${String(i.nombre).includes('cono') ? ' cono' : String(i.nombre).includes('tarro') ? ' tarro' : ''}`).join(', ')

  return (
    <div className={`relative ${tv ? 'mb-4 pb-4 border-b border-gray-800' : 'card mb-4'}`} style={{ background: C.fondo, color: C.texto }}>
      {fiesta && (
        <div className='absolute inset-0 z-20 flex items-center justify-center rounded-xl' style={{ background: tv ? 'rgba(11,11,15,.88)' : 'rgba(255,255,255,.9)' }} onClick={() => setFiesta(null)}>
          <div className='venta-pop text-center rounded-2xl px-8 py-5' style={{ background: `linear-gradient(135deg, ${DORADO}, #f7c873)`, color: CAFE }}>
            <div className={tv ? 'text-4xl' : 'text-2xl'}>🥜 ¡Venta Mr. Nuts!</div>
            <div className={`${tv ? 'text-7xl' : 'text-5xl'} font-extrabold tabular-nums my-1`}>{pesos(fiesta.total)}</div>
            <div className={tv ? 'text-2xl' : 'text-base'}>{[fiesta.cliente, fiesta.item].filter(Boolean).join(' · ')}{fiesta.n > 1 ? ` y ${fiesta.n - 1} más` : ''}</div>
          </div>
        </div>
      )}

      <div className={`flex items-center justify-between ${tv ? 'mb-3' : 'mb-3'}`}>
        <div className='flex items-center gap-2'>
          <img src='/nuts-ardilla.jpg' alt='' style={{ width: tv ? 34 : 26, height: tv ? 44 : 34, objectFit: 'cover', borderRadius: 6 }} />
          <div className={`${tv ? 'text-sm' : 'text-xs'} font-semibold uppercase tracking-widest`} style={{ color: tv ? DORADO : CAFE }}>Mr. Nuts en vivo</div>
        </div>
        <a href='/nuts' className={`${tv ? 'text-sm' : 'text-xs'} underline`} style={{ color: C.suave }}>Abrir Mr. Nuts ›</a>
      </div>

      <div className={`grid gap-3 ${tv ? 'grid-cols-12' : 'grid-cols-2 md:grid-cols-12'}`}>
        <div className={`rounded-xl ${tv ? 'p-3 col-span-4' : 'p-4 col-span-2 md:col-span-4'}`} style={{ background: C.tarjeta, border: `1px solid ${C.borde}` }}>
          <div className={`${tv ? 'text-base' : 'text-xs'} uppercase tracking-wide`} style={{ color: C.suave }}>Vendido hoy</div>
          <div className={`${tv ? 'text-5xl' : 'text-4xl'} font-extrabold tabular-nums leading-tight`} style={{ color: tv ? DORADO : CAFE }}>{pesos(vHoy)}</div>
          <div className={`${tv ? 'text-base' : 'text-xs'} mt-1`} style={{ color: C.suave }}>
            {d.hoy?.ventas || 0} venta{Number(d.hoy?.ventas) === 1 ? '' : 's'}
            {dif !== null && <> · <b style={{ color: dif >= 0 ? '#22c55e' : '#f59e0b' }}>{dif >= 0 ? '▲' : '▼'} {Math.abs(dif)}%</b> vs ayer</>}
          </div>
          {medios.length > 0 && (
            <div className='flex flex-wrap gap-1.5 mt-2'>
              {medios.map(([m, v]) => <span key={m} className={`${tv ? 'text-sm px-2.5 py-1' : 'text-[11px] px-2 py-0.5'} rounded-full font-semibold`} style={{ background: DORADO + '22', border: `1px solid ${DORADO}66` }}>{MEDIO[m] || '•'} {m} {pesos(v)}</span>)}
            </div>
          )}
        </div>

        <div className={`rounded-xl ${tv ? 'p-3 col-span-3' : 'p-4 col-span-1 md:col-span-3'}`} style={{ background: C.tarjeta, border: `1px solid ${C.borde}` }}>
          <div className={`${tv ? 'text-base' : 'text-xs'} uppercase tracking-wide`} style={{ color: C.suave }}>Mes</div>
          <div className={`${tv ? 'text-5xl' : 'text-3xl'} font-extrabold tabular-nums leading-tight`}>{pesos(d.mes?.total)}</div>
          <div className={`${tv ? 'text-base' : 'text-xs'} mt-1`} style={{ color: C.suave }}>{d.mes?.ventas || 0} ventas</div>
        </div>

        <div className={`rounded-xl ${tv ? 'p-3 col-span-5' : 'p-4 col-span-1 md:col-span-5'}`} style={{ background: C.tarjeta, border: `1px solid ${C.borde}` }}>
          <div className={`${tv ? 'text-base' : 'text-xs'} uppercase tracking-wide mb-1`} style={{ color: C.suave }}>🏆 Lo más vendido del mes</div>
          {(d.top || []).length === 0 ? <p className={tv ? 'text-lg' : 'text-sm'} style={{ color: C.suave }}>Todavía sin ventas este mes.</p> : d.top.map((t, i) => (
            <div key={t.nombre} className={`flex justify-between gap-2 ${tv ? 'text-xl py-0.5' : 'text-sm'}`}>
              <span className='truncate'>{['🥇', '🥈', '🥉'][i]} {t.nombre}</span><b className='tabular-nums'>{t.cant}</b>
            </div>
          ))}
        </div>
      </div>

      <div className='mt-3'>
        {(d.ultimas || []).length === 0 ? <p className={tv ? 'text-lg' : 'text-sm'} style={{ color: C.suave }}>Todavía no hay ventas hoy en la tienda. 🐿️</p> : (
          <div className={`flex flex-wrap ${tv ? 'gap-3' : 'gap-2'}`}>
            {d.ultimas.slice(0, tv ? 8 : 6).map(v => (
              <div key={v.id} className={`rounded-full border ${tv ? 'px-4 py-2 text-base' : 'px-3 py-1 text-xs'}`} style={{ borderColor: C.borde, background: C.tarjeta }}>
                <span style={{ color: C.suave }}>{hora(v.hora)}</span>{v.cliente ? <> · <b>{corto(v.cliente)}</b></> : ''} · {resumenItems(v.items)} · <b style={{ color: '#22c55e' }}>{pesos(v.total)}</b> <span style={{ color: C.suave }}>{MEDIO[v.medio] || ''}</span>{v.bono ? ' 📸' : ''}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
