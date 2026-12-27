// Archivo: src/pages/campus.jsx
// Campus 360 · ERP y CRM de la empresa. Cada persona entra con usuario + PIN (Joseph admin, Elie socio, comerciales).
// Todo pasa por funciones seguras de la base (c360_*): nadie lee las tablas directo.
import { useEffect, useState } from 'react'
import Head from 'next/head'
import { supabase } from '@/lib/supabase'
import { NOCHE, ORBITA, SURFACE, mensaje } from '@/lib/campus'
import C360Inicio from '@/components/campus/C360Inicio'
import C360Pipeline from '@/components/campus/C360Pipeline'
import C360Prospeccion from '@/components/campus/C360Prospeccion'
import C360Clientes from '@/components/campus/C360Clientes'
import C360Ajustes from '@/components/campus/C360Ajustes'
import C360Cotizador from '@/components/campus/C360Cotizador'
import MarcaRedes from '@/components/MarcaRedes'
import Simbolo from '@/components/campus/Simbolo'

const MODULOS = [
  { k: 'inicio', l: 'Inicio', i: '🏠', roles: ['admin', 'socio', 'comercial'] },
  { k: 'pipeline', l: 'Colegios (CRM)', i: '🎯', roles: ['admin', 'socio', 'comercial'] },
  { k: 'cotizador', l: 'Cotizador', i: '🧾', roles: ['admin', 'socio', 'comercial'] },
  { k: 'prospeccion', l: 'Prospección', i: '🧲', roles: ['admin', 'socio', 'comercial'] },
  { k: 'redes', l: 'Redes', i: '📱', roles: ['admin', 'socio'] },
  { k: 'clientes', l: 'Clientes', i: '🏫', roles: ['admin', 'socio'] },
  { k: 'ajustes', l: 'Ajustes', i: '⚙️', roles: ['admin'] },
]
const COMP = { inicio: C360Inicio, pipeline: C360Pipeline, prospeccion: C360Prospeccion, cotizador: C360Cotizador, redes: ({ cred, yo }) => <MarcaRedes marca='campus' cred={cred} color={NOCHE} esAdmin={yo.rol === 'admin'} />, clientes: C360Clientes, ajustes: C360Ajustes }

function Campus() {
  const [cred, setCred] = useState(null)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [hayUsuarios, setHayUsuarios] = useState(true)
  const [error, setError] = useState(null)
  const [vista, setVista] = useState(null)
  const [abrir, setAbrir] = useState(null) // colegio a abrir al llegar al CRM
  const [menu, setMenu] = useState(false)

  async function cargar(c = cred) {
    if (!c) return null
    const { data, error: e } = await supabase.rpc('c360_datos', { p_usuario: c.u, p_pin: c.k })
    if (e) { if (String(e.message).startsWith('acceso')) salir(); setError(mensaje(e)); return null }
    setDatos(data); setError(null)
    return data
  }
  useEffect(() => {
    let c = null
    try { c = JSON.parse(localStorage.getItem('campus360') || 'null') } catch (e) {}
    supabase.rpc('c360_hay_usuarios').then(({ data }) => setHayUsuarios(data !== false))
    if (c) { setCred(c); cargar(c).then(() => setCargando(false)) } else setCargando(false)
  }, [])
  useEffect(() => { if (!cred) return; const t = setInterval(() => cargar(), 60000); return () => clearInterval(t) }, [cred])

  function salir() { try { localStorage.removeItem('campus360') } catch (e) {} setCred(null); setDatos(null); setVista(null) }
  async function entrar(u, k) {
    setCargando(true); setError(null)
    const c = { u: u.trim().toLowerCase(), k }
    const d = await cargar(c)
    setCargando(false)
    if (!d) return
    try { localStorage.setItem('campus360', JSON.stringify(c)) } catch (er) {}
    setCred(c)
  }
  async function rpc(fn, args = {}, recargar = true) {
    const { data, error: e } = await supabase.rpc(fn, { p_usuario: cred.u, p_pin: cred.k, ...args })
    if (e) throw new Error(mensaje(e))
    if (recargar) await cargar()
    return data
  }

  const yo = datos?.yo
  const mods = yo ? MODULOS.filter(m => m.roles.includes(yo.rol)) : []
  const actual = mods.find(m => m.k === vista) || mods[0]
  const ir = (k, colegioId = null) => { setVista(k); setAbrir(colegioId); setMenu(false); window.scrollTo(0, 0) }
  const Comp = actual ? COMP[actual.k] : null

  if (cargando) return <Fondo><p className='p-6' style={{ color: '#4A5678' }}>Cargando…</p></Fondo>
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
          style={m.k === actual?.k ? { background: '#fff', color: NOCHE } : { color: '#DDE6FF' }}>
          <span className='text-xl w-7 text-center'>{m.i}</span>{m.l}
        </button>
      ))}
      <div className='border-t mt-3 pt-3 px-3 text-sm' style={{ borderColor: 'rgba(255,255,255,.2)', color: ORBITA }}>
        {yo.nombre}<br /><button onClick={salir} className='underline mt-1' style={{ color: '#DDE6FF' }}>Salir</button>
      </div>
    </nav>
  )

  return (
    <Fondo>
      <div className='flex min-h-screen'>
        <aside className='c360-noprint hidden md:block w-60 flex-none sticky top-0 h-screen overflow-y-auto' style={{ background: NOCHE }}><Marca /><Menu /></aside>
        {menu && <div className='fixed inset-0 z-40 md:hidden' style={{ background: 'rgba(0,0,0,.45)' }} onClick={() => setMenu(false)}><aside className='w-64 h-full overflow-y-auto' style={{ background: NOCHE }} onClick={e => e.stopPropagation()}><Marca /><Menu /></aside></div>}
        <div className='flex-1 min-w-0'>
          <header className='c360-noprint md:hidden sticky top-0 z-30 flex items-center justify-between px-3' style={{ background: NOCHE, color: '#fff', paddingTop: 'env(safe-area-inset-top, 0px)', minHeight: 60 }}>
            <button aria-label='Abrir menú' onClick={() => setMenu(true)} className='text-2xl w-11 h-11'>☰</button>
            <span style={{ fontFamily: 'Sora, system-ui, sans-serif', fontWeight: 700, fontSize: 18 }}>{actual?.i} {actual?.l}</span>
            <span className='w-11' />
          </header>
          <main className='max-w-6xl mx-auto p-4 md:p-6 pb-28'>
            {error && <p className='rounded-xl p-3 mb-4 text-sm' style={{ background: '#FDECEC', color: '#9B1C1C' }}>{error}</p>}
            <h1 className='c360-noprint hidden md:block text-2xl font-bold mb-4' style={{ color: NOCHE, fontFamily: 'Sora, system-ui, sans-serif' }}>{actual?.i} {actual?.l}</h1>
            {Comp && <Comp datos={datos} rpc={rpc} yo={yo} ir={ir} abrir={abrir} cred={cred} />}
          </main>
        </div>
      </div>
    </Fondo>
  )
}
Campus.sinLayout = true
export default Campus

