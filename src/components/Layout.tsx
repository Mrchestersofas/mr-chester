import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import {
  LayoutDashboard, ClipboardList, PlusCircle,
  Wrench, Package, Calculator, Users, ShoppingCart, Menu, X, TrendingUp, Sun, FileText, CalendarDays, Truck, Wallet, LogOut, Target, MessageCircle, Landmark, GraduationCap, Headphones, BadgeDollarSign, Squirrel, Megaphone, Beef, ListChecks, BookOpen, PiggyBank, Flag
} from 'lucide-react'

const navItems = [
  { href: '/',              label: 'Dashboard',     icon: LayoutDashboard },
  { href: '/mi-dia',        label: 'Mi Día',        icon: Sun },
  { href: '/plan',          label: 'Plan 2027',     icon: Flag },
  { href: '/tareas',        label: 'Tareas',        icon: ListChecks },
  { href: '/manual',        label: 'Manual',        icon: BookOpen },
  { href: '/pedidos',       label: 'Pedidos',       icon: ClipboardList },
  { href: '/pedidos/nuevo', label: 'Nuevo pedido',  icon: PlusCircle },
  { href: '/crm',           label: 'CRM',           icon: Target },
  { href: '/atencion',      label: 'Atención al cliente', icon: Headphones },
  { href: '/whatsapp',      label: 'WhatsApp',      icon: MessageCircle },
  { href: '/redes',         label: 'Redes',         icon: Megaphone },
  { href: '/cotizaciones',  label: 'Cotizaciones',  icon: FileText },
  { href: '/programacion',  label: 'Programación',  icon: CalendarDays },
  { href: '/produccion',    label: 'Producción',    icon: Wrench },
  { href: '/despachos',     label: 'Despachos',     icon: Truck },
  { href: '/finanzas',      label: 'Finanzas',      icon: Wallet },
  { href: '/familia',       label: 'Gastos familia', icon: PiggyBank },
  { href: '/nomina',        label: 'Nómina',        icon: BadgeDollarSign },
  { href: '/ventas',        label: 'Ventas',        icon: TrendingUp },
  { href: '/contabilidad',  label: 'Contabilidad',  icon: Landmark },
  { href: '/compras',       label: 'Compras',       icon: ShoppingCart },
  { href: '/materiales',    label: 'Materiales',    icon: Package },
  { href: '/costos',        label: 'Costos',        icon: Calculator },
  { href: '/clientes',      label: 'Clientes',      icon: Users },
  { href: '/capacitacion',  label: 'Capacitación',  icon: GraduationCap },
  { href: '/nuts',          label: 'Mr. Nuts',      icon: Squirrel },
  { href: '/gunter',        label: 'Günter',        icon: Beef },
]

// Logo de la nueva imagen: MR. CHESTER. con el punto lima
function Logo({ size = 22, color = '#F2EEE5', dot = '#C9EE3A', sub = true }: { size?: number, color?: string, dot?: string, sub?: boolean }) {
  return (
    <div style={{ lineHeight: 1 }}>
      <div style={{ fontWeight: 900, fontSize: size, letterSpacing: '-0.035em', color }}>MR. CHESTER<span style={{ color: dot }}>.</span></div>
      {sub && <div style={{ fontWeight: 700, fontSize: Math.max(7, size * 0.32), letterSpacing: '0.42em', color, marginTop: size * 0.3 }}>THE SOFA COMPANY</div>}
    </div>
  )
}

// Quiénes pueden entrar al ERP. El usuario "joseph" usa su correo; los demás, usuario@envios.mrchester.com.co
const USUARIOS: Record<string, string> = { joseph: 'josephtoledo@gmail.com', 'joséph': 'josephtoledo@gmail.com', 'josé': 'josephtoledo@gmail.com', jose: 'josephtoledo@gmail.com', monica: 'monica@envios.mrchester.com.co', 'mónica': 'monica@envios.mrchester.com.co' }
export const PERMITIDOS = ['josephtoledo@gmail.com', 'monica@envios.mrchester.com.co']
// Los vendedores (tabla cap_equipo) solo ven estas páginas
const PAGINAS_VENDEDOR = ['/capacitacion', '/cotizaciones']

