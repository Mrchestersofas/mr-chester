import { useEffect, useState } from 'react'
import Head from 'next/head'
import { supabase } from '@/lib/supabase'
import { VERDE, CREMA, DORADO, mensaje } from '@/lib/gunter'
import GunPOS from '@/components/gunter/GunPOS'
import GunCaja from '@/components/gunter/GunCaja'
import GunProduccion from '@/components/gunter/GunProduccion'
import GunInventario from '@/components/gunter/GunInventario'
import GunCompras from '@/components/gunter/GunCompras'
import GunVentas from '@/components/gunter/GunVentas'
import GunFinanzas from '@/components/gunter/GunFinanzas'
import GunAjustes from '@/components/gunter/GunAjustes'
import GunPlanear from '@/components/gunter/GunPlanear'
import MarcaRedes from '@/components/MarcaRedes'

/* Günter · Salchichas alemanas. ERP con menú por módulos; cada persona entra con usuario + PIN:
   caja → POS, Caja, Producción (con la lista del día), Inventario · socio (Juan Pablo) → Planear, Ventas, Finanzas, Inventario (solo ver) · admin → todo.
   Todo pasa por funciones seguras de la base (gun_*): nadie lee las tablas directo. */

const MODULOS = [
  { k: 'pos', l: 'Vender', i: '🌭', roles: ['caja', 'admin'] },
  { k: 'caja', l: 'Caja del día', i: '💵', roles: ['caja', 'admin'] },
  { k: 'produccion', l: 'Producción', i: '🔥', roles: ['caja', 'admin'] },
  { k: 'inventario', l: 'Inventario', i: '📦', roles: ['caja', 'admin', 'socio'] },
  { k: 'planear', l: 'Planear', i: '📅', roles: ['admin', 'socio'] },
  { k: 'compras', l: 'Compras', i: '🚚', roles: ['admin'] },
  { k: 'ventas', l: 'Ventas', i: '📊', roles: ['admin', 'socio'] },
  { k: 'finanzas', l: 'Finanzas', i: '💰', roles: ['admin', 'socio'] },
  { k: 'redes', l: 'Redes', i: '📱', roles: ['admin', 'socio'] },
  { k: 'ajustes', l: 'Ajustes', i: '⚙️', roles: ['admin'] },
]
const COMP = { pos: GunPOS, caja: GunCaja, produccion: GunProduccion, inventario: GunInventario, compras: GunCompras, planear: GunPlanear, ventas: GunVentas, finanzas: GunFinanzas, ajustes: GunAjustes, redes: ({ cred, yo }) => <MarcaRedes marca='gunter' cred={cred} color={VERDE} esAdmin={yo.rol === 'admin'} /> }

