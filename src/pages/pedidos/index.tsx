import { useEffect, useState } from 'react'
import { supabase, Pedido, OrderStatus } from '@/lib/supabase'
import { EstadoBadge, PrioridadBadge } from '@/components/Badges'
import Link from 'next/link'
import { Plus, Search, Trash2, MessageSquarePlus, Pencil } from 'lucide-react'
import { format, parseISO } from 'date-fns'

const ESTADOS: { value: string; label: string }[] = [
  { value: '',               label: 'Todos los estados' },
  { value: 'pendiente',      label: 'Pendiente' },
  { value: 'estructura',     label: 'Estructura' },
  { value: 'tapizado',       label: 'Tapizado' },
  { value: 'costura',        label: 'Costura' },
  { value: 'control_calidad',label: 'Control calidad' },
  { value: 'listo',          label: 'Listo' },
  { value: 'entregado',      label: 'Entregado' },
]

// Filtros: la tela se guarda como "Asia Novo Bic Camel"; aquí se separa en tela ("Asia Novo Bic") y color ("Camel")
const FAMILIAS_TELA = ['Asia Novo Bic', 'Asia GTI', 'Terciopelo', 'Pacifik', 'Prana', 'Pranna']
const limpio = (t: any) => String(t || '').trim().replace(/\s+/g, ' ')
const titulo = (t: string) => t.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase())
function partirTela(m: any): { tela: string, color: string } {
  const t = limpio(m)
  if (!t || t === '.' || /^pendiente$/i.test(t)) return { tela: 'Sin definir', color: 'Sin definir' }
  const fam = FAMILIAS_TELA.find(f => t.toLowerCase().startsWith(f.toLowerCase() + ' ') || t.toLowerCase() === f.toLowerCase())
  if (fam) {
    const nombre = fam === 'Pranna' ? 'Prana' : fam
    return { tela: nombre, color: titulo(t.slice(fam.length).trim()) || 'Sin color' }
  }
  const partes = t.split(' ')
  return partes.length > 1 ? { tela: titulo(partes.slice(0, -1).join(' ')), color: titulo(partes[partes.length - 1]) } : { tela: titulo(t), color: 'Sin color' }
}
const EN_PRODUCCION = ['estructura', 'tapizado', 'costura', 'control_calidad']
const VISTAS: [string, string][] = [['activos', 'Activos'], ['pendiente', 'Pendientes'], ['produccion', 'En producción'], ['listo', 'Listos'], ['entregado', 'Entregados'], ['todos', 'Todos']]
function enVista(estado: string, vista: string) {
  if (vista === 'todos') return true
  if (vista === 'activos') return estado !== 'entregado' && estado !== 'cancelado'
  if (vista === 'produccion') return EN_PRODUCCION.includes(estado)
  return estado === vista
}
function opciones(lista: string[]) {
  const n: Record<string, number> = {}
  lista.forEach(v => { n[v] = (n[v] || 0) + 1 })
  return Object.keys(n).sort((a, b) => a.localeCompare(b, 'es')).map(v => ({ v, n: n[v] }))
}

const pesos = (n: any) => '$' + Math.round(Number(n || 0)).toLocaleString('es-CO')
const saldoDe = (p: any) => Math.max(0, Number(p.precio_venta || 0) - Number(p.abono || 0))
const ETAPA: Record<string, string> = { pendiente: 'Pendiente', estructura: 'Estructura', tapizado: 'Tapizado', costura: 'Costura', control_calidad: 'Control calidad', listo: 'Listo', entregado: 'Entregado', cancelado: 'Cancelado' }

function semaforo(fechaEntrega: string, estado: string) {
  if (estado === 'entregado') return null
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0)
  const entrega = new Date(fechaEntrega); entrega.setHours(0, 0, 0, 0)
  const dias = Math.ceil((entrega.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24))
  if (dias < 0) return { color: '#ef4444', titulo: `Vencido hace ${Math.abs(dias)} día(s)` }
  if (dias <= 3) return { color: '#f59e0b', titulo: `Vence en ${dias} día(s)` }
  return { color: '#22c55e', titulo: `${dias} día(s) restantes` }
}

