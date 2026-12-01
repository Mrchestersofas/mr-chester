import { useState } from 'react'
import { VERDE, ROJO, pesos, hora, Tarjeta, Cifra, Boton } from '@/lib/gunter'

/* Caja del día: cuánto se vendió hoy por medio de pago y el cierre de caja
   (se cuenta el efectivo y el sistema dice si cuadra con lo vendido en efectivo). */

const IC = { Efectivo: '💵', Datáfono: '💳', Nequi: '📱', Transferencia: '📲', Rappi: '🛵', Otro: '•' }

export default function GunCaja({ datos, rpc }) {
  const h = datos.hoy
  const [contado, setContado] = useState('')
  const [nota, setNota] = useState('')
  const [msg, setMsg] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const efectivo = Number(h.por_medio?.Efectivo || 0)
  const ventasHoy = datos.ultimas_ventas.filter(v => !v.anulada && new Date(v.fecha) >= new Date(new Date().toDateString()))
  const dif = contado === '' ? null : Number(contado) - efectivo

  async function cerrar() {
    setOcupado(true); setMsg(null)
    try {
      const r = await rpc('gun_cierre', { p_contado: Number(contado || 0), p_nota: nota })
      setMsg({ ok: true, t: r.diferencia === 0 ? '✓ Caja cerrada. ¡Cuadra perfecto!' : `✓ Caja cerrada. Diferencia: ${pesos(r.diferencia)}` })
      setContado(''); setNota('')
    } catch (e) { setMsg({ ok: false, t: e.message }) }
    setOcupado(false)
  }

  return (
    <div className='space-y-4'>
      <div className='grid grid-cols-2 gap-3'>
        <Cifra t='Vendido hoy' v={pesos(h.total)} s={`${h.ventas} ventas`} />
        <Cifra t='Ticket promedio' v={pesos(h.ventas ? h.total / h.ventas : 0)} color={ROJO} />
      </div>
      <Tarjeta>
        <h2 className='font-bold mb-2'>Por medio de pago</h2>
        {Object.keys(h.por_medio || {}).length === 0 ? <p className='text-sm text-gray-500'>Todavía no hay ventas hoy.</p> :
          Object.entries(h.por_medio).sort((a, b) => b[1] - a[1]).map(([m, t]) => <div key={m} className='flex justify-between py-1.5 border-b last:border-0'><span>{IC[m] || '•'} {m}</span><b>{pesos(t)}</b></div>)}
      </Tarjeta>

      <Tarjeta className='space-y-3'>
        <h2 className='font-bold'>🔒 Cierre de caja</h2>
        {h.cierre && <p className='text-sm rounded-xl p-2' style={{ background: '#E5F3E8', color: '#1E6B35' }}>Ya se cerró hoy a las {hora(h.cierre.created_at)} ({h.cierre.usuario}): contado {pesos(h.cierre.contado)}, diferencia {pesos(h.cierre.diferencia)}. Puedes volver a cerrar si hubo más ventas.</p>}
        <p className='text-sm text-gray-600'>Cuenta el efectivo que hay en la caja (sin la base) y escríbelo. En efectivo se vendió <b>{pesos(efectivo)}</b>.</p>
        <input inputMode='numeric' value={contado} onChange={e => setContado(e.target.value.replace(/\D/g, ''))} placeholder='Efectivo contado' className='w-full' style={{ fontSize: 20, padding: 12 }} />
        {dif !== null && <p className='font-bold text-lg' style={{ color: dif === 0 ? '#1E6B35' : ROJO }}>{dif === 0 ? '✓ Cuadra' : dif > 0 ? `Sobran ${pesos(dif)}` : `Faltan ${pesos(-dif)}`}</p>}
        <input value={nota} onChange={e => setNota(e.target.value)} placeholder='Nota (opcional)' className='w-full' />
        <Boton className='w-full' disabled={ocupado || contado === ''} onClick={cerrar}>Cerrar caja</Boton>
        {msg && <p className='text-sm font-semibold' style={{ color: msg.ok ? '#1E6B35' : '#9B1C1C' }}>{msg.t}</p>}
      </Tarjeta>

      <Tarjeta>
        <h2 className='font-bold mb-2'>Ventas de hoy</h2>
        {ventasHoy.length === 0 ? <p className='text-sm text-gray-500'>Sin ventas todavía.</p> : ventasHoy.map(v => (
          <div key={v.id} className='flex justify-between gap-3 text-sm border-b py-2'>
            <div className='min-w-0'><div className='truncate'>{v.items.map(x => `${x.cant} ${x.nombre}`).join(', ')}</div><div className='text-xs text-gray-500'>{hora(v.fecha)} · {IC[v.medio]} {v.medio} · {v.usuario}</div></div>
            <b style={{ color: VERDE }}>{pesos(v.total)}</b>
          </div>
        ))}
      </Tarjeta>
    </div>
  )
}
