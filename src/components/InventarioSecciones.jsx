import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { SECCIONES_MAT, num, haceTexto, semaforo, nombreSeccion } from '@/lib/seccionesMaterial'

/* 📦 Inventario por sección (Compras): cada sección tiene un responsable que recibe,
   cuenta cada viernes y avisa cuando algo se acaba. Aquí el dueño ve todo con un semáforo. */

const COLOR = { verde: '#15803d', amarillo: '#b45309', rojo: '#b91c1c' }
const FONDO = { verde: '#f0fdf4', amarillo: '#fffbeb', rojo: '#fef2f2' }

export default function InventarioSecciones() {
  const [secs, setSecs] = useState(null)
  const [personas, setPersonas] = useState([])
  const [error, setError] = useState(null)
  const [abierta, setAbierta] = useState(null)
  const [verPersonas, setVerPersonas] = useState(false)

  async function cargar() {
    const [a, b] = await Promise.all([supabase.rpc('compra_inventario'), supabase.rpc('taller_personas')])
    if (a.error) { setError(a.error.message); setSecs([]); return }
    setSecs(a.data || []); setPersonas(b.data || []); setError(null)
  }
  useEffect(() => { cargar() }, [])

  if (error) return <p className='rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>No se pudo cargar: {error}</p>
  if (!secs) return <p className='text-gray-500'>Cargando…</p>

  const avisos = secs.flatMap(s => s.solicitudes.map(x => ({ ...x, seccion: s })))
  const conteo = { verde: 0, amarillo: 0, rojo: 0 }
  secs.forEach(s => conteo[semaforo(s).color]++)

  return (
    <div className='space-y-4'>
      <div className='grid grid-cols-3 gap-2 text-center'>
        {[['verde', '🟢', 'Al día'], ['amarillo', '🟡', 'Atención'], ['rojo', '🔴', 'Fallando']].map(([k, i, t]) => (
          <div key={k} className='rounded-xl p-2' style={{ background: FONDO[k] }}>
            <div className='text-2xl font-bold' style={{ color: COLOR[k] }}>{conteo[k]}</div>
            <div className='text-xs text-gray-600'>{i} {t}</div>
          </div>
        ))}
      </div>

      {avisos.length > 0 && (
        <section className='rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2'>
          <b className='text-sm'>🙋 Se les está acabando ({avisos.length})</b>
          {avisos.map(x => <Aviso key={x.id} x={x} listo={cargar} />)}
        </section>
      )}

      <div className='space-y-3'>
        {secs.map(s => <Seccion key={s.key} s={s} abierta={abierta === s.key} toggle={() => setAbierta(abierta === s.key ? null : s.key)} personas={personas} recargar={cargar} />)}
      </div>

      <button className='btn w-full' onClick={() => setVerPersonas(!verPersonas)}>👷 Personas del taller {verPersonas ? '▲' : '▼'}</button>
      {verPersonas && <Personas personas={personas} recargar={cargar} />}

      <p className='text-xs text-gray-500 text-center'>Cada responsable entra por <b>mrchester-produccion.vercel.app/taller</b> → 📦 Recibir y 📋 Inventario.</p>
    </div>
  )
}

function Aviso({ x, listo }) {
  async function marcar(estado) {
    const { error } = await supabase.from('compra_solicitudes').update({ estado, atendida_at: new Date().toISOString() }).eq('id', x.id)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    listo()
  }
  return (
    <div className='rounded-lg bg-white border border-amber-200 p-2 text-sm'>
      <div className='flex justify-between gap-2'>
        <span><b>{x.nombre}</b> · {x.seccion.emoji} {x.seccion.nombre}</span>
        <span className='text-xs text-gray-500 whitespace-nowrap'>{haceTexto(x.fecha)}</span>
      </div>
      <div className='text-xs text-gray-600'>Avisó {String(x.por || '').split(' ')[0]} · quedan {num(x.stock)} {x.unidad}{x.nota ? ` · “${x.nota}”` : ''}</div>
      <div className='flex gap-2 mt-2'>
        <button className='flex-1 rounded-lg py-1.5 text-xs font-bold text-white bg-green-700' onClick={() => marcar('pedido')}>✓ Ya lo pedí</button>
        <button className='rounded-lg px-3 py-1.5 text-xs border border-gray-300' onClick={() => marcar('descartado')}>No hace falta</button>
      </div>
    </div>
  )
}