function Gunter() {
  const [cred, setCred] = useState(null)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [hayUsuarios, setHayUsuarios] = useState(true)
  const [error, setError] = useState(null)
  const [vista, setVista] = useState(null)
  const [menu, setMenu] = useState(false)

  async function cargar(c = cred) {
    if (!c) return null
    const { data, error: e } = await supabase.rpc('gun_datos', { p_usuario: c.u, p_pin: c.k })
    if (e) { if (String(e.message).startsWith('acceso')) salir(); setError(mensaje(e)); return null }
    setDatos(data); setError(null)
    return data
  }
  useEffect(() => {
    let c = null
    try { c = JSON.parse(localStorage.getItem('gunter') || 'null') } catch (e) {}
    supabase.rpc('gun_hay_usuarios').then(({ data }) => setHayUsuarios(data !== false))
    if (c) { setCred(c); cargar(c).then(() => setCargando(false)) } else setCargando(false)
  }, [])
  useEffect(() => { if (!cred) return; const t = setInterval(() => cargar(), 60000); return () => clearInterval(t) }, [cred])

  function salir() { try { localStorage.removeItem('gunter') } catch (e) {} setCred(null); setDatos(null); setVista(null) }
  async function entrar(u, k) {
    setCargando(true); setError(null)
    const c = { u: u.trim().toLowerCase(), k }
    const d = await cargar(c)
    setCargando(false)
    if (!d) return
    try { localStorage.setItem('gunter', JSON.stringify(c)) } catch (er) {}
    setCred(c)
  }
  // Llama una función de la base con el usuario y PIN; recarga los datos salvo que se pida lo contrario
  async function rpc(fn, args = {}, recargar = true) {
    const { data, error: e } = await supabase.rpc(fn, { p_usuario: cred.u, p_pin: cred.k, ...args })
    if (e) throw new Error(mensaje(e))
    if (recargar) await cargar()
    return data
  }

  const yo = datos?.yo
  const mods = yo ? MODULOS.filter(m => m.roles.includes(yo.rol)) : []
  const actual = mods.find(m => m.k === vista) || mods[0]
  const ir = k => { setVista(k); setMenu(false); window.scrollTo(0, 0) }
  const Comp = actual ? COMP[actual.k] : null

  if (cargando) return <Fondo><p className='p-6 text-gray-500'>Cargando…</p></Fondo>
  if (!cred || !datos) return (
    <Fondo>
      {error && <p className='rounded-xl p-3 m-4 text-sm' style={{ background: '#FDECEC', color: '#9B1C1C' }}>{error}</p>}
      {hayUsuarios ? <Entrar entrar={entrar} /> : <PrimerAdmin listo={() => setHayUsuarios(true)} />}
    </Fondo>
  )

  const Menu = () => (
    <nav className='flex flex-col gap-1 p-3'>
      {mods.map(m => (
        <button key={m.k} onClick={() => ir(m.k)} className='flex items-center gap-3 rounded-xl px-3 py-3 text-left font-semibold'
          style={m.k === actual?.k ? { background: CREMA, color: VERDE } : { color: '#F3EBD8' }}>
          <span className='text-xl w-7 text-center'>{m.i}</span>{m.l}
        </button>
      ))}
      <div className='border-t mt-3 pt-3 px-3 text-sm' style={{ borderColor: 'rgba(255,255,255,.2)', color: DORADO }}>
        {yo.nombre}<br /><button onClick={salir} className='underline mt-1' style={{ color: '#F3EBD8' }}>Salir</button>
      </div>
    </nav>
  )

  return (
    <Fondo>
      <div className='flex min-h-screen'>
        {mods.length > 1 && <aside className='hidden md:block w-56 flex-none sticky top-0 h-screen overflow-y-auto' style={{ background: VERDE }}><Marca /><Menu /></aside>}
        {menu && <div className='fixed inset-0 z-40 md:hidden' style={{ background: 'rgba(0,0,0,.45)' }} onClick={() => setMenu(false)}><aside className='w-64 h-full overflow-y-auto' style={{ background: VERDE }} onClick={e => e.stopPropagation()}><Marca /><Menu /></aside></div>}
        <div className='flex-1 min-w-0'>
          <header className='md:hidden sticky top-0 z-30 flex items-center justify-between px-3' style={{ background: VERDE, color: '#fff', paddingTop: 'env(safe-area-inset-top, 0px)', minHeight: 60 }}>
            {mods.length > 1 ? <button aria-label='Abrir menú' onClick={() => setMenu(true)} className='text-2xl w-11 h-11'>☰</button> : <span className='w-11' />}
            <div className='flex items-center gap-2'><img src='/gunter-logo.png' alt='' style={{ width: 38, height: 38 }} /><span style={{ fontWeight: 700, fontSize: 20, color: CREMA }}>{actual?.l}</span></div>
            <button onClick={salir} className='text-xs underline w-11' style={{ color: '#F3EBD8' }}>Salir</button>
          </header>
          <main className='max-w-6xl mx-auto p-4 pb-28'>
            {error && <p className='rounded-xl p-3 mb-4 text-sm' style={{ background: '#FDECEC', color: '#9B1C1C' }}>{error}</p>}
            <h1 className='hidden md:block text-2xl font-bold mb-4' style={{ color: VERDE }}>{actual?.i} {actual?.l}</h1>
            {Comp && <Comp datos={datos} rpc={rpc} yo={yo} ir={ir} cred={cred} />}
          </main>
        </div>
      </div>
    </Fondo>
  )
}
Gunter.sinLayout = true
export default Gunter

