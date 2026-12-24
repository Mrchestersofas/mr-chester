// Archivo: src/lib/navidad.js
// Saludo de Navidad 2026 (correo).
import { correoBase, parrafo, esc, URL_SEGUIMIENTO } from '@/lib/correo-base'

export const TIPO_NAVIDAD = 'navidad_2026'
export const ASUNTO_NAVIDAD = '🎄 Feliz Navidad, de parte de todos en Mr. Chester'

export function htmlNavidad(nombre) {
  const banner = `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;"><tr><td style="background:#1F3B32;border-radius:16px;padding:34px 24px;text-align:center;">
    <p style="margin:0;font-size:34px;line-height:1;">🎄</p>
    <p style="margin:12px 0 0;color:#F2EEE5;font-size:38px;font-weight:900;letter-spacing:-1px;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;">Feliz Navidad</p>
    <p style="margin:8px 0 0;color:#C9EE3A;font-size:12px;font-weight:800;letter-spacing:3px;font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif;">Y UN 2027 LLENO DE BUENOS MOMENTOS</p>
  </td></tr></table>`
  return correoBase({
    titulo: '',
    cuerpo:
      banner +
      parrafo(`<strong style="color:#161616;font-size:17px;">Hola${nombre ? ', ' + esc(nombre) : ''}:</strong>`) +
      parrafo('En estos días de reunirse en familia, queremos detenernos un momento para decirte algo sencillo: <strong>gracias</strong>. Gracias por elegirnos y por dejarnos entrar a tu casa. Saber que tu sofá Mr. Chester está ahí, acompañando conversaciones, siestas y celebraciones, es lo que le da sentido a nuestro trabajo.') +
      parrafo('También queremos ser honestos contigo. Este año crecimos mucho y no siempre estuvimos a la altura. <strong>Si en algún momento no te atendimos como merecías, si te hicimos esperar o no te respondimos a tiempo, te pedimos perdón de corazón.</strong> Nunca fue nuestra intención, y estamos trabajando para que no vuelva a pasar.') +
      parrafo('Que esta Navidad te encuentre rodeado de las personas que quieres, y que el año nuevo llegue con salud, alegría y muchos momentos para disfrutar en casa.') +
      parrafo(`Y recuerda: aquí seguimos para ti. Si tu sofá necesita algo, escríbenos desde <a href="${URL_SEGUIMIENTO}" style="color:#1F3B32;font-weight:700;">seguimiento.mrchester.com.co</a> con el botón <strong>"Tengo una pregunta"</strong> y te respondemos por correo.`) +
      parrafo('<em>¡Feliz Navidad y próspero 2027!</em>'),
  })
}