export default function Layout({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(undefined)
  const [recuperando, setRecuperando] = useState(false)
  const [vendedor, setVendedor] = useState<boolean | undefined>(undefined)
  const router = useRouter()
  const email = session?.user?.email
  useEffect(() => {
    if (!email) { setVendedor(undefined); return }
    if (PERMITIDOS.includes(email)) { setVendedor(false); return }
    supabase.from('cap_equipo').select('email').eq('email', email).maybeSingle().then(({ data }) => setVendedor(!!data))
  }, [email])
  useEffect(() => {
    if (vendedor && !PAGINAS_VENDEDOR.includes(router.pathname)) router.replace('/capacitacion')
  }, [vendedor, router.pathname])
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((ev, s) => { setSession(s); if (ev === 'PASSWORD_RECOVERY') setRecuperando(true) })
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <div className="flex items-center justify-center h-screen text-gray-400 text-sm">Cargando…</div>
  if (!session) return <LoginERP />
  if (recuperando) return <NuevaClave listo={() => setRecuperando(false)} />
  if (!PERMITIDOS.includes(email)) {
    if (vendedor === undefined) return <div className="flex items-center justify-center h-screen text-gray-400 text-sm">Cargando…</div>
    if (!vendedor) return <SinAcceso />
    if (!PAGINAS_VENDEDOR.includes(router.pathname)) return <div className="flex items-center justify-center h-screen text-gray-400 text-sm">Cargando…</div>
    return <Marco email={email} items={navItems.filter(n => PAGINAS_VENDEDOR.includes(n.href))}>{children}</Marco>
  }
  return <Marco email={email} items={navItems}>{children}</Marco>
}

function LoginERP() {
  const [u, setU] = useState('')
  const [k, setK] = useState('')
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [olvido, setOlvido] = useState(false)
  const [aviso, setAviso] = useState('')
  async function recuperar() {
    const t = u.trim().toLowerCase()
    if (!t) { setError('Escribe tu usuario o correo y vuelve a tocar "¿Olvidaste tu clave?".'); return }
    const email = t.includes('@') ? t : (USUARIOS[t] || `${t}@envios.mrchester.com.co`)
    setEntrando(true); setError(''); setAviso('')
    const { error: er } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/' })
    setEntrando(false)
    if (er) setError('No se pudo enviar el correo: ' + er.message)
    else setAviso(`Te enviamos un correo a ${email} con un enlace para crear una clave nueva. Revisa también la carpeta de spam.`)
  }
  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    const t = u.trim().toLowerCase()
    const email = t.includes('@') ? t : (USUARIOS[t] || `${t}@envios.mrchester.com.co`)
    setEntrando(true); setError('')
    const { error: er } = await supabase.auth.signInWithPassword({ email, password: k })
    setEntrando(false)
    if (er) setError('Usuario o clave incorrectos.')
  }
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#F2EEE5' }}>
      <form onSubmit={entrar} className="w-full max-w-sm bg-white rounded-2xl shadow-sm p-6 space-y-4">
        <div className="rounded-xl px-4 py-6 flex flex-col items-center gap-2" style={{ background: '#1F3B32' }}>
          <Logo size={30} />
          <div className="text-xs mt-2" style={{ color: '#F2EEE5', opacity: 0.75 }}>Sistema de gestión</div>
        </div>
        <div><label htmlFor="lu" className="text-xs text-gray-500 mb-1 block">Usuario</label><input id="lu" autoCapitalize="none" autoComplete="username" value={u} onChange={e => setU(e.target.value)} /></div>
        <div><label htmlFor="lk" className="text-xs text-gray-500 mb-1 block">Clave</label><input id="lk" type="password" autoComplete="current-password" value={k} onChange={e => setK(e.target.value)} /></div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        {aviso && <p className="text-sm text-green-700">{aviso}</p>}
        <button className="w-full rounded-xl py-3 font-bold" style={{ background: '#1F3B32', color: '#F2EEE5' }} disabled={entrando}>{entrando ? 'Un momento…' : 'Entrar'}</button>
        {!olvido
          ? <button type="button" className="w-full text-sm text-gray-500 underline" onClick={() => { setOlvido(true); setError(''); setAviso('') }}>¿Olvidaste tu clave?</button>
          : <div className="rounded-lg bg-gray-50 p-3 space-y-2">
              <p className="text-xs text-gray-600">Escribe arriba tu usuario o correo y toca el botón. Te llega un correo para crear una clave nueva.</p>
              <button type="button" className="btn w-full justify-center text-sm" disabled={entrando} onClick={recuperar}>📧 Enviarme el correo</button>
            </div>}
      </form>
    </div>
  )
}