function Fondo({ children }) {
  return (
    <div className='c360-fondo' style={{ minHeight: '100vh', background: SURFACE, color: NOCHE, fontFamily: '"DM Sans", system-ui, sans-serif' }}>
      <Head><title>Campus 360 · Gestión</title><meta name='viewport' content='width=device-width, initial-scale=1' /><link href='https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&family=Sora:wght@700;800&display=swap' rel='stylesheet' /></Head>
      {children}
    </div>
  )
}

function Marca() {
  return (
    <div className='flex items-center gap-3 px-4 pt-5 pb-3'>
      <Simbolo size={42} />
      <div><div style={{ fontFamily: 'Sora, system-ui, sans-serif', fontWeight: 800, fontSize: 20, lineHeight: 1, color: '#fff' }}>Campus 360</div><div style={{ fontSize: 10, letterSpacing: 1.5, color: ORBITA, fontWeight: 700, marginTop: 4 }}>GESTIÓN Y CRM</div></div>
    </div>
  )
}

function Caja({ children, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className='bg-white rounded-3xl p-6 shadow-sm space-y-3 max-w-sm mx-auto mt-10' style={{ border: '1px solid #DCE3F0' }}>
      <div className='flex flex-col items-center gap-2 pb-2'><div className='rounded-2xl p-3' style={{ background: NOCHE }}><Simbolo size={44} /></div><div style={{ fontFamily: 'Sora, system-ui, sans-serif', fontWeight: 800, fontSize: 22 }}>Campus 360</div></div>
      {children}
    </form>
  )
}

function Entrar({ entrar }) {
  const [u, setU] = useState('')
  const [k, setK] = useState('')
  return (
    <Caja onSubmit={e => { e.preventDefault(); if (u && k) entrar(u, k) }}>
      <label className='block text-sm font-semibold'>Usuario<input value={u} onChange={e => setU(e.target.value)} autoCapitalize='none' autoComplete='username' className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} /></label>
      <label className='block text-sm font-semibold'>PIN<input value={k} onChange={e => setK(e.target.value)} type='password' inputMode='numeric' autoComplete='current-password' className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} /></label>
      <button className='w-full rounded-2xl py-3 font-bold text-white' style={{ background: NOCHE }}>Entrar</button>
    </Caja>
  )
}

function PrimerAdmin({ listo }) {
  const [f, setF] = useState({ nombre: 'Joseph', usuario: 'joseph', pin: '' })
  const [msg, setMsg] = useState(null)
  async function crear(e) {
    e.preventDefault(); setMsg(null)
    const { error: er } = await supabase.rpc('c360_crear_primer_admin', { p_nombre: f.nombre, p_usuario: f.usuario, p_pin: f.pin })
    if (er) { setMsg(mensaje(er)); return }
    listo()
  }
  return (
    <Caja onSubmit={crear}>
      <h1 className='text-lg font-bold'>Crear el administrador</h1>
      <p className='text-sm' style={{ color: '#4A5678' }}>Es la primera vez. Crea tu usuario; después, en Ajustes, creas el de Elie.</p>
      {[['nombre', 'Tu nombre'], ['usuario', 'Usuario (sin espacios)'], ['pin', 'PIN (mínimo 4 números)']].map(([k, l]) => (
        <label key={k} className='block text-sm font-semibold'>{l}
          <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} type={k === 'pin' ? 'password' : 'text'} inputMode={k === 'pin' ? 'numeric' : undefined} autoCapitalize='none' className='w-full mt-1' style={{ fontSize: 18, padding: 12 }} />
        </label>
      ))}
      {msg && <p className='text-sm' style={{ color: '#9B1C1C' }}>{msg}</p>}
      <button className='w-full rounded-2xl py-3 font-bold text-white' style={{ background: NOCHE }}>Crear</button>
    </Caja>
  )
}
