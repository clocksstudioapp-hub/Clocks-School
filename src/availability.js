import { toK, aM, gS } from './timeUtils.js'

// Dado un barbero y una fecha, calcula sus slots libres teniendo en cuenta:
// - cierres del salón (festivos) que cubran la fecha
// - horario del salón por día de semana (salon_schedule)
// - turno del barbero (stylists.shift: TM/TT) — la fuente de verdad
// - horario semanal fijo del barbero (stylist_schedules), como excepción por día
// - break del salón
// - citas y bloqueos puntuales
// - ausencias del barbero (time_off): todo el día o por franja
// - tope de citas por tarde para toda la escuela (maxTarde): llena la tarde, no se ofrecen sus horas
export const getSlotsForDay = (date, stylistId, schedules, appointments, blockedSlots, svcDuration, salonSchedule=[], slotMinutes=30, timeOff=[], closures=[], overrides=[], stylistShift=null, maxTarde=null) => {
  const dow = date.getDay()
  const dk = toK(date)

  // Cierre del salón (festivo) que cubre esta fecha => cerrado para todos
  if(closures.some(c => c.start_date <= dk && dk <= c.end_date)) return []

  const salSched = salonSchedule.find(s => s.day_of_week === dow)
  if(salSched && !salSched.active) return [] // Salón cerrado este día de semana

  // Horario fijo del barbero para este día de semana
  // Excepción de turno por fecha (schedule_overrides) manda sobre el recurrente
  const override = overrides.find(o => o.stylist_id === stylistId && o.override_date === dk)
  const propio = override || schedules.find(s => s.stylist_id === stylistId && s.day_of_week === dow)
  if(propio && !propio.active) return []

  // Sin horario propio para ese día manda el turno de su ficha, que es la fuente
  // de verdad: TM va de la apertura al descanso del salón y TT del descanso al
  // cierre. Los horarios por día son sólo excepciones encima de esto.
  const porTurno = (!propio && (stylistShift === 'TM' || stylistShift === 'TT') && salSched && salSched.break_start && salSched.break_end)
    ? (stylistShift === 'TM'
        ? { start_time: salSched.open_time, end_time: salSched.break_start }
        : { start_time: salSched.break_end, end_time: salSched.close_time })
    : null
  const sched = propio || porTurno

  // Horario efectivo: barbero > salón > fallback
  const dayOpen = sched ? sched.start_time.slice(0,5) : (salSched ? salSched.open_time.slice(0,5) : '09:00')
  const dayClose = sched ? sched.end_time.slice(0,5) : (salSched ? salSched.close_time.slice(0,5) : (dow === 6 ? '14:00' : '20:00'))

  // Breaks: del salón + del barbero (ambos excluyen slots que los solapen)
  const breaks = []
  if(salSched?.break_start && salSched?.break_end) breaks.push([salSched.break_start.slice(0,5), salSched.break_end.slice(0,5)])
  if(sched?.break_start && sched?.break_end) breaks.push([sched.break_start.slice(0,5), sched.break_end.slice(0,5)])

  const allSlots = gS(dayOpen, dayClose, slotMinutes)

  // Tarde: desde el fin del descanso del salón, o desde las 14:00 si ese día no hay descanso.
  // Cuenta las citas de TODOS los alumnos que empiezan por la tarde.
  const tardeDesde = salSched?.break_end ? salSched.break_end.slice(0,5) : '14:00'
  const tardeLlena = maxTarde != null &&
    appointments.filter(a => a.appointment_date === dk && a.appointment_time.slice(0,5) >= tardeDesde).length >= maxTarde
  const taken = new Set()

  appointments
    .filter(a => a.appointment_date === dk && a.stylist_id === stylistId)
    .forEach(a => { let c = a.appointment_time.slice(0,5); const e = a.end_time.slice(0,5); while(c<e){taken.add(c);c=aM(c,slotMinutes)} })

  blockedSlots
    .filter(b => b.blocked_date === dk && b.stylist_id === stylistId)
    .forEach(b => { let c = b.start_time.slice(0,5); const e = b.end_time.slice(0,5); while(c<e){taken.add(c);c=aM(c,slotMinutes)} })

  // Ausencias del barbero que cubren esta fecha
  const dayOff = timeOff.filter(t => t.stylist_id === stylistId && t.start_date <= dk && dk <= t.end_date)
  if(dayOff.some(t => t.all_day)) return []
  dayOff.forEach(t => {
    if(t.all_day || !t.start_time || !t.end_time) return
    let c = t.start_time.slice(0,5); const e = t.end_time.slice(0,5)
    while(c < e){ taken.add(c); c = aM(c,slotMinutes) }
  })

  return allSlots.filter(s => {
    const end = aM(s, svcDuration)
    if(end > dayClose) return false
    if(tardeLlena && s >= tardeDesde) return false
    // Excluir slots que solapen con algún break
    if(breaks.some(([bs,be]) => s < be && end > bs)) return false
    let c = s
    while(c < end){ if(taken.has(c)) return false; c = aM(c,slotMinutes) }
    return true
  })
}
