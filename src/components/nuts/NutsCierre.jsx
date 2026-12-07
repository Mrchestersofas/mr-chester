import { useState } from 'react'
import { CARAMELO, pesos, Modal } from '@/lib/nuts'

/* Cierre de caja de la tienda: la vendedora cuenta lo que hay (efectivo sin la base, total del datáfono,
   transferencias recibidas) y el sistema lo compara con las ventas del día por medio de pago.
   Al guardar, a Joseph le llega una notificación con el total y si cuadró, faltó o sobró.
   Rappi no se cuenta: lo paga Rappi después. */

const CONTAR = [
  ['Efectivo', '💵', 'Cuenta los billetes y monedas SIN la base'],
  ['Datáfono', '💳', 'El total del cierre del datáfono'],
  ['Transferencia', '📲', 'Lo que llegó por Nequi / banco hoy'],
]
const hora = iso => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })
export const estado = d => d === 0 ? { t: 'Cuadra ✓', c: '#1F6B3F', bg: '#EAF5EE' } : d < 0 ? { t: 'Falta ' + pesos(-d), c: '#9B1C1C', bg: '#FDECEC' } : { t: 'Sobra ' + pesos(d), c: '#8A5300', bg: '#FFF4DB' }

export function BotonCierre({ datos, rpc }) {
  const [abierto, setAbierto] = useState(false)
  const c = datos.cierre_hoy
  const e = c && estado(Number(c.diferencia))
  return <>
    <button onClick={() => setAbierto(true)} className='w-full rounded-2xl px-4 py-3 shadow-sm flex items-center justify-between gap-3 font-semibold'
      style={c ? { background: e.bg, color: e.c } : { background: '#fff', color: CARAMELO, border: `2px dashed ${CARAMELO}` }}>
      <span>🧾 {c ? `Cierre hecho ${hora(c.created_at)} · ${e.t}` : 'Cierre de caja'}</span>
      <span className='text-sm'>{c ? 'Rehacer' : 'Hacer cierre →'}</span>
    </button>
    {abierto && <Cierre datos={datos} rpc={rpc} cerrar={() => setAbierto(false)} />}
  </>
}

function Cierre({ datos, rpc, cerrar }) {
  const sis = datos.hoy.por_medio || {}
  const [v, setV] = useState({ Efectivo: '', Datáfono: '', Transferencia: '' })
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [err, setErr] = useState(null)
  const [hecho, setHecho] = useState(null)
  const num = k => Number(v[k] || 0)
  const dif = k => num(k) - Number(sis[k] || 0)
  const total = CONTAR.reduce((a, [k]) => a + dif(k), 0)
  const lleno = CONTAR.every(([k]) => v[k] !== '' || !Number(sis[k] || 0))
  const e = estado(total)

  async function guardar() {
    setOcupado(true); setErr(null)
    try { setHecho(await rpc('nuts_cierre', { p_efectivo: num('Efectivo'), p_datafono: num('Datáfono'), p_transferencia: num('Transferencia'), p_nota: nota })) }
    catch (x) { setErr(x.message) }
    setOcupado(false)
  }

  if (hecho) {
    const h = estado(Number(hecho.diferencia))
    return <Modal titulo='Cierre de caja' cerrar={cerrar}>
      <div className='rounded-2xl p-5 text-center' style={{ background: h.bg, color: h.c }}>
        <div className='text-4xl'>{Number(hecho.diferencia) === 0 ? '🎉' : '📝'}</div>
        <div className='text-2xl font-bold mt-1'>{h.t}</div>
        <div className='text-sm mt-1'>{pesos(hecho.total)} en {hecho.ventas} ventas · le llegó el aviso a Joseph</div>
      </div>
      <button onClick={cerrar} className='w-full rounded-xl py-3 font-bold text-white' style={{ background: CARAMELO }}>Listo</button>
    </Modal>
  }

  return (
    <Modal titulo='🧾 Cierre de caja' cerrar={cerrar}>
      <div className='rounded-xl p-3 flex justify-between' style={{ background: '#FBF4EA' }}>
        <span className='text-sm'>Vendido hoy · {datos.hoy.ventas} ventas</span><b>{pesos(datos.hoy.total)}</b>
      </div>
      {CONTAR.map(([k, ic, ayuda]) => {
        const s = Number(sis[k] || 0), d = dif(k), x = estado(d)
        return (
          <div key={k} className='rounded-xl border p-3 space-y-2' style={{ borderColor: '#EADFCF' }}>
            <div className='flex justify-between items-baseline'><b>{ic} {k}</b><span className='text-xs text-gray-500'>Sistema: <b>{pesos(s)}</b></span></div>
            <input type='number' inputMode='numeric' min='0' placeholder='¿Cuánto hay?' value={v[k]} onChange={ev => setV(o => ({ ...o, [k]: ev.target.value }))}
              className='w-full' style={{ fontSize: 20, padding: 10 }} />
            <div className='flex justify-between text-xs'><span className='text-gray-500'>{ayuda}</span>{v[k] !== '' && <b style={{ color: x.c }}>{x.t}</b>}</div>
          </div>
        )
      })}
      {Number(sis.Rappi || 0) > 0 && <div className='text-xs text-gray-500'>🛵 Rappi: {pesos(sis.Rappi)} (no se cuenta, lo paga Rappi)</div>}
      {lleno && <div className='rounded-xl p-3 text-center font-bold text-lg' style={{ background: e.bg, color: e.c }}>{e.t}</div>}
      {lleno && total !== 0 && <label className='block text-sm font-semibold'>¿Por qué no cuadra?
        <textarea value={nota} onChange={ev => setNota(ev.target.value)} rows={2} className='w-full mt-1' style={{ fontSize: 16, padding: 10 }} placeholder='Ej: le di vueltas de más a un cliente' /></label>}
      <button disabled={ocupado || !lleno} onClick={guardar} className='w-full rounded-xl py-3 font-bold text-white disabled:opacity-40' style={{ background: CARAMELO }}>Guardar cierre</button>
      {err && <p className='text-sm' style={{ color: '#9B1C1C' }}>{err}</p>}
    </Modal>
  )
}