export default function Pedidos() {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [vista, setVista] = useState('activos')
  const [fRef, setFRef] = useState('')
  const [fTela, setFTela] = useState('')
  const [fColor, setFColor] = useState('')
  const [soloVencidos, setSoloVencidos] = useState(false)
  const [eliminando, setEliminando] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<Pedido | null>(null)
  const [novedadesDe, setNovedadesDe] = useState<Pedido | null>(null)
  const [editando, setEditando] = useState<Pedido | null>(null)

  async function cargar() {
    setLoading(true)
    let q = supabase
      .from('pedidos')
      .select('*, cliente:clientes(*)')
      .order('fecha_entrega', { ascending: true })
    const { data } = await q
    setPedidos(data || [])
    setLoading(false)
  }

  useEffect(() => { cargar() }, [])

  // La búsqueda encuentra por número, producto, tela, o por nombre, cédula o teléfono del cliente
  const coincide = (p: any, b: string) => {
    const c: any = p.cliente || {}
    const digitos = b.replace(/\D/g, '')
    return p.numero.toLowerCase().includes(b) || p.tipo_sofa.toLowerCase().includes(b) || String(p.material || '').toLowerCase().includes(b)
      || String(c.nombre || '').toLowerCase().includes(b)
      || (digitos.length >= 5 && (String(c.cedula || '').replace(/\D/g, '').includes(digitos) || String(c.telefono || '').replace(/\D/g, '').includes(digitos)))
  }

  // Cada filtro muestra solo las opciones que existen con los demás filtros puestos
  const hoyIso = new Date().toISOString().slice(0, 10)
  const datosFiltro = pedidos.map(p => ({ p, ref: limpio(p.tipo_sofa), ...partirTela(p.material) }))
  const pasa = (x: any, sin = '') => {
    const b = busqueda.toLowerCase()
    return enVista(x.p.estado, vista)
      && (!fRef || sin === 'ref' || x.ref === fRef)
      && (!fTela || sin === 'tela' || x.tela === fTela)
      && (!fColor || sin === 'color' || x.color === fColor)
      && (!soloVencidos || (x.p.estado !== 'entregado' && String(x.p.fecha_entrega).slice(0, 10) < hoyIso))
      && (!b || coincide(x.p, b))
  }
  const optRef = opciones(datosFiltro.filter(x => pasa(x, 'ref')).map(x => x.ref))
  const optTela = opciones(datosFiltro.filter(x => pasa(x, 'tela')).map(x => x.tela))
  const optColor = opciones(datosFiltro.filter(x => pasa(x, 'color')).map(x => x.color))
  const filtrados = datosFiltro.filter(x => pasa(x)).map(x => x.p)
  const sofas = filtrados.reduce((a, p) => a + Number(p.cantidad || 1), 0)
  const conteoVista = (v: string) => datosFiltro.filter(x => enVista(x.p.estado, v) && (!fRef || x.ref === fRef) && (!fTela || x.tela === fTela) && (!fColor || x.color === fColor)).length
  const totVenta = filtrados.reduce((a, p) => a + Number(p.precio_venta || 0), 0)
  const totAbono = filtrados.reduce((a, p) => a + Math.min(Number((p as any).abono || 0), Number(p.precio_venta || 0)), 0)
  const totSaldo = filtrados.reduce((a, p) => a + saldoDe(p), 0)
  // Al buscar un cliente: su resumen con TODOS sus pedidos (también los entregados), para ver recaudo y saldo completos
  const b0 = busqueda.trim().toLowerCase()
  const idsClientes = b0.length >= 3 ? Array.from(new Set(pedidos.filter(p => coincide(p, b0)).map((p: any) => p.cliente_id).filter(Boolean))) : []
  const resumenClientes = idsClientes.length >= 1 && idsClientes.length <= 3 ? idsClientes.map(id => {
    const suyos = pedidos.filter((p: any) => p.cliente_id === id && p.estado !== 'cancelado')
    return { cliente: (suyos[0] as any)?.cliente || {}, pedidos: suyos }
  }) : []
  const hayFiltros = !!(fRef || fTela || fColor || soloVencidos || busqueda || vista !== 'activos')
  function limpiar() { setFRef(''); setFTela(''); setFColor(''); setSoloVencidos(false); setBusqueda(''); setVista('activos') }

  // Pedidos de una misma compra (varios productos) comparten "grupo" = número del primero
  const tamGrupo: Record<string, number> = {}
  pedidos.forEach((p: any) => { if (p.grupo) tamGrupo[p.grupo] = (tamGrupo[p.grupo] || 0) + 1 })

  async function cambiarEstado(id: string, nuevoEstado: OrderStatus) {
    await supabase.from('pedidos').update({ estado: nuevoEstado }).eq('id', id)
    cargar()
  }

  async function eliminarPedido(p: Pedido) {
    setEliminando(p.id)
    // Primero lo que depende del pedido (historial y programación); si no, la base no deja borrarlo
    await supabase.from('historial_estados').delete().eq('pedido_id', p.id)
    await supabase.from('programacion_produccion').delete().eq('pedido_id', p.id)
    const { error } = await supabase.from('pedidos').delete().eq('id', p.id)
    if (error) alert('No se pudo eliminar el pedido: ' + error.message)
    setEliminando(null)
    setConfirmar(null)
    cargar()
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {novedadesDe && <ModalNovedades pedido={novedadesDe} onClose={() => setNovedadesDe(null)} />}
      {editando && <ModalEditar pedido={editando} onClose={() => setEditando(null)} onGuardado={() => { setEditando(null); cargar() }} />}

      {confirmar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={() => setConfirmar(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-red-100 rounded-full p-2">
                <Trash2 size={18} className="text-red-600" />
              </div>
              <h3 className="font-semibold text-gray-800">¿Eliminar pedido?</h3>
            </div>
            <p className="text-sm text-gray-600 mb-1">
              Vas a eliminar el pedido <b className="text-purple-700">{confirmar.numero}</b> — {confirmar.tipo_sofa}
            </p>
            <p className="text-xs text-gray-400 mb-6">
              Esto también borrará su programación de producción. Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmar(null)} className="btn flex-1">
                Cancelar
              </button>
              <button
                onClick={() => eliminarPedido(confirmar)}
                disabled={eliminando === confirmar.id}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
              >
                {eliminando === confirmar.id ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-medium">Pedidos</h1>
        <Link href="/pedidos/nuevo" className="btn btn-primary">
          <Plus size={15} /> Nuevo pedido
        </Link>
      </div>

      <div className="space-y-3 mb-5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {VISTAS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setVista(k)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium border transition-colors ${vista === k ? 'bg-purple-700 text-white border-purple-700' : 'bg-white text-gray-700 border-gray-200 hover:border-purple-300'}`}>
              {l} <span className={vista === k ? 'opacity-80' : 'text-gray-400'}>{conteoVista(k)}</span>
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Buscar cliente, cédula, teléfono, pedido…" className="pl-9" value={busqueda} onChange={e => setBusqueda(e.target.value)} aria-label="Buscar" />
          </div>
          <select value={fRef} onChange={e => setFRef(e.target.value)} aria-label="Referencia">
            <option value="">Todas las referencias</option>
            {optRef.map(o => <option key={o.v} value={o.v}>{o.v} ({o.n})</option>)}
            {fRef && !optRef.some(o => o.v === fRef) && <option value={fRef}>{fRef} (0)</option>}
          </select>
          <select value={fTela} onChange={e => { setFTela(e.target.value); setFColor('') }} aria-label="Tela">
            <option value="">Todas las telas</option>
            {optTela.map(o => <option key={o.v} value={o.v}>{o.v} ({o.n})</option>)}
            {fTela && !optTela.some(o => o.v === fTela) && <option value={fTela}>{fTela} (0)</option>}
          </select>
          <select value={fColor} onChange={e => setFColor(e.target.value)} aria-label="Color">
            <option value="">Todos los colores</option>
            {optColor.map(o => <option key={o.v} value={o.v}>{o.v} ({o.n})</option>)}
            {fColor && !optColor.some(o => o.v === fColor) && <option value={fColor}>{fColor} (0)</option>}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" style={{ width: 'auto' }} checked={soloVencidos} onChange={e => setSoloVencidos(e.target.checked)} /> Solo vencidos 🔴</label>
          {hayFiltros && <button type="button" onClick={limpiar} className="text-purple-700 underline">Limpiar filtros</button>}
          <span className="ml-auto font-medium text-gray-700">{sofas} {sofas === 1 ? 'sofá' : 'sofás'} en {filtrados.length} {filtrados.length === 1 ? 'pedido' : 'pedidos'}</span>
        </div>
      </div>

      {resumenClientes.map(r => <TarjetaCliente key={(r.cliente as any).id || (r.cliente as any).nombre} cliente={r.cliente} pedidos={r.pedidos} abrir={(p: any) => setEditando(p)} />)}

      {filtrados.length > 0 && resumenClientes.length === 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
          <div className="card py-3"><div className="text-xs text-gray-500">Total vendido</div><div className="text-lg font-semibold">{pesos(totVenta)}</div></div>
          <div className="card py-3"><div className="text-xs text-gray-500">Recaudado</div><div className="text-lg font-semibold text-green-700">{pesos(totAbono)}</div></div>
          <div className="card py-3"><div className="text-xs text-gray-500">Saldo por cobrar</div><div className={`text-lg font-semibold ${totSaldo > 0 ? 'text-red-600' : 'text-green-700'}`}>{pesos(totSaldo)}</div></div>
        </div>
      )}

      <div className="card p-0 overflow-x-auto">
        {loading ? (
          <p className="p-6 text-sm text-gray-400 text-center">Cargando...</p>
        ) : filtrados.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-gray-400 mb-3">No hay pedidos con ese criterio.</p>
            <Link href="/pedidos/nuevo" className="btn btn-primary">
              <Plus size={14} /> Crear primer pedido
            </Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Producto</th>
                <th>Tela / Color</th>
                <th>Fecha pedido</th>
                <th>Entrega</th>
                <th>Prioridad</th>
                <th>Estado</th>
                <th>Valor / Saldo</th>
                <th>Avanzar etapa</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(p => {
                const s = semaforo(p.fecha_entrega, p.estado)
                return (
                  <tr key={p.id}>
                    <td>
                      <button type="button" onClick={() => setEditando(p)} className="font-medium text-purple-700 hover:underline">{p.numero}</button>
                      {(p as any).grupo && tamGrupo[(p as any).grupo] > 1 && (
                        <div className="text-xs text-gray-500 whitespace-nowrap">
                          {(p as any).grupo === p.numero ? `Compra de ${tamGrupo[(p as any).grupo]} productos` : `Va con ${(p as any).grupo}`}
                        </div>
                      )}
                    </td>
                    <td>
                      {(p.cliente as any)?.nombre || '—'}
                      {(p as any).canal && <div className="text-xs text-gray-500">{({ tienda_85: 'Tienda 85', whatsapp: 'WhatsApp', instagram: 'Instagram', falabella: 'Falabella', web: 'Página web' } as any)[(p as any).canal] || (p as any).canal}</div>}
                    </td>
                    <td>{p.tipo_sofa}</td>
                    <td className="text-gray-500">{(() => { const t = partirTela(p.material); return <><div className="whitespace-nowrap">{t.tela}</div><div className="text-xs font-medium text-gray-700">{t.color}</div></> })()}</td>
                    <td className="text-sm text-gray-500">
                      {(p as any).fecha_pedido ? format(parseISO((p as any).fecha_pedido), 'dd/MM/yyyy') : '—'}
                    </td>
                    <td className="text-sm">
                      <div className="flex items-center gap-1.5">
                        {s && (
                          <span
                            title={s.titulo}
                            style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, display: 'inline-block', flexShrink: 0 }}
                          />
                        )}
                        {format(parseISO(p.fecha_entrega), 'dd/MM/yyyy')}
                      </div>
                    </td>
                    <td><PrioridadBadge prioridad={p.prioridad} /></td>
                    <td><EstadoBadge estado={p.estado} /></td>
                    <td className="whitespace-nowrap">
                      <div className="font-medium">{pesos(p.precio_venta)}</div>
                      <div className="text-xs text-gray-500">Abonó {pesos(Math.min(Number((p as any).abono || 0), Number(p.precio_venta || 0)))}</div>
                      {saldoDe(p) > 0 ? <div className="text-xs font-semibold text-red-600">Debe {pesos(saldoDe(p))}</div> : <div className="text-xs font-semibold text-green-700">✓ Pagado</div>}
                    </td>
                    <td>
                      {p.estado !== 'entregado' && (
                        <select
                          className="text-xs py-1 w-36"
                          value={p.estado}
                          onChange={e => cambiarEstado(p.id, e.target.value as OrderStatus)}
                        >
                          {ESTADOS.filter(e => e.value).map(e =>
                            <option key={e.value} value={e.value}>{e.label}</option>
                          )}
                        </select>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <button
                        onClick={() => setEditando(p)}
                        className="text-gray-400 hover:text-purple-600 transition-colors p-1 rounded mr-1"
                        title="Editar pedido"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => setNovedadesDe(p)}
                        className="text-gray-400 hover:text-purple-600 transition-colors p-1 rounded mr-1"
                        title="Novedades para el cliente"
                      >
                        <MessageSquarePlus size={15} />
                      </button>
                      <button
                        onClick={() => setConfirmar(p)}
                        className="text-red-400 hover:text-red-600 transition-colors p-1 rounded"
                        title="Eliminar pedido"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-xs text-gray-400 mt-3">{sofas} sofás en {filtrados.length} pedidos</p>
    </div>
  )
}

/* Resumen de un cliente al buscarlo: cuánto ha comprado, cuánto ha pagado y cuánto debe, con todos sus pedidos */
function TarjetaCliente({ cliente, pedidos, abrir }: { cliente: any, pedidos: any[], abrir: (p: any) => void }) {
  const total = pedidos.reduce((a, p) => a + Number(p.precio_venta || 0), 0)
  const abonado = pedidos.reduce((a, p) => a + Math.min(Number(p.abono || 0), Number(p.precio_venta || 0)), 0)
  const saldo = pedidos.reduce((a, p) => a + saldoDe(p), 0)
  const pct = total > 0 ? Math.round(abonado / total * 100) : 0
  const entregados = pedidos.filter(p => p.estado === 'entregado').length
  const tel = String(cliente.telefono || '').replace(/\D/g, '')
  const telWa = tel.length === 10 ? '57' + tel : tel
  return (
    <div className="card mb-4 space-y-4" style={{ borderLeft: `4px solid ${saldo > 0 ? '#dc2626' : '#16a34a'}` }}>
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <div className="text-lg font-semibold">{cliente.nombre || 'Cliente'}</div>
          <div className="text-sm text-gray-500">
            {[cliente.cedula && `CC/NIT ${cliente.cedula}`, cliente.telefono, cliente.ciudad].filter(Boolean).join(' · ')}
          </div>
          <div className="text-sm text-gray-500">{pedidos.length} {pedidos.length === 1 ? 'pedido' : 'pedidos'} · {entregados} entregado{entregados === 1 ? '' : 's'}</div>
        </div>
        {telWa && <a className="btn" href={`https://wa.me/${telWa}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-gray-50 py-3"><div className="text-xs text-gray-500">Total compra</div><div className="text-xl font-semibold">{pesos(total)}</div></div>
        <div className="rounded-lg bg-green-50 py-3"><div className="text-xs text-gray-500">Recaudado</div><div className="text-xl font-semibold text-green-700">{pesos(abonado)}</div></div>
        <div className={`rounded-lg py-3 ${saldo > 0 ? 'bg-red-50' : 'bg-green-50'}`}><div className="text-xs text-gray-500">Saldo</div><div className={`text-xl font-semibold ${saldo > 0 ? 'text-red-600' : 'text-green-700'}`}>{saldo > 0 ? pesos(saldo) : '✓ $0'}</div></div>
      </div>
      <div>
        <div className="h-2 rounded-full bg-gray-100 overflow-hidden"><div className="h-full bg-green-600" style={{ width: `${pct}%` }} /></div>
        <div className="text-xs text-gray-500 mt-1">Ha pagado el {pct}%</div>
      </div>
      <div className="divide-y divide-gray-100 text-sm">
        {pedidos.map(p => (
          <button key={p.id} type="button" onClick={() => abrir(p)} className="w-full flex flex-wrap justify-between gap-2 py-2 text-left hover:bg-gray-50">
            <span><b className="text-purple-700">{p.numero}</b> · {p.tipo_sofa} · {partirTela(p.material).tela} {partirTela(p.material).color}</span>
            <span className="text-gray-500">{ETAPA[p.estado] || p.estado} · entrega {String(p.fecha_entrega || '').slice(0, 10).split('-').reverse().join('/')}</span>
            <span className={`w-full sm:w-auto font-medium ${saldoDe(p) > 0 ? 'text-red-600' : 'text-green-700'}`}>{saldoDe(p) > 0 ? `Debe ${pesos(saldoDe(p))} de ${pesos(p.precio_venta)}` : `✓ Pagado ${pesos(p.precio_venta)}`}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* Novedades que el cliente ve en /seguimiento */
function ModalNovedades({ pedido, onClose }: { pedido: Pedido, onClose: () => void }) {
  const [lista, setLista] = useState<any[]>([])
  const [texto, setTexto] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)

  async function cargar() {
    const { data, error: e } = await supabase.from('pedido_novedades').select('*').eq('pedido_id', pedido.id).order('created_at', { ascending: false })
    if (e) setError('No se pudieron cargar las novedades.')
    setLista(data || [])
  }
  useEffect(() => { cargar() }, [])

  async function agregar(e: React.FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    setGuardando(true); setError(null)
    const { error: err } = await supabase.from('pedido_novedades').insert({ pedido_id: pedido.id, texto: texto.trim(), origen: 'manual' })
    setGuardando(false)
    if (err) { setError('No se pudo guardar: ' + err.message); return }
    setTexto(''); cargar()
  }
  async function alternar(n: any) {
    await supabase.from('pedido_novedades').update({ visible_cliente: !n.visible_cliente }).eq('id', n.id)
    cargar()
  }
  const link = 'https://seguimiento.mrchester.com.co'
  const cliente: any = (pedido as any).cliente
  const tel = String(cliente?.telefono || '').replace(/\D/g, '')
  const telWa = tel.length === 10 ? '57' + tel : tel
  const msg = `Hola ${String(cliente?.nombre || '').split(' ')[0]}, puedes ver cómo va tu sofá ${pedido.numero} aquí: ${link} (solo escribe tu número de cédula).`
  async function copiarLink() {
    try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch (e) {}
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
      <div className="bg-white rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-lg p-5 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-start gap-3">
          <div>
            <h3 className="font-semibold text-gray-800">Novedades · {pedido.numero}</h3>
            <p className="text-xs text-gray-500">{cliente?.nombre} · {pedido.tipo_sofa}. El cliente las ve en el seguimiento con su cédula.</p>
          </div>
          <button onClick={onClose} className="text-gray-400 text-xl leading-none">×</button>
        </div>
        <form onSubmit={agregar} className="space-y-2">
          <textarea rows={2} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ej: Ya llegó tu tela, empezamos el tapizado esta semana." />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn btn-primary w-full justify-center" disabled={guardando}>{guardando ? 'Guardando…' : 'Publicar novedad'}</button>
        </form>
        <div className="space-y-2">
          {lista.length === 0 && <p className="text-sm text-gray-400">Todavía no hay novedades. Las de cambio de etapa y de fecha salen solas.</p>}
          {lista.map(n => (
            <div key={n.id} className={`rounded-lg border p-3 text-sm ${n.visible_cliente ? 'border-gray-100' : 'border-dashed border-gray-200 opacity-60'}`}>
              <div>{n.texto}</div>
              <div className="flex justify-between items-center mt-1 text-xs text-gray-400">
                <span>{new Date(n.created_at).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {n.origen === 'auto' ? 'automática' : 'manual'}</span>
                <button onClick={() => alternar(n)} className="underline">{n.visible_cliente ? 'Ocultar al cliente' : 'Mostrar al cliente'}</button>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-100 pt-3 space-y-2">
          <p className="text-xs text-gray-500">Link de seguimiento para el cliente:</p>
          <div className="flex gap-2">
            <button onClick={copiarLink} className="btn flex-1 justify-center">{copiado ? '✓ Copiado' : 'Copiar link'}</button>
            {tel && <a className="btn flex-1 justify-center" href={`https://wa.me/${telWa}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>}
          </div>
        </div>
      </div>
    </div>
  )
}

/* Editar un pedido: producto, tela, precio, fechas, canal y datos del cliente */
const CANALES_ED: [string, string][] = [['tienda_85', 'Tienda 85'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['falabella', 'Falabella'], ['web', 'Página web']]
const ETIQ: Record<string, string> = { tipo_sofa: 'producto', material: 'tela', cantidad: 'cantidad', precio_venta: 'precio', fecha_pedido: 'fecha del pedido', fecha_entrega: 'fecha de entrega', canal: 'canal', prioridad: 'prioridad', observaciones: 'observaciones', factura_iva: 'factura con IVA', nombre: 'nombre', cedula: 'documento', telefono: 'teléfono', email: 'correo', direccion: 'dirección', ciudad: 'ciudad' }

function L({ t, id, children }: any) { return <div><label htmlFor={id} className="text-xs text-gray-500 mb-1 block">{t}</label>{children}</div> }

function ModalEditar({ pedido, onClose, onGuardado }: { pedido: Pedido, onClose: () => void, onGuardado: () => void }) {
  const p: any = pedido
  const c: any = p.cliente || {}
  const [productos, setProductos] = useState<any[]>([])
  const [telas, setTelas] = useState<any[]>([])
  const [f, setF] = useState<any>({
    tipo_sofa: p.tipo_sofa || '', material: p.material || '', cantidad: p.cantidad || 1, precio_venta: String(Math.round(Number(p.precio_venta || 0))),
    fecha_pedido: String(p.fecha_pedido || '').slice(0, 10), fecha_entrega: String(p.fecha_entrega || '').slice(0, 10),
    canal: p.canal || '', prioridad: p.prioridad || 'normal', observaciones: p.observaciones || '', factura_iva: !!p.factura_iva,
  })
  const [cl, setCl] = useState<any>({ nombre: c.nombre || '', cedula: c.cedula || '', telefono: c.telefono || '', email: c.email || '', direccion: c.direccion || '', ciudad: c.ciudad || '' })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hecho, setHecho] = useState<any>(null)
  const [correo, setCorreo] = useState('')
  useEffect(() => {
    supabase.from('productos').select('referencia').order('categoria').order('referencia').then(({ data }) => setProductos(data || []))
    supabase.from('materiales').select('nombre').eq('unidad', 'metro').order('nombre').then(({ data }) => setTelas(data || []))
  }, [])
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }))
  const setC = (k: string, v: any) => setCl((x: any) => ({ ...x, [k]: v }))

  async function guardar() {
    if (!f.tipo_sofa.trim()) { setError('Escribe el producto.'); return }
    if (!(Number(f.precio_venta) > 0)) { setError('El precio debe ser mayor a 0.'); return }
    if (!f.fecha_entrega) { setError('Pon la fecha de entrega.'); return }
    if (Number(f.precio_venta) < Number(p.abono || 0)) { setError(`El precio no puede ser menor a lo que ya abonó (${'$' + Math.round(Number(p.abono)).toLocaleString('es-CO')}).`); return }
    setGuardando(true); setError(null)
    const nuevo: any = { ...f, cantidad: Number(f.cantidad) || 1, precio_venta: Number(f.precio_venta), canal: f.canal || null }
    const antes: any = { ...p, precio_venta: Number(p.precio_venta), cantidad: Number(p.cantidad), fecha_pedido: String(p.fecha_pedido || '').slice(0, 10), fecha_entrega: String(p.fecha_entrega || '').slice(0, 10), factura_iva: !!p.factura_iva }
    const cambiosP = Object.keys(nuevo).filter(k => String(nuevo[k] ?? '') !== String(antes[k] ?? ''))
    const cambiosC = Object.keys(cl).filter(k => String(cl[k] ?? '') !== String(c[k] ?? ''))
    if (!cambiosP.length && !cambiosC.length) { onClose(); return }
    if (cambiosP.length) {
      const { error: e } = await supabase.from('pedidos').update(Object.fromEntries(cambiosP.map(k => [k, nuevo[k]]))).eq('id', p.id)
      if (e) { setError('No se pudo guardar: ' + e.message); setGuardando(false); return }
    }
    if (cambiosC.length && p.cliente_id) {
      const { error: e } = await supabase.from('clientes').update(Object.fromEntries(cambiosC.map(k => [k, cl[k].trim ? cl[k].trim() : cl[k]]))).eq('id', p.cliente_id)
      if (e) { setError('No se pudo guardar el cliente: ' + e.message); setGuardando(false); return }
    }
    const detalle = [...cambiosP.map(k => `${ETIQ[k] || k}: ${antes[k] ?? '—'} → ${nuevo[k] ?? '—'}`), ...cambiosC.map(k => `${ETIQ[k] || k} del cliente`)].join('; ')
    await supabase.from('historial_estados').insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: `Editado: ${detalle}`.slice(0, 900) })
    setGuardando(false)
    setHecho({ cambiosP, cambiosC, nuevo })
  }

  // Avisar al cliente que se corrigió su pedido
  const MESES_C = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  const fLarga = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MESES_C[m - 1]}` }
  const VISIBLES: Record<string, (v: any) => string> = {
    tipo_sofa: v => `Producto: ${v}`, material: v => `Tela: ${v}`, cantidad: v => `Cantidad: ${v}`,
    precio_venta: v => `Valor total: $${Math.round(Number(v)).toLocaleString('es-CO')}`, fecha_entrega: v => `Fecha de entrega: ${fLarga(v)}`,
    observaciones: v => `Detalles: ${v}`,
  }
  const VIS_C: Record<string, string> = { nombre: 'Nombre', cedula: 'Documento', telefono: 'Teléfono', email: 'Correo', direccion: 'Dirección de entrega', ciudad: 'Ciudad' }
  function mensajeWa() {
    if (!hecho) return ''
    const lineas = [...hecho.cambiosP.filter((k: string) => VISIBLES[k]).map((k: string) => '• ' + VISIBLES[k](hecho.nuevo[k])), ...hecho.cambiosC.map((k: string) => `• ${VIS_C[k]}: ${cl[k]}`)]
    return ['♛ *MR. CHESTER* ♛', '', `Hola, ${String(cl.nombre || '').trim().split(/\s+/)[0]} 👋`, '', `Te confirmamos que actualizamos los datos de tu pedido *${p.grupo || p.numero}*:`, ...lineas, '',
      cl.email ? 'También te enviamos a tu correo el comprobante actualizado.' : '', 'Si ves algo que no esté bien, escríbenos por aquí y lo corregimos. 🙌', '*Equipo Mr. Chester*'].filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n')
  }
  // Enviar (o reenviar) la confirmación original del pedido, sin editar nada
  const [conf, setConf] = useState('')
  async function enviarConfirmacion() {
    if (!c.email) return
    setConf('enviando')
    const g = p.grupo || p.numero
    const { data: lista } = await supabase.from('pedidos').select('*').or(`grupo.eq.${g},numero.eq.${g}`).neq('estado', 'cancelado').order('numero')
    const items = lista && lista.length ? lista : [p]
    const resumen = { ...items[0], numero: g, precio_venta: items.reduce((a: number, x: any) => a + Number(x.precio_venta || 0), 0), abono: items.reduce((a: number, x: any) => a + Number(x.abono || 0), 0) }
    const { data: cli } = await supabase.from('clientes').select('*').eq('id', p.cliente_id).single()
    try {
      const r = await fetch('/api/enviar-confirmacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pedido: resumen, cliente: cli, items }) })
      const j = await r.json().catch(() => ({}))
      const ok = !!j.cliente_ok
      setConf(ok ? 'ok' : 'error')
      await supabase.from('historial_estados').insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: ok ? `Confirmación enviada a ${cli?.email}` : `No se pudo enviar la confirmación: ${j.error || 'sin detalle'}` })
    } catch (e) { setConf('error') }
  }

  // Disculpa de fin de año (dic 2026): 10% sobre el saldo o, si ya pagó, transporte gratis
  const MARCA_DISC = '[Disculpa dic 2026]'
  const [disc, setDisc] = useState('')
  const yaDisc = String(p.observaciones || '').includes(MARCA_DISC)
  const saldoP = Math.max(0, Number(p.precio_venta || 0) - Number(p.abono || 0))
  const fechaDisc = String(p.fecha_entrega || '').slice(0, 10)
  const hoyISO = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
  const fechaVieja = !!fechaDisc && fechaDisc < hoyISO
  async function enviarDisculpa() {
    if (!c.email || yaDisc) return
    setDisc('enviando')
    const g = p.grupo || p.numero
    const { data: lista } = await supabase.from('pedidos').select('*').or(`grupo.eq.${g},numero.eq.${g}`).neq('estado', 'cancelado').order('numero')
    const items: any[] = lista && lista.length ? lista : [p]
    if (items.some(x => String(x.observaciones || '').includes(MARCA_DISC))) { setDisc('ya'); return }
    const { data: cli } = await supabase.from('clientes').select('*').eq('id', p.cliente_id).single()
    const conDesc = items.map(x => { const sx = Math.max(0, Number(x.precio_venta || 0) - Number(x.abono || 0)); return { x, sx, d: Math.round(sx * 0.10) } })
    const saldo = conDesc.reduce((a, y) => a + y.sx, 0)
    const descuento = conDesc.reduce((a, y) => a + y.d, 0)
    const fechas = items.map(x => String(x.fecha_entrega || '').slice(0, 10)).filter(Boolean).sort()
    try {
      const r = await fetch('/api/enviar-disculpa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cliente: cli, numero: g, saldo, descuento, nuevoSaldo: saldo - descuento, fecha: fechas[fechas.length - 1] || '' }) })
      const j = await r.json().catch(() => ({}))
      if (!j.cliente_ok) {
        setDisc('error')
        await supabase.from('historial_estados').insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: `No se pudo enviar la disculpa: ${j.error || 'sin detalle'}` })
        return
      }
      // Solo si el correo salió: se aplica el beneficio en el pedido
      for (const y of conDesc) {
        const nota = saldo > 0 ? (y.d > 0 ? `${MARCA_DISC} Descuento 10% del saldo: -$${y.d.toLocaleString('es-CO')}` : MARCA_DISC) : `${MARCA_DISC} Transporte gratis`
        const cambios: any = { observaciones: [String(y.x.observaciones || '').trim(), nota].filter(Boolean).join(' · ') }
        if (y.d > 0) cambios.precio_venta = Number(y.x.precio_venta) - y.d
        await supabase.from('pedidos').update(cambios).eq('id', y.x.id)
      }
      await supabase.from('historial_estados').insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: saldo > 0 ? `Disculpa enviada a ${cli?.email}: 10% sobre el saldo, de $${saldo.toLocaleString('es-CO')} a $${(saldo - descuento).toLocaleString('es-CO')}` : `Disculpa enviada a ${cli?.email}: transporte gratis` })
      setDisc('ok')
    } catch (e) { setDisc('error') }
  }

  async function reenviarCorreo() {
    setCorreo('enviando')
    const g = p.grupo || p.numero
    const { data: lista } = await supabase.from('pedidos').select('*').or(`grupo.eq.${g},numero.eq.${g}`).neq('estado', 'cancelado').order('numero')
    const items = (lista || [p]).map((x: any) => x.id === p.id ? { ...x, ...hecho.nuevo } : x)
    const primero = items[0]
    const resumen = { ...primero, numero: g, precio_venta: items.reduce((a: number, x: any) => a + Number(x.precio_venta || 0), 0), abono: items.reduce((a: number, x: any) => a + Number(x.abono || 0), 0) }
    const { data: cli } = await supabase.from('clientes').select('*').eq('id', p.cliente_id).single()
    try {
      const r = await fetch('/api/enviar-confirmacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pedido: resumen, cliente: cli, items, corregido: true }) })
      const j = await r.json().catch(() => ({}))
      const ok = !!j.cliente_ok
      setCorreo(ok ? 'ok' : 'error')
      await supabase.from('historial_estados').insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, nota: ok ? `Comprobante actualizado enviado a ${cli?.email}` : `No se pudo enviar el comprobante actualizado: ${j.error || 'sin detalle'}` })
    } catch (e) { setCorreo('error') }
  }

  if (hecho) {
    const tel = String(cl.telefono || '').replace(/\D/g, '')
    const telWa = tel.length === 10 ? '57' + tel : tel
    const visibles = hecho.cambiosP.some((k: string) => VISIBLES[k]) || hecho.cambiosC.length > 0
    return (
      <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onGuardado}>
        <div className="bg-white rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-lg p-5 space-y-4" onClick={e => e.stopPropagation()} role="dialog" aria-label="Pedido guardado">
          <h3 className="font-semibold text-green-700">✓ {p.numero} guardado</h3>
          {visibles ? <>
            <p className="text-sm text-gray-600">¿Le avisas al cliente que se corrigió su pedido?</p>
            {telWa && <a className="btn w-full text-center block" style={{ background: '#25D366', color: '#fff', borderColor: '#25D366' }} href={`https://wa.me/${telWa}?text=${encodeURIComponent(mensajeWa())}`} target="_blank" rel="noreferrer">💬 Avisar por WhatsApp</a>}
            {cl.email ? (
              <button className="btn w-full justify-center" disabled={correo === 'enviando' || correo === 'ok'} onClick={reenviarCorreo}>
                {correo === 'enviando' ? 'Enviando…' : correo === 'ok' ? `✓ Comprobante enviado a ${cl.email}` : correo === 'error' ? 'No se pudo enviar · reintentar' : '📧 Enviar comprobante actualizado por correo'}
              </button>
            ) : <p className="text-xs text-gray-500">El cliente no tiene correo registrado.</p>}
            <details className="text-xs text-gray-500"><summary className="cursor-pointer">Ver el mensaje de WhatsApp</summary><pre className="whitespace-pre-wrap font-sans mt-2 bg-gray-50 border border-gray-200 rounded-lg p-2">{mensajeWa()}</pre></details>
          </> : <p className="text-sm text-gray-600">Los cambios son internos (canal, prioridad, factura o fecha del pedido); no hace falta avisarle al cliente.</p>}
          <button className="btn w-full justify-center" onClick={onGuardado}>Cerrar</button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
      <div className="bg-white rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-lg p-5 space-y-4 max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()} role="dialog" aria-label="Editar pedido">
        <div className="flex justify-between items-start gap-3">
          <div>
            <h3 className="font-semibold text-gray-800">Editar {p.numero}</h3>
            <p className="text-xs text-gray-500">Los cambios quedan anotados en el historial del pedido.</p>
          </div>
          <button onClick={onClose} className="text-gray-400 text-2xl leading-none" aria-label="Cerrar">×</button>
        </div>

        {c.email ? (
          <button className="btn w-full justify-center" disabled={conf === 'enviando' || conf === 'ok'} onClick={enviarConfirmacion}>
            {conf === 'enviando' ? 'Enviando…' : conf === 'ok' ? `✓ Confirmación enviada a ${c.email}` : conf === 'error' ? 'No se pudo enviar · reintentar' : '📧 Enviar confirmación del pedido por correo'}
          </button>
        ) : <p className="text-xs text-gray-500">El cliente no tiene correo registrado: agrégalo abajo, guarda y vuelve a abrir.</p>}

        {c.email && (
          <div className="rounded-xl border p-3 space-y-2" style={{ borderColor: '#C9A84C', background: '#FBF7EC' }}>
            <p className="text-sm font-semibold text-gray-800">🤎 Disculpa de fin de año</p>
            {yaDisc || disc === 'ya' ? <p className="text-sm text-green-700">✓ Ya se le envió la disculpa a este pedido.</p> : <>
              <p className="text-xs text-gray-600">{saldoP > 0 ? <>Saldo {pesos(saldoP)} → con el 10%: <strong>{pesos(saldoP - Math.round(saldoP * 0.10))}</strong></> : <>Ya está pago: se le ofrece <strong>transporte gratis</strong>.</>} {fechaDisc && <>· Nueva entrega: <strong>{fechaDisc}</strong></>}</p>
              {fechaVieja && <p className="text-xs text-red-600">La fecha de entrega ya pasó. Cámbiala abajo, guarda y vuelve a abrir antes de enviar.</p>}
              <button className="btn w-full justify-center" disabled={disc === 'enviando' || disc === 'ok' || fechaVieja} onClick={enviarDisculpa}>
                {disc === 'enviando' ? 'Enviando…' : disc === 'ok' ? `✓ Disculpa enviada a ${c.email}` : disc === 'error' ? 'No se pudo enviar · reintentar' : '📧 Enviar disculpa por correo'}
              </button>
              {disc === 'ok' && <p className="text-xs text-gray-500">{saldoP > 0 ? 'El descuento ya quedó aplicado en el precio del pedido.' : 'El transporte gratis quedó anotado en las observaciones.'} Cierra y vuelve a abrir para verlo.</p>}
            </>}
          </div>
        )}

        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Producto</p>
        <L t="Referencia" id="e-ref">
          <input id="e-ref" list="e-refs" value={f.tipo_sofa} onChange={e => set('tipo_sofa', e.target.value)} />
          <datalist id="e-refs">{productos.map(x => <option key={x.referencia} value={x.referencia} />)}</datalist>
        </L>
        <L t="Tela / material" id="e-tela">
          <input id="e-tela" list="e-telas" value={f.material} onChange={e => set('material', e.target.value)} />
          <datalist id="e-telas">{telas.map(x => <option key={x.nombre} value={x.nombre} />)}</datalist>
        </L>
        <div className="grid grid-cols-2 gap-3">
          <L t="Cantidad" id="e-cant"><input id="e-cant" type="number" min="1" inputMode="numeric" value={f.cantidad} onChange={e => set('cantidad', e.target.value)} /></L>
          <L t="Precio total COP" id="e-precio"><input id="e-precio" inputMode="numeric" value={f.precio_venta} onChange={e => set('precio_venta', e.target.value.replace(/\D/g, ''))} /></L>
        </div>
        <p className="text-xs text-gray-500 -mt-2">Abonado: ${Math.round(Number(p.abono || 0)).toLocaleString('es-CO')}. Los pagos se registran en Despachos.</p>

        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 pt-1">Fechas y canal</p>
        <div className="grid grid-cols-2 gap-3">
          <L t="Fecha del pedido" id="e-fp"><input id="e-fp" type="date" value={f.fecha_pedido} onChange={e => set('fecha_pedido', e.target.value)} /></L>
          <L t="Fecha de entrega" id="e-fe"><input id="e-fe" type="date" value={f.fecha_entrega} onChange={e => set('fecha_entrega', e.target.value)} /></L>
        </div>
        {f.fecha_entrega !== String(p.fecha_entrega || '').slice(0, 10) && <p className="text-xs text-amber-700 -mt-2">Para avisarle al cliente la nueva fecha (y revisar que haya cupo), es mejor hacerlo desde Atención al cliente.</p>}
        <div className="grid grid-cols-2 gap-3">
          <L t="Canal" id="e-canal">
            <select id="e-canal" value={f.canal} onChange={e => set('canal', e.target.value)}>
              <option value="">Sin canal</option>
              {CANALES_ED.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </L>
          <L t="Prioridad" id="e-prio">
            <select id="e-prio" value={f.prioridad} onChange={e => set('prioridad', e.target.value)}>
              <option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option>
            </select>
          </L>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" style={{ width: 'auto' }} checked={f.factura_iva} onChange={e => set('factura_iva', e.target.checked)} /> Factura con IVA</label>
        <L t="Observaciones" id="e-obs"><textarea id="e-obs" rows={2} value={f.observaciones} onChange={e => set('observaciones', e.target.value)} /></L>

        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 pt-1">Cliente</p>
        <L t="Nombre" id="e-nom"><input id="e-nom" value={cl.nombre} onChange={e => setC('nombre', e.target.value)} /></L>
        <div className="grid grid-cols-2 gap-3">
          <L t="Cédula / NIT" id="e-ced"><input id="e-ced" inputMode="numeric" value={cl.cedula} onChange={e => setC('cedula', e.target.value)} /></L>
          <L t="Teléfono" id="e-tel"><input id="e-tel" inputMode="tel" value={cl.telefono} onChange={e => setC('telefono', e.target.value)} /></L>
        </div>
        <L t="Correo" id="e-mail"><input id="e-mail" type="email" value={cl.email} onChange={e => setC('email', e.target.value)} /></L>
        <L t="Dirección" id="e-dir"><input id="e-dir" value={cl.direccion} onChange={e => setC('direccion', e.target.value)} /></L>
        <L t="Ciudad" id="e-ciu"><input id="e-ciu" value={cl.ciudad} onChange={e => setC('ciudad', e.target.value)} /></L>
        <p className="text-xs text-gray-500 -mt-2">Los datos del cliente se cambian en todos sus pedidos.</p>

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button className="btn flex-1" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary flex-1 justify-center" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </div>
    </div>
  )
}