function Fondo({ children }) {
  return <div style={{ minHeight: '100vh', background: '#F4EAD3', color: '#22180E' }}><Head><title>Günter · Salchichas alemanas</title><meta name='viewport' content='width=device-width, initial-scale=1' /><link rel='icon' href='/gunter-logo.png' /></Head>{children}</div>
}

function Marca() {
  return (
    <div className='flex items-center gap-3 px-4 pt-5 pb-3'>
      <img src='/gunter-logo.png' alt='' style={{ width: 52, height: 52 }} />
      <div><div style={{ fontWeight: 800, fontSize: 24, lineHeight: 1, color: CREMA, letterSpacing: 1 }}>GÜNTER</div><div style={{ fontSize: 9, letterSpacing: 1.5, color: DORADO, fontWeight: 700 }}>SALCHICHAS ALEMANAS</div></div>
    </div>
  )
}

function Entrar({ entrar }) {
  const [u, setU] = useState('')
  const [k, setK] = useState('')
  return (
    <form onSubmit={e => { e.preventDefault(); if (u && k) entrar(u, k) }} className='bg-white rounded-2xl p-5 shadow-sm space-y-3 max-w-sm mx-auto mt-6'>
      <img src='/gunter-logo.png' alt='Günter' className='w-44 mx-auto' />
      <h1 className='text-xl font-bold text-center' style={{ color: VERDE }}>Entrar</h1>
      <label className='block text-sm font-semibold'>Usuario<input value={u} onChange={e => setU(e.target.value)} autoCapitalize='none' autoComplete='username' className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} /></label>
      <label className='block text-sm font-semibold'>PIN<input value={k} onChange={e => setK(e.target.value)} type='password' inputMode='numeric' autoComplete='current-password' className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} /></label>
      <button className='w-full rounded-xl py-3 font-bold text-white' style={{ background: VERDE }}>Entrar</button>
    </form>
  )
}

function PrimerAdmin({ listo }) {
  const [f, setF] = useState({ nombre: '', usuario: '', pin: '' })
  const [msg, setMsg] = useState(null)
  async function crear(e) {
    e.preventDefault(); setMsg(null)
    const { error: er } = await supabase.rpc('gun_crear_primer_admin', { p_nombre: f.nombre, p_usuario: f.usuario, p_pin: f.pin })
    if (er) { setMsg(mensaje(er)); return }
    listo()
  }
  return (
    <form onSubmit={crear} className='bg-white rounded-2xl p-5 shadow-sm space-y-3 max-w-sm mx-auto mt-6'>
      <img src='/gunter-logo.png' alt='Günter' className='w-40 mx-auto' />
      <h1 className='text-xl font-bold' style={{ color: VERDE }}>Crear el administrador</h1>
      <p className='text-sm text-gray-600'>Es la primera vez. Crea tu usuario de administrador; después, en Ajustes, creas el de caja y el de Juan Pablo.</p>
      {[['nombre', 'Tu nombre'], ['usuario', 'Usuario (sin espacios)'], ['pin', 'PIN (mínimo 4 números)']].map(([k, l]) => (
        <label key={k} className='block text-sm font-semibold'>{l}
          <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} type={k === 'pin' ? 'password' : 'text'} inputMode={k === 'pin' ? 'numeric' : undefined} autoCapitalize='none' className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} />
        </label>
      ))}
      {msg && <p className='text-sm' style={{ color: '#9B1C1C' }}>{msg}</p>}
      <button className='w-full rounded-xl py-3 font-bold text-white' style={{ background: VERDE }}>Crear</button>
    </form>
  )
}
