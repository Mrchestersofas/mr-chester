// Archivo: src/pages/api/navidad-vista.js
// Vista previa del saludo de Navidad (con un nombre de ejemplo, no envía nada).
import { htmlNavidad } from '@/lib/navidad'
export default function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.status(200).send(htmlNavidad('Andrea'))
}
