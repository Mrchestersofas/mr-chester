// Archivo: src/pages/archivo.jsx
// 🗄️ Archivo de empresas (solo Joseph): todo lo aprobado de cada empresa queda guardado aquí
// (contratos, cambios de marca, menús, presentaciones, planes, correos…), con su versión, enlace, archivo y texto.
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'

const EMPRESAS = [
  ['mr_chester', '🛋️', 'Mr. Chester'],
  ['mr_nuts', '🥜', 'Mr Nuts'],
  ['gunter', '🌭', 'Günter'],
  ['campus360', '🏫', 'Campus 360'],
  ['mentoria', '🎓', 'MentorIA 360'],
  ['colegio', '📚', 'Colegio'],
  ['barmitzva', '✡️', 'Bar Mitzvah Jacky'],
  ['personal', '👤', 'Personal'],
]
const TIPOS = [
  ['contrato', '📜', 'Contrato'], ['marca', '🎨', 'Marca y logo'], ['menu', '🍽️', 'Menú'], ['presentacion', '📊', 'Presentación'],
  ['documento', '📄', 'Documento'], ['diseno', '🖼️', 'Diseño'], ['politica', '📘', 'Política'], ['correo', '✉️', 'Correo'],
  ['plan', '🎯', 'Plan'], ['otro', '🗂️', 'Otro'],
]
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fecha = iso => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} ${MESES[m - 1]} ${y}` }
const hoyISO = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
const emp = k => EMPRESAS.find(e => e[0] === k) || ['', '🗂️', k]
const tipo = k => TIPOS.find(t => t[0] === k) || TIPOS[TIPOS.length - 1]
const limpio = n => String(n || 'archivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-80)

async function subir(item, file) {
  const ruta = `${item.empresa}/${item.id}-${Date.now()}-${limpio(file.name)}`
  const { error } = await supabase.storage.from('archivo').upload(ruta, file, { contentType: file.type || 'application/octet-stream', upsert: false })
  if (error) throw error
  const { error: e2 } = await supabase.from('archivo').update({ archivo_path: ruta }).eq('id', item.id)
  if (e2) throw e2
  if (item.archivo_path) await supabase.storage.from('archivo').remove([item.archivo_path])
  return ruta
}
async function abrirArchivo(ruta) {
  const { data, error } = await supabase.storage.from('archivo').createSignedUrl(ruta, 600)
  if (error) { alert('No se pudo abrir el archivo: ' + error.message); return }
  window.open(data.signedUrl, '_blank')
}

export default function Archivo() {
  const [puede, setPuede] = useState(null)
  const [items, setItems] = useState([])
  const [empresa, setEmpresa] = useState('todas')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [carpeta, setCarpeta] = useState('')
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(null)
  const [verAnt, setVerAnt] = useState({})
  const [nuevo, setNuevo] = useState(false)
  const [error, setError] = useState('')

  async function cargar() {
    const { data: ok } = await supabase.rpc('archivo_puede')
    setPuede(!!ok)
    if (!ok) return
    const { data, error: er } = await supabase.from('archivo').select('*').order('aprobado_el', { ascending: false }).order('version', { ascending: false })
    if (er) setError(er.message); else setItems(data || [])
  }
  useEffect(() => { cargar() }, [])

  // Agrupa versiones: mismo título en la misma empresa = un solo documento con historial
  const grupos = useMemo(() => {
    const t = q.trim().toLowerCase()
    const f = items.filter(i => (empresa === 'todas' || i.empresa === empresa) && (!filtroTipo || i.tipo === filtroTipo) && (!carpeta || i.carpeta === carpeta) &&
      (!t || [i.titulo, i.descripcion, i.contenido, (i.etiquetas || []).join(' ')].join(' ').toLowerCase().includes(t)))
    const m = new Map()
    for (const i of f) { const k = i.empresa + '|' + i.titulo.trim().toLowerCase(); if (!m.has(k)) m.set(k, []); m.get(k).push(i) }
    return [...m.values()].map(v => v.sort((a, b) => b.version - a.version || String(b.created_at).localeCompare(String(a.created_at))))
  }, [items, empresa, filtroTipo, carpeta, q])
  const carpetas = [...new Set(items.filter(i => (empresa === 'todas' || i.empresa === empresa) && i.carpeta).map(i => i.carpeta))].sort()

  const cuenta = k => items.filter(i => k === 'todas' || i.empresa === k).length
  const hayEjemplos = items.some(i => i.ejemplo)

  async function borrarEjemplos() {
    if (!confirm('¿Borrar los 3 documentos de ejemplo?')) return
    await supabase.from('archivo').delete().eq('ejemplo', true)
    cargar()
  }
  async function borrar(i) {
    if (!confirm(`¿Borrar "${i.titulo}" (versión ${i.version})? No se puede deshacer.`)) return
    if (i.archivo_path) await supabase.storage.from('archivo').remove([i.archivo_path])
    await supabase.from('archivo').delete().eq('id', i.id)
    cargar()
  }

  if (puede === null) return <div className="p-6 text-sm text-gray-400">Cargando…</div>
  if (!puede) return <div className="p-6"><div className="card p-6 max-w-md text-sm text-gray-600">🔒 El archivo de empresas es privado. Solo lo ve Joseph.</div></div>

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">🗄️ Archivo de empresas</h1>
        <p className="text-sm text-gray-500 mt-1">Todo lo aprobado de cada empresa, guardado para que no se pierda: contratos, marca, menús, presentaciones, planes y más.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {[['todas', '🗂️', 'Todas'], ...EMPRESAS].map(([k, ic, n]) => (
          <button key={k} onClick={() => { setEmpresa(k); setCarpeta('') }} className={`flex-shrink-0 rounded-2xl px-4 py-3 text-left border ${empresa === k ? 'border-transparent text-white' : 'border-gray-200 bg-white text-gray-800'}`} style={empresa === k ? { background: 'var(--chester-purple)' } : {}}>
            <div className="text-xl leading-none">{ic}</div>
            <div className="text-sm font-semibold mt-1 whitespace-nowrap">{n}</div>
            <div className={`text-xs ${empresa === k ? 'text-white/80' : 'text-gray-400'}`}>{cuenta(k)} guardado{cuenta(k) === 1 ? '' : 's'}</div>
          </button>
        ))}
      </div>

      {carpetas.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {[['', '🗂️ Todo'], ...carpetas.map(c => [c, '📁 ' + c])].map(([k, l]) => (
            <button key={k || 'todo'} onClick={() => setCarpeta(k)} className={`rounded-full px-3 py-1.5 text-sm border ${carpeta === k ? 'bg-gray-900 text-white border-transparent' : 'bg-white border-gray-200 text-gray-700'}`}>{l} <span className="opacity-60">{k ? items.filter(i => i.carpeta === k && (empresa === 'todas' || i.empresa === empresa)).length : ''}</span></button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 Buscar en títulos y textos" className="flex-1 min-w-[200px]" aria-label="Buscar" />
        <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)} aria-label="Tipo">
          <option value="">Todos los tipos</option>
          {TIPOS.map(([k, ic, n]) => <option key={k} value={k}>{ic} {n}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => setNuevo(v => !v)}>{nuevo ? 'Cerrar' : '➕ Guardar algo aprobado'}</button>
      </div>

      {nuevo && <NuevoForm empresaIni={empresa === 'todas' ? 'mr_chester' : empresa} carpetaIni={carpeta} items={items} listo={() => { setNuevo(false); cargar() }} />}

      {hayEjemplos && (
        <div className="rounded-xl p-3 text-sm flex flex-wrap gap-2 items-center justify-between" style={{ background: '#FFF7E0' }}>
          <span>🧪 Hay documentos de <b>EJEMPLO</b> para que veas cómo se ve el archivo.</span>
          <button className="btn text-xs" onClick={borrarEjemplos}>Borrar ejemplos</button>
        </div>
      )}
      {error && <div className="text-sm text-red-600">{error}</div>}

      {grupos.length === 0 ? (
        <div className="card p-6 text-sm text-gray-500 text-center">Todavía no hay nada guardado aquí.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {grupos.map(v => {
            const i = v[0], [, eic, en] = emp(i.empresa), [, tic, tn] = tipo(i.tipo), k = i.id
            return (
              <div key={k} className="card p-4 space-y-2">
                <div className="flex gap-3 items-start">
                  <div className="text-3xl leading-none">{tic}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-gray-900">{i.titulo}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{eic} {en}{i.carpeta ? ` · 📁 ${i.carpeta}` : ''} · {tn} · aprobado el {fecha(i.aprobado_el)} · v{i.version}</div>
                  </div>
                </div>
                {i.descripcion && <p className="text-sm text-gray-600">{i.descripcion}</p>}
                {(i.etiquetas || []).length > 0 && <div className="flex flex-wrap gap-1">{i.etiquetas.map(t => <span key={t} className="text-xs rounded-full px-2 py-0.5 bg-gray-100 text-gray-600">#{t}</span>)}</div>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {i.enlace && <a className="btn text-xs" href={i.enlace} target="_blank" rel="noreferrer">🔗 Abrir</a>}
                  {i.archivo_path && <button className="btn text-xs" onClick={() => abrirArchivo(i.archivo_path)}>📎 Archivo</button>}
                  {i.contenido && <button className="btn text-xs" onClick={() => setAbierto(abierto === k ? null : k)}>{abierto === k ? 'Ocultar texto' : '📄 Ver texto'}</button>}
                  <label className="btn text-xs cursor-pointer">⬆️ {i.archivo_path ? 'Cambiar archivo' : 'Subir archivo'}
                    <input type="file" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; try { await subir(i, f); cargar() } catch (er) { alert('No se pudo subir: ' + er.message) } }} />
                  </label>
                  <button className="text-xs text-gray-400 hover:text-red-600 ml-auto" onClick={() => borrar(i)} aria-label="Borrar">🗑️</button>
                </div>
                {abierto === k && <div className="text-sm whitespace-pre-wrap rounded-lg p-3 bg-gray-50 text-gray-700 max-h-96 overflow-y-auto">{i.contenido}</div>}
                {v.length > 1 && (
                  <div className="pt-1">
                    <button className="text-xs text-gray-500 underline" onClick={() => setVerAnt(s => ({ ...s, [k]: !s[k] }))}>{verAnt[k] ? 'Ocultar' : 'Ver'} versiones anteriores ({v.length - 1})</button>
                    {verAnt[k] && <div className="mt-2 space-y-1">{v.slice(1).map(a => (
                      <div key={a.id} className="flex flex-wrap gap-2 items-center text-xs rounded-lg p-2 bg-gray-50">
                        <b>v{a.version}</b><span className="text-gray-500">{fecha(a.aprobado_el)}</span>
                        {a.enlace && <a className="underline" href={a.enlace} target="_blank" rel="noreferrer">Abrir</a>}
                        {a.archivo_path && <button className="underline" onClick={() => abrirArchivo(a.archivo_path)}>Archivo</button>}
                      </div>
                    ))}</div>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function NuevoForm({ empresaIni, carpetaIni, items, listo }) {
  const [f, setF] = useState({ empresa: empresaIni, carpeta: carpetaIni || '', tipo: 'documento', titulo: '', descripcion: '', enlace: '', contenido: '', etiquetas: '', aprobado_el: hoyISO() })
  const [file, setFile] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const previa = items.filter(i => i.empresa === f.empresa && i.titulo.trim().toLowerCase() === f.titulo.trim().toLowerCase())
  const version = previa.length ? Math.max(...previa.map(i => i.version)) + 1 : 1

  async function guardar(e) {
    e.preventDefault()
    if (!f.titulo.trim()) return
    setGuardando(true)
    const fila = { ...f, carpeta: f.carpeta.trim() || null, titulo: f.titulo.trim(), version, creado_por: 'Joseph', etiquetas: f.etiquetas.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean) }
    const { data, error } = await supabase.from('archivo').insert(fila).select().single()
    if (error) { alert('No se pudo guardar: ' + error.message); setGuardando(false); return }
    if (file) { try { await subir(data, file) } catch (er) { alert('Se guardó, pero el archivo no subió: ' + er.message) } }
    setGuardando(false); listo()
  }

  return (
    <form onSubmit={guardar} className="card p-4 space-y-3 border-2" style={{ borderColor: 'var(--chester-purple)' }}>
      <div className="font-semibold">➕ Guardar algo aprobado</div>
      <div className="grid gap-2 md:grid-cols-3">
        <select value={f.empresa} onChange={e => set('empresa', e.target.value)} aria-label="Empresa">{EMPRESAS.map(([k, ic, n]) => <option key={k} value={k}>{ic} {n}</option>)}</select>
        <select value={f.tipo} onChange={e => set('tipo', e.target.value)} aria-label="Tipo">{TIPOS.map(([k, ic, n]) => <option key={k} value={k}>{ic} {n}</option>)}</select>
        <input type="date" value={f.aprobado_el} onChange={e => set('aprobado_el', e.target.value)} aria-label="Fecha de aprobación" />
      </div>
      <input value={f.carpeta} onChange={e => set('carpeta', e.target.value)} list="carpetas-archivo" placeholder="📁 Carpeta (opcional, ej.: Fábrica nueva)" />
      <datalist id="carpetas-archivo">{[...new Set(items.filter(i => i.empresa === f.empresa && i.carpeta).map(i => i.carpeta))].map(c => <option key={c} value={c} />)}</datalist>
      <input value={f.titulo} onChange={e => set('titulo', e.target.value)} placeholder="Título (ej.: Acuerdo de socios Günter)" required />
      {previa.length > 0 && <div className="text-xs text-gray-500">Ya existe con ese título: se guarda como <b>versión {version}</b> y la anterior queda en el historial.</div>}
      <input value={f.descripcion} onChange={e => set('descripcion', e.target.value)} placeholder="Qué es, en una frase" />
      <input value={f.enlace} onChange={e => set('enlace', e.target.value)} placeholder="Enlace (opcional)" />
      <textarea rows={4} value={f.contenido} onChange={e => set('contenido', e.target.value)} placeholder="Texto completo (opcional): así se puede buscar después" />
      <input value={f.etiquetas} onChange={e => set('etiquetas', e.target.value)} placeholder="Etiquetas separadas por coma (opcional)" />
      <label className="text-sm block">📎 Archivo (PDF, imagen, Word…) <input type="file" onChange={e => setFile(e.target.files?.[0] || null)} className="block mt-1" /></label>
      <button className="btn btn-primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar en el archivo'}</button>
    </form>
  )
}
