// Archivo: src/pages/campus360.jsx
// Página pública de Campus 360: "Agenda una demo". Lo que llenan entra solo al CRM (/campus).
import { useState } from 'react'
import Head from 'next/head'
import { NOCHE, ORBITA, PULSO, SURFACE, INK_MUTED, LINE } from '@/lib/campus'
import Simbolo from '@/components/campus/Simbolo'

const INTERESES = ['👨‍👩‍👧 Comunicación con familias', '🛡️ Seguridad y portería', '🚗 Salidas y recogida', '🤝 Comunidad y exalumnos', '📅 Citas y permisos']

function Campus360() {
  const [f, setF] = useState({ colegio: '', ciudad: '', estudiantes: '', nombre: '', cargo: '', correo: '', whatsapp: '', mensaje: '', sitio: '' })
  const [int, setInt] = useState([])
  const [estado, setEstado] = useState('')
  const [error, setError] = useState('')
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  async function enviar(e) {
    e.preventDefault(); setError('')
    if (!f.colegio.trim() || !f.nombre.trim() || (!f.correo.trim() && !f.whatsapp.trim())) { setError('Escribe el colegio, tu nombre y un correo o WhatsApp.'); return }
    setEstado('enviando')
    try {
      const r = await fetch('/api/campus-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, interes: int.join(', ') }) })
      const j = await r.json()
      if (!j.ok) throw new Error(j.error || 'No pudimos enviar tu solicitud.')
      setEstado('listo')
    } catch (er) { setError(er.message); setEstado('') }
  }
  const campo = { width: '100%', fontSize: 16, padding: '12px 14px', borderRadius: 12, border: `1px solid ${LINE}`, background: '#fff', marginTop: 4 }
  return (
    <div style={{ minHeight: '100vh', background: SURFACE, color: NOCHE, fontFamily: '"DM Sans", system-ui, sans-serif' }}>
      <Head>
        <title>Campus 360 · Agenda una demo</title>
        <meta name='viewport' content='width=device-width, initial-scale=1' />
        <meta name='description' content='Campus 360: familias, seguridad y comunidad del colegio en una sola app. Agenda una demo.' />
        <link href='https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&family=Sora:wght@700;800&display=swap' rel='stylesheet' />
      </Head>
      <div style={{ background: NOCHE, color: '#fff', padding: '28px 20px 80px' }}>
        <div style={{ maxWidth: 980, margin: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Simbolo size={44} /><span style={{ fontFamily: 'Sora, system-ui', fontWeight: 800, fontSize: 24 }}>Campus 360</span></div>
          <h1 style={{ fontFamily: 'Sora, system-ui', fontWeight: 800, fontSize: 'clamp(30px, 6vw, 52px)', lineHeight: 1.05, margin: '36px 0 14px', maxWidth: 720 }}>Todo tu colegio en <span style={{ color: ORBITA }}>una sola app</span>.</h1>
          <p style={{ fontSize: 18, color: '#C9D6FF', maxWidth: 600 }}>Familias, portería, salidas, citas y comunidad conectadas. Implementación en 15 días.</p>
        </div>
      </div>
      <div style={{ maxWidth: 980, margin: '-56px auto 0', padding: '0 16px 48px', display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start' }}>
        <div style={{ background: '#fff', borderRadius: 24, padding: 24, boxShadow: '0 10px 40px rgba(13,27,76,.12)' }}>
          {estado === 'listo' ? (
            <div style={{ textAlign: 'center', padding: '30px 0' }}>
              <div style={{ fontSize: 56 }}>🎉</div>
              <h2 style={{ fontFamily: 'Sora, system-ui', fontSize: 26, margin: '10px 0' }}>¡Recibido!</h2>
              <p style={{ color: INK_MUTED, fontSize: 16 }}>Te escribimos muy pronto para agendar la demo de {f.colegio}.</p>
            </div>
          ) : (
            <form onSubmit={enviar} style={{ display: 'grid', gap: 12 }}>
              <h2 style={{ fontFamily: 'Sora, system-ui', fontSize: 24, margin: 0 }}>Agenda una demo</h2>
              <p style={{ color: INK_MUTED, margin: 0, fontSize: 14 }}>20 minutos, sin compromiso.</p>
              <label style={{ fontWeight: 600, fontSize: 14 }}>Colegio<input style={campo} value={f.colegio} onChange={e => set('colegio', e.target.value)} /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ fontWeight: 600, fontSize: 14 }}>Ciudad<input style={campo} value={f.ciudad} onChange={e => set('ciudad', e.target.value)} /></label>
                <label style={{ fontWeight: 600, fontSize: 14 }}>Estudiantes<input style={campo} inputMode='numeric' value={f.estudiantes} onChange={e => set('estudiantes', e.target.value.replace(/\D/g, ''))} /></label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ fontWeight: 600, fontSize: 14 }}>Tu nombre<input style={campo} value={f.nombre} onChange={e => set('nombre', e.target.value)} autoComplete='name' /></label>
                <label style={{ fontWeight: 600, fontSize: 14 }}>Cargo<input style={campo} value={f.cargo} onChange={e => set('cargo', e.target.value)} placeholder='Rector(a)…' /></label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ fontWeight: 600, fontSize: 14 }}>Correo<input style={campo} type='email' value={f.correo} onChange={e => set('correo', e.target.value)} autoComplete='email' /></label>
                <label style={{ fontWeight: 600, fontSize: 14 }}>WhatsApp<input style={campo} inputMode='tel' value={f.whatsapp} onChange={e => set('whatsapp', e.target.value)} autoComplete='tel' /></label>
              </div>
              <div><span style={{ fontWeight: 600, fontSize: 14 }}>¿Qué te interesa?</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>{INTERESES.map(x => { const on = int.includes(x); return <button type='button' key={x} onClick={() => setInt(s => on ? s.filter(y => y !== x) : [...s, x])} style={{ borderRadius: 999, padding: '8px 12px', fontSize: 14, border: `1px solid ${on ? NOCHE : LINE}`, background: on ? NOCHE : '#fff', color: on ? '#fff' : NOCHE }}>{x}</button> })}</div>
              </div>
              <label style={{ fontWeight: 600, fontSize: 14 }}>Mensaje (opcional)<textarea rows={3} style={campo} value={f.mensaje} onChange={e => set('mensaje', e.target.value)} /></label>
              <input tabIndex={-1} autoComplete='off' aria-hidden='true' value={f.sitio} onChange={e => set('sitio', e.target.value)} style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />
              {error && <p style={{ color: '#9B1C1C', fontSize: 14, margin: 0 }}>{error}</p>}
              <button disabled={estado === 'enviando'} style={{ background: PULSO, color: '#fff', fontWeight: 700, fontSize: 18, padding: 14, borderRadius: 16, border: 0 }}>{estado === 'enviando' ? 'Enviando…' : 'Quiero mi demo'}</button>
              <p style={{ fontSize: 12, color: INK_MUTED, margin: 0 }}>Usamos tus datos solo para contactarte sobre Campus 360.</p>
            </form>
          )}
        </div>
        <div style={{ display: 'grid', gap: 12, paddingTop: 70 }}>
          {[['👨‍👩‍👧', 'Familias conectadas', 'Avisos, permisos, citas y autorizaciones en el celular.'], ['🛡️', 'Seguridad real', 'Portería con QR, placas, alarmas y entrega segura de estudiantes.'], ['🤝', 'Comunidad viva', 'Noticias, carpool, beneficios y red de exalumnos.'], ['🚀', 'Listo en 15 días', 'Implementación, capacitación y soporte continuo.']].map(([i, t, d]) => (
            <div key={t} style={{ display: 'flex', gap: 14, alignItems: 'flex-start', background: '#fff', borderRadius: 18, padding: 16, border: `1px solid ${LINE}` }}>
              <span style={{ fontSize: 30 }}>{i}</span><div><b style={{ fontSize: 16 }}>{t}</b><div style={{ color: INK_MUTED, fontSize: 14 }}>{d}</div></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
Campus360.sinLayout = true
export default Campus360
