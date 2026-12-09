// Piezas comunes de los correos de api/. El prefijo "_" hace que Vercel no lo
// publique como función.

// El nombre lo escribe el propio cliente (profiles_update): todo lo que se
// interpola en el HTML se escapa para que no pueda meter enlaces ni marcado.
export const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
))

const fila = (etiqueta, valor) =>
  `<tr><td style="padding:8px 0;color:#888">${etiqueta}</td><td style="padding:8px 0;text-align:right;font-weight:600">${escapeHtml(valor)}</td></tr>`

const pie = (salonName, direccion) =>
  `<strong style="color:#1a1a1a">${escapeHtml(salonName)}</strong>${direccion ? `<br/>${escapeHtml(direccion)}` : ''}`

export function plantillaConfirmacion({ nombre, servicio, profesional, fecha, hora, salonName, direccion }) {
  return `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
        <h1 style="font-size:22px;margin:0 0 4px">¡Reserva confirmada!</h1>
        <p style="font-size:14px;color:#555;margin:0 0 20px">Hola ${escapeHtml(nombre)}, tu cita está confirmada.</p>
        <table style="width:100%;border-collapse:collapse;font-size:15px">
          ${fila('Servicio', servicio)}
          ${fila('Profesional', profesional)}
          ${fila('Fecha', fecha)}
          ${fila('Hora', `${hora}h`)}
        </table>
        <p style="font-size:13px;color:#999;margin-top:24px;line-height:1.6">
          ${pie(salonName, direccion)}
        </p>
      </div>`
}

export function plantillaMovida({ nombre, servicio, profesional, fecha, hora, salonName, direccion }) {
  return `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
        <h1 style="font-size:22px;margin:0 0 4px">📅 Tu cita ha cambiado</h1>
        <p style="font-size:14px;color:#555;margin:0 0 20px">Hola ${escapeHtml(nombre)}, hemos movido tu cita. Estos son los nuevos datos:</p>
        <table style="width:100%;border-collapse:collapse;font-size:15px">
          ${fila('Servicio', servicio)}
          ${fila('Profesional', profesional)}
          ${fila('Nueva fecha', fecha)}
          ${fila('Nueva hora', `${hora}h`)}
        </table>
        <p style="font-size:13px;color:#999;margin-top:24px;line-height:1.6">
          Si el nuevo horario no te viene bien, contáctanos o cancela desde la app.<br/>
          ${pie(salonName, direccion)}
        </p>
      </div>`
}

// ── Throttle (tabla email_envios, solo service_role) ─────────────────────────
// Confirmación: una por cita y como mucho MAX_CONFIRMACIONES_DIA por cliente.
// Movida: no se repite el aviso del mismo hueco y como mucho MAX_MOVIDAS_DIA por cita.
export const MAX_CONFIRMACIONES_DIA = 10
export const MAX_MOVIDAS_DIA = 10
const haceUnDia = () => new Date(Date.now() - 86400000).toISOString()

// Devuelve { id } si hay que enviar, { skipped } si ya se envió o { limite: true }.
export async function reservarConfirmacion(supabase, { appointmentId, userId }) {
  const { count, error: e1 } = await supabase.from('email_envios')
    .select('id', { count: 'exact', head: true })
    .eq('tipo', 'confirmacion').eq('user_id', userId).gte('created_at', haceUnDia())
  if (e1) throw e1
  if (count >= MAX_CONFIRMACIONES_DIA) return { limite: true }
  const { data, error } = await supabase.from('email_envios')
    .insert({ tipo: 'confirmacion', clave: String(appointmentId), appointment_id: appointmentId, user_id: userId })
    .select('id').single()
  if (error?.code === '23505') return { skipped: 'ya enviado' }
  if (error) throw error
  return { id: data.id }
}

export async function reservarMovida(supabase, { appointmentId, userId, hueco }) {
  const { data: previos, error: e1 } = await supabase.from('email_envios')
    .select('clave,created_at').eq('tipo', 'movida').eq('appointment_id', appointmentId)
    .gte('created_at', haceUnDia()).order('created_at', { ascending: false })
  if (e1) throw e1
  if (previos?.[0]?.clave?.endsWith(`|${hueco}`)) return { skipped: 'mismo hueco ya avisado' }
  if ((previos?.length || 0) >= MAX_MOVIDAS_DIA) return { limite: true }
  const { data, error } = await supabase.from('email_envios')
    .insert({ tipo: 'movida', clave: `${appointmentId}|${Date.now()}|${hueco}`, appointment_id: appointmentId, user_id: userId })
    .select('id').single()
  if (error) throw error
  return { id: data.id }
}

// Si el envío falla se suelta la reserva para que un reintento pueda mandarlo.
export const liberarEnvio = (supabase, id) => supabase.from('email_envios').delete().eq('id', id)
