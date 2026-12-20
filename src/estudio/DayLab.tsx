import { useEffect, useState, type ReactNode } from 'react'
import { Bell, CalendarDays, CloudRain, Coins, MapPin, Ticket } from 'lucide-react'
import { addDays, CLUBS, hhmm, PLAYERS, priceFor, today, type Club, type Court } from '../data'
import { active, appointment, available, fmtDate, money, useLocal, type LabBooking, type Props } from './model'

const madrid = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
  hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
})

/** Convierte una hora peninsular a UTC sin depender de la zona del dispositivo. */
export function madridTime(date: string, start: number): number {
  const [y, m, d] = date.split('-').map(Number)
  const expected = Date.UTC(y, m - 1, d, 0, start)
  let t = expected
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(madrid.formatToParts(t).map(({ type, value }) => [type, Number(value)]))
    const offset = expected - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
    if (!offset) break
    t += offset
  }
  return t
}

const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, '')
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/([,;])/g, '\\$1')
const encoder = new TextEncoder()
function folded(line: string) {
  let total = 0
  let out = ''
  for (const ch of line) {
    const n = encoder.encode(ch).length
    if (total + n > 75) { out += '\r\n '; total = 1 }
    out += ch
    total += n
  }
  return out
}

export function calendarText(data: {
  id: string; date: string; start: number; duration: number; sport: string;
  club: string; court: string; area: string; url: string;
}) {
  const start = madridTime(data.date, data.start)
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Smash//Smash Estudio//ES', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${icsText(data.id)}@smash-estudio`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(start + data.duration * 60_000)}`,
    'STATUS:TENTATIVE',
    `SUMMARY:${icsText(`[Demostración] ${data.sport} · Smash`)}`,
    `LOCATION:${icsText(`${data.club}, ${data.court}, ${data.area}, Barcelona`)}`,
    `DESCRIPTION:${icsText('Partido ficticio de Smash Estudio. No es una reserva real.')}`,
    `URL:${data.url}`, 'END:VEVENT', 'END:VCALENDAR', '',
  ].map(folded).join('\r\n')
}

function downloadCalendar(content: string) {
  const objectUrl = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = objectUrl
  a.download = 'partido-smash-demo.ics'
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)
}

export function splitCents(cents: number, people: number) {
  if (!Number.isSafeInteger(cents) || cents < 0 || !Number.isInteger(people) || people < 1) return []
  return Array.from({ length: people }, (_, i) => Math.floor(cents / people) + Number(i < cents % people))
}

function Tile({ number, title, icon: Icon, children }: {
  number: number; title: string; icon: typeof Bell; children: ReactNode;
}) {
  return <section className="card min-w-0 p-4 sm:p-5" aria-labelledby={`day-feature-${number}`}>
    <header className="mb-4 flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ball-soft text-ink"><Icon size={20} aria-hidden="true" /></span>
      <div><h3 className="font-display text-xl font-bold leading-tight" id={`day-feature-${number}`}>{title}</h3></div>
    </header>
    {children}
  </section>
}


type Preference = { lead: number; pending: boolean }
type Alternative = { club: Club; court: Court; start: number; price: number }
const personName = (id: string) => PLAYERS.find((p) => p.id === id)?.name ?? 'Invitado de prueba'
const formClass = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:border-court'
const dayLabel = (b: LabBooking) => `${b.date === today() ? 'Hoy · ' : ''}${fmtDate(b.date)} · ${hhmm(b.start)}`