function Seccion({ s, abierta, toggle, personas, recargar }) {
  const sem = semaforo(s)
  const [cambiando, setCambiando] = useState(false)

  async function cambiarResponsable(id) {
    const { error } = await supabase.from('compra_secciones').update({ responsable_id: id || null, responsable_nombre: null }).eq('key', s.key)
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    setCambiando(false); recargar()
  }

  return (
    <div className='card' style={{ borderLeft: `5px solid ${COLOR[sem.color]}` }}>
      <button className='w-full text-left' onClick={toggle}>
        <div className='flex items-center justify-between gap-2'>
          <div className='min-w-0'>
            <div className='text-base font-bold'>{s.emoji} {s.nombre}</div>
            <div className='text-sm text-gray-600'>👤 {s.responsable || <span className='text-red-600'>Sin responsable</span>}{s.responsable && !s.responsable_id ? ' (falta crearle usuario)' : ''}</div>
          </div>
          <div className='text-right shrink-0'>
            <div className='text-xs font-semibold rounded-full px-2 py-1' style={{ background: FONDO[sem.color], color: COLOR[sem.color] }}>{sem.icono} {sem.texto}</div>
            <div className='text-[11px] text-gray-500 mt-1'>{s.insumos.length} materiales · contó {haceTexto(s.ultimo_conteo)}</div>
          </div>
        </div>
      </button>

      {abierta && (
        <div className='mt-3 space-y-3'>
          <div>
            {s.insumos.map(i => (
              <div key={i.id} className='flex justify-between gap-2 py-1.5 border-b border-gray-100 last:border-0 text-sm'>
                <div className='min-w-0'>
                  <div className='font-medium'>{i.nombre}</div>
                  <div className='text-[11px] text-gray-500'>Contado {haceTexto(i.contado_at)}{i.consumo > 0 ? ` · gastó ${num(i.consumo)} en 30 días` : ''}</div>
                </div>
                <div className='font-bold whitespace-nowrap'>{num(i.stock)} <span className='text-xs font-normal text-gray-500'>{i.unidad}</span></div>
              </div>
            ))}
            {!s.insumos.length && <p className='text-sm text-gray-500'>Sin materiales. Asígnalos en Proveedores → “Lo recibe en el taller”.</p>}
          </div>

          {s.por_recibir.length > 0 && (
            <div className='text-sm'>
              <div className='text-xs font-semibold text-gray-500 uppercase mb-1'>📦 Por recibir</div>
              {s.por_recibir.map((x, k) => <div key={k} className='text-gray-700'>• {num(x.cantidad)} {x.unidad} {x.nombre} · {x.proveedor} · pedido {haceTexto(x.fecha + 'T12:00:00Z')}</div>)}
            </div>
          )}
          {s.diferencias.length > 0 && (
            <div className='text-sm rounded-lg bg-amber-50 p-2'>
              <div className='text-xs font-semibold text-amber-800 uppercase mb-1'>⚠️ Llegó distinto</div>
              {s.diferencias.map((x, k) => <div key={k}>• {x.nombre}: pedimos {num(x.pedida)}, llegó <b>{num(x.recibida)}</b> {x.unidad}{x.nota ? ` · ${x.nota}` : ''}</div>)}
            </div>
          )}

          {cambiando ? (
            <select defaultValue={s.responsable_id || ''} onChange={e => cambiarResponsable(e.target.value)}>
              <option value=''>— Sin responsable —</option>
              {personas.filter(p => p.activo).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          ) : <button className='text-sm text-gray-600 underline' onClick={() => setCambiando(true)}>Cambiar responsable</button>}
        </div>
      )}
    </div>
  )
}

function Personas({ personas, recargar }) {
  const [nuevo, setNuevo] = useState(false)
  async function activar(p, activo) {
    const { error } = await supabase.rpc('taller_guardar_usuario', { p_id: p.id, p_usuario: p.usuario, p_nombre: p.nombre, p_rol: p.rol, p_seccion: p.seccion || '', p_clave: null, p_activo: activo })
    if (error) { alert('No se pudo guardar: ' + error.message); return }
    recargar()
  }
  return (
    <div className='card space-y-2'>
      {personas.map(p => (
        <div key={p.id} className={`flex justify-between items-center gap-2 text-sm ${p.activo ? '' : 'opacity-50'}`}>
          <div><b>{p.nombre}</b> <span className='text-gray-500'>· usuario “{p.usuario}” · {p.rol === 'jefe' ? 'Jefe de taller' : nombreSeccion(p.seccion)}</span></div>
          <button className='text-xs underline text-gray-600' onClick={() => activar(p, !p.activo)}>{p.activo ? 'Desactivar' : 'Activar'}</button>
        </div>
      ))}
      {nuevo ? <NuevaPersona cerrar={() => setNuevo(false)} listo={() => { setNuevo(false); recargar() }} />
        : <button className='btn w-full' onClick={() => setNuevo(true)}>+ Agregar persona</button>}
    </div>
  )
}

function NuevaPersona({ cerrar, listo }) {
  const [f, setF] = useState({ nombre: '', usuario: '', seccion: 'terminado', clave: '', responsable: true })
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e) {
    e.preventDefault()
    setOcupado(true)
    const { data: id, error } = await supabase.rpc('taller_guardar_usuario', { p_id: null, p_usuario: f.usuario, p_nombre: f.nombre, p_rol: 'encargado', p_seccion: f.seccion, p_clave: f.clave, p_activo: true })
    if (!error && f.responsable) await supabase.from('compra_secciones').update({ responsable_id: id, responsable_nombre: null }).eq('key', f.seccion)
    setOcupado(false)
    if (error) { alert('No se pudo crear: ' + error.message); return }
    listo()
  }
  return (
    <form className='rounded-lg border border-gray-300 p-3 space-y-2' onSubmit={guardar}>
      <div className='grid grid-cols-2 gap-2'>
        <div><label className='text-xs text-gray-500 block mb-1'>Nombre</label><input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value, usuario: f.usuario || '' })} placeholder='Ej: Inder' /></div>
        <div><label className='text-xs text-gray-500 block mb-1'>Usuario</label><input autoCapitalize='none' value={f.usuario} onChange={e => setF({ ...f, usuario: e.target.value.toLowerCase().replace(/\s/g, '') })} placeholder='Ej: inder' /></div>
        <div><label className='text-xs text-gray-500 block mb-1'>Sección</label>
          <select value={f.seccion} onChange={e => setF({ ...f, seccion: e.target.value })}>
            {SECCIONES_MAT.map(x => <option key={x.key} value={x.key}>{x.emoji} {x.label}</option>)}
          </select>
        </div>
        <div><label className='text-xs text-gray-500 block mb-1'>Clave (4 a 8 números)</label><input type='password' inputMode='numeric' autoComplete='new-password' value={f.clave} onChange={e => setF({ ...f, clave: e.target.value.replace(/\D/g, '').slice(0, 8) })} /></div>
      </div>
      <label className='flex items-center gap-2 text-sm'>
        <input type='checkbox' checked={f.responsable} onChange={e => setF({ ...f, responsable: e.target.checked })} style={{ width: 'auto' }} /> Responsable de los materiales de esa sección
      </label>
      <div className='flex gap-2'>
        <button className='btn btn-primary flex-1' disabled={ocupado || !f.nombre.trim() || !f.usuario || f.clave.length < 4}>{ocupado ? 'Creando…' : 'Crear'}</button>
        <button type='button' className='btn' onClick={cerrar}>Cancelar</button>
      </div>
    </form>
  )
}
