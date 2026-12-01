import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { num, haceTexto, diasDesde } from '@/lib/seccionesMaterial'

/* 📋 Mi inventario (taller): el responsable de cada sección ve lo que tiene,
   lo cuenta cada viernes y avisa con "Se me está acabando". */

export default function Inventario({ cred }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [contando, setContando] = useState(false)

  async function cargar() {
    const { data, error: e } = await supabase.rpc('taller_inventario', { p_usuario: cred.u, p_clave: cred.k })
    if (e) { setError('No se pudo cargar: ' + e.message); return }
    setDatos(data); setError(null)
  }
  useEffect(() => { cargar() }, [])

  if (error) return <p className='rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>{error}</p>
  if (!datos) return <p className='text-gray-500'>Cargando…</p>
  if (!datos.secciones.length) return <p className='card text-center text-gray-500 py-6'>No tienes materiales a cargo todavía.</p>

  const todos = datos.secciones.flatMap(s => s.insumos)
  const sinContar = todos.filter(i => { const d = diasDesde(i.contado_at); return d === null || d >= 6 }).length
  const viernes = [5, 6].includes(new Date(Date.now() - 5 * 3600e3).getUTCDay())

  if (contando) return <Contar secciones={datos.secciones} cred={cred} cerrar={() => setContando(false)} listo={() => { setContando(false); cargar() }} />

  return (
    <div className='space-y-4'>
      {sinContar > 0 && (
        <div className={`rounded-xl p-3 text-sm ${viernes ? 'bg-amber-100 border border-amber-300' : 'bg-white border border-gray-200'}`}>
          {viernes ? <b>📋 Hoy toca contar tu inventario.</b> : <b>📋 Cuenta tu inventario cada viernes.</b>}
          <div className='text-gray-600'>{sinContar} material(es) sin contar esta semana.</div>
        </div>
      )}
      <button className='w-full rounded-xl py-3 font-bold text-white' style={{ background: '#1a1a1a' }} onClick={() => setContando(true)}>📋 Contar mi inventario</button>

      {datos.secciones.map(s => (
        <section key={s.key} className='card space-y-1'>
          <h2 className='text-base font-bold mb-1'>{s.emoji} {s.nombre}</h2>
          {s.insumos.length === 0 && <p className='text-sm text-gray-500'>Sin materiales asignados.</p>}
          {s.insumos.map(i => <Fila key={i.id} i={i} cred={cred} listo={cargar} />)}
        </section>
      ))}
    </div>
  )
}

function Fila({ i, cred, listo }) {
  const [ocupado, setOcupado] = useState(false)
  async function avisar() {
    const nota = window.prompt(`¿Cuánto te queda de ${i.nombre}? (opcional)`, '')
    if (nota === null) return
    setOcupado(true)
    const { error } = await supabase.rpc('taller_solicitar', { p_usuario: cred.u, p_clave: cred.k, p_insumo: i.id, p_nota: nota || null })
    setOcupado(false)
    if (error) { alert('No se pudo avisar: ' + error.message); return }
    listo()
  }
  return (
    <div className='flex items-center justify-between gap-2 py-2 border-b border-gray-100 last:border-0'>
      <div className='min-w-0'>
        <div className='font-semibold'>{i.nombre}</div>
        <div className='text-xs text-gray-500'>Contado {haceTexto(i.contado_at)}</div>
      </div>
      <div className='text-right shrink-0'>
        <div className='text-lg font-bold leading-tight'>{num(i.stock)} <span className='text-xs font-normal text-gray-500'>{i.unidad}</span></div>
        {i.pedido
          ? <span className='text-xs font-semibold text-green-700'>✓ Ya avisaste</span>
          : <button className='text-xs font-semibold text-amber-700 underline disabled:opacity-50' disabled={ocupado} onClick={avisar}>🙋 Se me está acabando</button>}
      </div>
    </div>
  )
}

function Contar({ secciones, cred, cerrar, listo }) {
  const [cant, setCant] = useState({})
  const [ocupado, setOcupado] = useState(false)
  const llenos = Object.values(cant).filter(v => v !== '').length

  async function guardar() {
    const items = Object.entries(cant).filter(([, v]) => v !== '').map(([id, v]) => ({ id, cantidad: Number(String(v).replace(',', '.')) }))
    if (!items.length) { alert('Escribe al menos una cantidad.'); return }
    setOcupado(true)
    const { error } = await supabase.rpc('taller_contar', { p_usuario: cred.u, p_clave: cred.k, p_items: items })
    setOcupado(false)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    listo()
  }

  return (
    <div className='space-y-4'>
      <div className='rounded-xl bg-white border border-gray-200 p-3 text-sm'>
        <b>📋 Cuenta lo que hay físicamente</b> y escribe el número. Lo que no cuentes queda igual.
      </div>
      {secciones.map(s => (
        <section key={s.key} className='card space-y-2'>
          <h2 className='text-base font-bold'>{s.emoji} {s.nombre}</h2>
          {s.insumos.map(i => (
            <div key={i.id} className='flex items-center justify-between gap-3'>
              <div className='min-w-0'>
                <div className='font-semibold'>{i.nombre}</div>
                <div className='text-xs text-gray-500'>Antes: {num(i.stock)} {i.unidad}</div>
              </div>
              <div className='flex items-center gap-1 shrink-0'>
                <input inputMode='decimal' aria-label={`Cantidad de ${i.nombre}`} value={cant[i.id] ?? ''} placeholder='—'
                  onChange={e => setCant({ ...cant, [i.id]: e.target.value.replace(/[^\d.,]/g, '') })}
                  className='text-center text-lg font-bold' style={{ width: 80, padding: '8px 4px' }} />
                <span className='text-xs text-gray-500 w-12'>{i.unidad}</span>
              </div>
            </div>
          ))}
        </section>
      ))}
      <div className='flex gap-2 sticky bottom-3'>
        <button className='flex-1 rounded-xl py-3 font-bold text-white bg-green-700 disabled:opacity-50' disabled={ocupado || !llenos} onClick={guardar}>
          {ocupado ? 'Guardando…' : `Guardar conteo${llenos ? ` (${llenos})` : ''}`}
        </button>
        <button className='btn bg-white' onClick={cerrar}>Cancelar</button>
      </div>
    </div>
  )
}