function chooseAlternatives(selected: LabBooking, bookings: LabBooking[], areaClub: Club, court: Court) {
  const options: Alternative[] = []
  for (const other of CLUBS) {
    for (const target of other.courts) {
      if (!target.indoor || target.sport !== court.sport || (other.id === selected.clubId && target.id === selected.courtId)) continue
      for (const shift of [0, -30, 30, -60, 60]) {
        const start = selected.start + shift
        if (start < 8 * 60 || start + selected.duration > 23 * 60) continue
        if (madridTime(selected.date, start) <= Date.now()) continue
        if (!available(bookings, other.id, target.id, selected.date, start, selected.duration, selected.id)) continue
        options.push({ club: other, court: target, start, price: priceFor(other, selected.date, start, selected.duration) })
      }
    }
  }
  return options.sort((a, b) => Math.abs(a.start - selected.start) - Math.abs(b.start - selected.start)
    || Number(b.club.id === areaClub.id) - Number(a.club.id === areaClub.id)
    || a.price - b.price || a.club.distance - b.club.distance).slice(0, 3)
}

export function DayLab({ state, update, notify, navigate }: Props) {
  const [reminders, setReminders] = useLocal<Record<string, Preference>>('day-reminders', {})
  const [paid, setPaid] = useLocal<Record<string, string[]>>('day-paid', {})
  const [reminderDraft, setReminderDraft] = useState<{ id: string; settings: Preference } | null>(null)
  const [testReminderFor, setTestReminderFor] = useState('')
  const [dismissedNotice, setDismissedNotice] = useState('')
  const [rainFor, setRainFor] = useState('')
  const [choice, setChoice] = useState<{ bookingId: string; option: Alternative } | null>(null)
  const [pendingCancel, setPendingCancel] = useState('')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const match = appointment(state)
  const club = CLUBS.find((c) => c.id === match?.clubId)
  const court = club?.courts.find((c) => c.id === match?.courtId)
  if (!match || !club || !court) return <div className="card p-5 sm:p-8">
    <h2 className="text-xl font-bold">Todavía no tienes un partido de prueba</h2>
    <p className="my-3 text-sm text-mute">Elige una pista de demostración para probar el calendario, el plan B y el reparto.</p>
    <button className="btn-ball" onClick={() => navigate('reservas')}>Buscar una pista de prueba</button>
  </div>

  const ref = `${match.id}:${match.date}:${match.start}`
  const unique = Array.from(new Set(match.players))
  const start = madridTime(match.date, match.start)
  const canEdit = active(match) && match.status !== 'checked-in' && start > now
  const savedReminder = reminders[match.id]
  const reminder = reminderDraft?.id === match.id ? reminderDraft.settings : savedReminder ?? { lead: 30, pending: true }
  const realReminderDue = Boolean(savedReminder && start > now && start - now <= savedReminder.lead * 60_000)
  const showReminder = (testReminderFor === ref || realReminderDue) && dismissedNotice !== ref
  const alternatives = rainFor === match.id && !court.indoor && canEdit ? chooseAlternatives(match, state.bookings, club, court) : []
  const selectedChoice = choice?.bookingId === match.id ? choice.option : null
  const pendingText = unique.length < (court.sport === 'padel' ? 4 : 2) ? 'Quedan plazas por confirmar.' : 'Todos los jugadores están confirmados.'
  const paymentKey = `${match.id}:${match.price}:${unique.join(',')}`
  const playersPaid = paid[paymentKey] ?? []
  const amounts = splitCents(Math.round(match.price * 100), unique.length)
  const paidCents = unique.reduce((sum, id, i) => sum + (playersPaid.includes(id) ? amounts[i] ?? 0 : 0), 0)
  const cancelCost = start - now < 4 * 3_600_000 ? match.price * .5 : 0
  const choices = state.bookings.filter((b) => active(b) && !b.block && b.mine && b.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
  const sport = court.sport === 'padel' ? 'Pádel' : 'Tenis'
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${club.area}, Barcelona`)}`

  function saveCalendar() {
    if (!match || !club || !court) return
    const url = new URL(location.href)
    url.search = ''
    downloadCalendar(calendarText({
      id: match.id, date: match.date, start: match.start, duration: match.duration,
      sport, club: club.name, court: court.name, area: club.area, url: url.href,
    }))
    notify('Archivo de calendario de prueba preparado.')
  }
  function changeCourt(option: Alternative) {
    if (!match || !canEdit) return
    if (!available(state.bookings, option.club.id, option.court.id, match.date, option.start, match.duration, match.id)) {
      setChoice(null)
      notify('Ese hueco ya no está disponible en la demo. Elige otro.')
      return
    }
    update((s) => {
      const current = s.bookings.find((b) => b.id === match.id)
      if (!current || !active(current) || current.status === 'checked-in'
        || !available(s.bookings, option.club.id, option.court.id, current.date, option.start, current.duration, current.id)) return s
      return { ...s, bookings: s.bookings.map((b) => b.id !== current.id ? b : {
        ...b, clubId: option.club.id, courtId: option.court.id, start: option.start, price: option.price,
      }) }
    })
    setChoice(null)
    setRainFor('')
    notify('Pista cubierta confirmada solo en la reserva de prueba.')
  }

  return <div className="space-y-4">
    <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
      <div>
        <p className="label">El día del partido</p>
        <h2 className="font-display text-2xl font-extrabold">Todo listo para jugar</h2>
        <p className="text-sm text-mute">Las acciones de este panel solo cambian la prueba de este navegador.</p>
      </div>
      {choices.length > 1 && <label className="text-sm font-semibold sm:min-w-64">Partido de prueba
        <select className={`${formClass} mt-1`} value={choices.some((b) => b.id === match.id) ? match.id : ''} onChange={(e) => {
          const id = e.target.value
          update((s) => ({ ...s, selectedId: id }))
        }}>
          {!choices.some((b) => b.id === match.id) && <option value="">Elige otro partido</option>}
          {choices.map((b) => <option key={b.id} value={b.id}>{dayLabel(b)} · {CLUBS.find((c) => c.id === b.clubId)?.name}</option>)}
        </select>
      </label>}
    </div>

    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Tile number={13} title="Hoy juego" icon={MapPin}>
        <div className="rounded-2xl bg-ink px-4 py-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-white/75">{dayLabel(match)}</span>
            <span className="rounded-full bg-ball px-3 py-1 text-xs font-bold text-ink">{sport} · {match.duration} min</span>
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">{club.name}</p>
          <p className="text-sm text-white/75">{court.name} · {court.indoor ? 'Cubierta' : 'Exterior'} · {club.area}</p>
        </div>
        <p className="mt-4 text-sm font-bold">{unique.length} {unique.length === 1 ? 'jugador confirmado' : 'jugadores confirmados'}</p>
        {unique.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">{unique.map((id) => <li className="chip" key={id}>{personName(id)}</li>)}</ul>}
        <p className="mt-2 text-sm text-mute">{pendingText}</p>
        <a className="btn-ghost mt-3 min-h-11" href={directions} referrerPolicy="no-referrer"><MapPin size={16} aria-hidden="true" /> Ver {club.area} en el mapa</a>
        <p className="mt-1 text-xs text-mute">El mapa muestra el barrio. La pista de prueba no es una dirección real.</p>
      </Tile>

      <Tile number={14} title="Recordatorios útiles" icon={Bell}>
        <p className="mb-3 text-sm text-mute">El aviso aparece aquí; no envía notificaciones ni mensajes.</p>
        <label className="block text-sm font-semibold">Avisar antes del partido
          <select className={`${formClass} mt-1`} value={reminder.lead} onChange={(e) => {
            const lead = Number(e.target.value)
            setReminderDraft({ id: match.id, settings: { ...reminder, lead } })
          }}>
            <option value={15}>15 minutos antes</option><option value={30}>30 minutos antes</option><option value={60}>1 hora antes</option>
          </select>
        </label>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={reminder.pending} onChange={(e) => {
            const pending = e.target.checked
            setReminderDraft({ id: match.id, settings: { ...reminder, pending } })
          }} /> Incluir las plazas sin confirmar en el aviso
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary min-h-11" onClick={() => {
            setReminders((p) => ({ ...p, [match.id]: reminder }))
            setReminderDraft(null)
            setDismissedNotice('')
            notify('Recordatorio guardado en este navegador.')
          }}>Guardar recordatorio</button>
          <button type="button" className="btn-ghost min-h-11" onClick={() => {
            setTestReminderFor(ref)
            setDismissedNotice('')
          }}>Probar aviso ahora</button>
        </div>
        {showReminder && <div role="status" className="mt-3 rounded-xl bg-ball-soft p-3 text-sm">
          <b>{testReminderFor === ref ? 'Aviso simulado' : 'Aviso del partido'}:</b> tu partido es a las {hhmm(match.start)}.
          {(testReminderFor === ref ? reminder.pending : savedReminder?.pending) ? ` ${pendingText}` : ''}
          <button className="btn-ghost mt-2 block min-h-11" onClick={() => { setDismissedNotice(ref); setTestReminderFor('') }}>Cerrar aviso</button>
        </div>}
      </Tile>

      <Tile number={15} title="Calendario personal" icon={CalendarDays}>
        <p className="text-sm text-mute">Añade la hora peninsular, la pista y el acceso a la demo al calendario que ya usas. El evento lleva la indicación «Demostración».</p>
        <button type="button" onClick={saveCalendar} className="btn-ball mt-3 min-h-11">Descargar para el calendario (.ics)</button>
      </Tile>

      <Tile number={16} title="Plan B por lluvia" icon={CloudRain}>
        <p className="text-sm text-mute">Simula la previsión. Puedes comparar precio y hora de pistas cubiertas antes de decidir. No se consulta el tiempo real.</p>
        {court.indoor ? <p className="mt-3 rounded-xl bg-ball-soft p-3 text-sm font-semibold">Tu pista ya está cubierta.</p> :
          <button type="button" disabled={!canEdit} className="btn-ghost mt-3 min-h-11" onClick={() => {
            setRainFor(rainFor === match.id ? '' : match.id)
            setChoice(null)
          }}>{rainFor === match.id ? 'Quitar previsión de prueba' : 'Simular previsión de lluvia'}</button>}
        {rainFor === match.id && !court.indoor && <div className="mt-3 space-y-3">
          <p role="status" className="rounded-xl bg-paper p-3 text-sm"><b>Original:</b> {club.name} · {court.name} · {hhmm(match.start)} · {money(match.price)}.</p>
          {alternatives.length === 0 && <p className="text-sm text-mute">No hay una cubierta libre del mismo deporte cerca de esa hora. Tu pista no ha cambiado.</p>}
          {alternatives.map((option) => <div key={`${option.club.id}:${option.court.id}:${option.start}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
            <div className="text-sm"><b>{option.club.name} · {option.court.name}</b>
              <p>{hhmm(option.start)} · {money(option.price)} {option.price !== match.price && `(${option.price > match.price ? '+' : '−'}${money(Math.abs(option.price - match.price))})`}</p>
            </div>
            <button type="button" className="btn-ghost min-h-11" onClick={() => setChoice({ bookingId: match.id, option })}>Elegir cubierta</button>
          </div>)}
          {selectedChoice && <div className="rounded-xl border border-court bg-court-soft p-3 text-sm" role="group" aria-label="Confirmar cambio de pista">
            <p><b>¿Cambiar a {selectedChoice.club.name}, {selectedChoice.court.name}, a las {hhmm(selectedChoice.start)}?</b> Hasta que confirmes, conservas la pista exterior.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn-primary min-h-11" onClick={() => changeCourt(selectedChoice)}>Confirmar cambio de prueba</button>
              <button type="button" className="btn-ghost min-h-11" onClick={() => setChoice(null)}>Conservar la pista</button>
            </div>
          </div>}
        </div>}
      </Tile>

      <Tile number={17} title="Cambiar o cancelar sin sorpresas" icon={Ticket}>
        <p className="text-sm text-mute">Política de ejemplo del club: cancelación gratis hasta 4 horas antes; después, el 50 %. Nunca se cobra en esta demo.</p>
        <dl className="my-3 grid grid-cols-2 gap-3 rounded-xl bg-paper p-3 text-sm">
          <div><dt className="text-mute">Fecha límite</dt><dd className="font-bold">{madridClock(start - 4 * 3_600_000, match.date)}</dd></div>
          <div><dt className="text-mute">Coste ahora</dt><dd className="font-bold">{money(cancelCost)}</dd></div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost min-h-11" disabled={!canEdit} onClick={() => setPendingCancel(match.id)}>Revisar cancelación</button>
          <button type="button" className="btn-ghost min-h-11" disabled={!canEdit} onClick={() => navigate('reservas')}>Buscar otra pista sin cancelar</button>
        </div>
        {pendingCancel === match.id && canEdit && <div className="mt-3 rounded-xl border border-clay bg-clay-soft p-3 text-sm" role="group" aria-label="Confirmar cancelación">
          <p>Vas a liberar <b>{court.name} a las {hhmm(match.start)}</b> en la demo. El coste mostrado de {money(cancelCost)} es ficticio.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-11" onClick={() => {
              update((s) => ({ ...s, bookings: s.bookings.map((b) => b.id === match.id && active(b) && b.status !== 'checked-in' ? { ...b, status: 'cancelled' } : b) }))
              setPendingCancel('')
              notify('Reserva cancelada solo en la demo.')
            }}>Confirmar cancelación de prueba</button>
            <button type="button" className="btn-ghost min-h-11" onClick={() => setPendingCancel('')}>No cancelar</button>
          </div>
        </div>}
        {!canEdit && <p className="mt-2 text-xs text-mute">Los partidos iniciados, pasados o registrados en recepción no se pueden cancelar aquí.</p>}
      </Tile>

      <Tile number={18} title="Cuenta del partido" icon={Coins}>
        <p className="text-sm text-mute">Comparte el coste entre los jugadores confirmados y marca qué parte se ha cubierto. No se envía dinero. Si cambia el precio o el grupo, se vuelve a revisar el reparto.</p>
        <p className="my-3 rounded-xl bg-paper p-3 text-sm"><b>Total {money(match.price)}</b> · Marcado {money(paidCents / 100)}</p>
        {unique.length === 0 ? <p className="text-sm text-mute">No hay jugadores confirmados para repartir.</p> :
          <ul className="divide-y divide-line">{unique.map((id, i) => <li key={id} className="flex min-h-11 items-center justify-between gap-2">
            <label className="flex min-h-11 min-w-0 items-center gap-2 text-sm">
              <input type="checkbox" checked={playersPaid.includes(id)} onChange={(e) => {
                const marked = e.target.checked
                setPaid((p) => ({ ...p, [paymentKey]: marked ? Array.from(new Set([...(p[paymentKey] ?? []), id])) : (p[paymentKey] ?? []).filter((x) => x !== id) }))
              }} aria-label={`Marcar como pagado: ${personName(id)}`} />
              <span>{personName(id)}</span>
            </label>
            <strong className="shrink-0 text-sm">{money(amounts[i] / 100)}</strong>
          </li>)}</ul>}
      </Tile>
    </div>
  </div>
}

function madridClock(ms: number, eventDate: string) {
  const p = Object.fromEntries(madrid.formatToParts(ms).map(({ type, value }) => [type, value]))
  const day = `${p.year}-${p.month}-${p.day}`
  const label = day === eventDate ? 'Ese día' : day === addDays(eventDate, -1) ? 'El día anterior' : fmtDate(day)
  return `${label} a las ${p.hour}:${p.minute}`
}
