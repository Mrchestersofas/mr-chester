/* Günter (salchichas alemanas): colores, formatos y mensajes compartidos */

export const VERDE = '#1F3D2B'   // verde del aro del logo
export const VERDE2 = '#2E5A3E'
export const CREMA = '#FBF1DC'
export const ROJO = '#B3261E'
export const DORADO = '#C9A13B'

export const pesos = n => { const v = Math.round(Number(n || 0)); return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-CO') }
export const num = n => Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })
export const UNIDAD = { und: 'und', g: 'g', ml: 'ml' }
export const cant = (n, u) => u === 'g' && Math.abs(n) >= 1000 ? `${num(n / 1000)} kg` : u === 'ml' && Math.abs(n) >= 1000 ? `${num(n / 1000)} L` : `${num(n)} ${UNIDAD[u] || ''}`
export const hoyISO = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
export const fecha = iso => new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })
export const hora = iso => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })

const ERRORES = {
  acceso: 'Usuario o PIN incorrecto.',
  permiso: 'Tu usuario no tiene permiso para esto.',
  pin_corto: 'El PIN debe tener mínimo 4 números.',
  sesion_erp: 'Para crear el primer administrador abre esta página donde tienes la sesión del ERP de Mr. Chester abierta.',
  ya_existe: 'Ya existe un administrador. Entra con tu usuario y PIN.',
  vacia: 'Agrega al menos un producto.',
  cantidad: 'Revisa la cantidad.',
  receta: 'Revisa la receta.',
  nombre: 'Falta el nombre.',
  valor: 'Revisa el valor.',
  unidad: 'Revisa la unidad.',
  medio: 'Escoge el medio de pago.',
  propio_rol: 'No puedes quitarte a ti mismo el rol de administrador.',
}
export function mensaje(e) {
  const m = String(e?.message || e || '')
  if (m.includes('duplicate key')) return 'Ese nombre o usuario ya existe.'
  return ERRORES[m.split(':')[0]] || 'No se pudo guardar: ' + m
}

export function Modal({ titulo, cerrar, children }) {
  return (
    <div className='fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3' style={{ background: 'rgba(0,0,0,.5)' }} onClick={cerrar}>
      <div className='bg-white rounded-2xl p-5 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto' onClick={e => e.stopPropagation()}>
        <div className='flex justify-between items-start gap-3'><h3 className='text-lg font-bold'>{titulo}</h3><button aria-label='Cerrar' onClick={cerrar} className='text-2xl leading-none text-gray-400'>×</button></div>
        {children}
      </div>
    </div>
  )
}

export function Boton({ children, color = VERDE, className = '', ...p }) {
  return <button {...p} className={`rounded-xl py-3 px-4 font-bold text-white disabled:opacity-40 ${className}`} style={{ background: color }}>{children}</button>
}

export function Tarjeta({ children, className = '' }) {
  return <section className={`bg-white rounded-2xl p-4 shadow-sm ${className}`} style={{ border: '1px solid #EADFC4' }}>{children}</section>
}

export function Cifra({ t, v, s, color = VERDE }) {
  return <div className='bg-white rounded-2xl p-3 shadow-sm text-center' style={{ border: '1px solid #EADFC4' }}>
    <div className='text-xs text-gray-500'>{t}</div><div className='text-2xl font-bold' style={{ color }}>{v}</div>{s && <div className='text-[11px] text-gray-500'>{s}</div>}
  </div>
}