function NuevaClave({ listo }: { listo: () => void }) {
  const [k, setK] = useState('')
  const [k2, setK2] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (k.length < 6) { setMsg('La clave debe tener mínimo 6 caracteres.'); return }
    if (k !== k2) { setMsg('Las dos claves no coinciden.'); return }
    const { error } = await supabase.auth.updateUser({ password: k })
    if (error) { setMsg('No se pudo cambiar: ' + error.message); return }
    setOk(true); setMsg('✓ Listo, tu clave quedó cambiada.')
    setTimeout(listo, 1500)
  }
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#F2EEE5' }}>
      <form onSubmit={guardar} className="w-full max-w-sm bg-white rounded-2xl shadow-sm p-6 space-y-4">
        <div className="rounded-xl px-4 py-6 flex flex-col items-center gap-2" style={{ background: '#1F3B32' }}>
          <Logo size={30} />
          <div className="text-sm mt-2" style={{ color: '#F2EEE5' }}>Crea tu clave nueva</div>
        </div>
        <div><label htmlFor="nk1" className="text-xs text-gray-500 mb-1 block">Clave nueva</label><input id="nk1" type="password" autoComplete="new-password" value={k} onChange={e => setK(e.target.value)} /></div>
        <div><label htmlFor="nk2" className="text-xs text-gray-500 mb-1 block">Repite la clave</label><input id="nk2" type="password" autoComplete="new-password" value={k2} onChange={e => setK2(e.target.value)} /></div>
        {msg && <p className={`text-sm ${ok ? 'text-green-700' : 'text-red-700'}`}>{msg}</p>}
        <button className="w-full rounded-xl py-3 font-bold" style={{ background: '#1F3B32', color: '#F2EEE5' }} disabled={ok}>Guardar clave</button>
      </form>
    </div>
  )
}

function SinAcceso() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="text-center space-y-3">
        <p>Este usuario no tiene acceso al sistema.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Salir</button>
      </div>
    </div>
  )
}

function CambiarClave({ cerrar }: { cerrar: () => void }) {
  const [k, setK] = useState('')
  const [msg, setMsg] = useState('')
  async function guardar() {
    if (k.length < 6) { setMsg('Mínimo 6 caracteres.'); return }
    const { error } = await supabase.auth.updateUser({ password: k })
    setMsg(error ? 'No se pudo cambiar: ' + error.message : '✓ Clave cambiada')
    if (!error) setTimeout(cerrar, 1200)
  }
  return (
    <div className="px-4 py-3 space-y-2" style={{ borderTop: '1px solid #2E5045' }}>
      <input type="password" placeholder="Nueva clave" value={k} onChange={e => setK(e.target.value)} aria-label="Nueva clave" />
      <div className="flex gap-2"><button className="btn btn-primary flex-1 text-xs" onClick={guardar}>Guardar</button><button className="btn text-xs" onClick={cerrar}>Cancelar</button></div>
      {msg && <p className="text-xs" style={{ color: '#F2EEE5' }}>{msg}</p>}
    </div>
  )
}

function Marco({ children, email, items }: { children: React.ReactNode, email: string, items: typeof navItems }) {
  const router = useRouter()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [cambiando, setCambiando] = useState(false)

  const cerrarMenu = () => setMenuAbierto(false)

  return (
    <div className="flex h-screen overflow-hidden">

      {menuAbierto && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={cerrarMenu}
        />
      )}

      <aside style={{ background: '#1F3B32' }} className={`
        fixed md:static inset-y-0 left-0 z-30
        w-56 flex-shrink-0 flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${menuAbierto ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="px-4 py-5" style={{ borderBottom: '1px solid #2E5045' }}>
          <div className="flex items-center justify-between">
            <Logo size={20} />
            <button onClick={cerrarMenu} className="md:hidden p-1" style={{ color: '#F2EEE5' }}>
              <X size={18} />
            </button>
          </div>
        </div>
        <nav className="flex-1 py-3 overflow-y-auto min-h-0">
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={cerrarMenu}
              className={`sidebar-link ${router.pathname === href ? 'active' : ''}`}
            >
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        {cambiando ? <CambiarClave cerrar={() => setCambiando(false)} /> : (
          <div className="px-4 py-3 space-y-1" style={{ borderTop: '1px solid #2E5045', color: '#F2EEE5' }}>
            <p className="text-xs truncate" style={{ opacity: 0.8 }}>{email === 'josephtoledo@gmail.com' ? 'Joseph' : email.split('@')[0].replace(/^./, c => c.toUpperCase())}</p>
            <div className="flex gap-3 text-xs">
              <button className="underline" style={{ opacity: 0.7 }} onClick={() => setCambiando(true)}>Cambiar clave</button>
              <button className="underline flex items-center gap-1" style={{ opacity: 0.7 }} onClick={() => supabase.auth.signOut()}><LogOut size={12} /> Salir</button>
            </div>
          </div>
        )}
      </aside>

      <main className="flex-1 overflow-y-auto flex flex-col min-w-0">

        <div
          className="md:hidden flex items-center justify-between px-4 sticky top-0 z-10"
          style={{ background: '#1F3B32', height: '56px' }}
        >
          <button
            onClick={() => setMenuAbierto(true)}
            className="p-1"
            style={{ color: '#F2EEE5' }}
            aria-label="Abrir menú"
          >
            <Menu size={24} />
          </button>
          <Logo size={18} sub={false} />
          <Link
            href="/pedidos/nuevo"
            className="text-xs font-bold px-3 py-1.5 rounded-full"
            style={{ background: '#C9EE3A', color: '#161616' }}
          >
            + Pedido
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
