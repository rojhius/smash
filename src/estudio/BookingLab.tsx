import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarRange, Clock3, MapPin, Search, Star } from 'lucide-react'
import { available, money, uid, useLocal, type LabBooking, type Props } from './model'
import { CLUBS, addDays, fromIso, hhmm, ME, nowMinutes, priceFor, today, type Sport } from '../data'

type Slot = { clubId: string; courtId: string; date: string; start: number; duration: number }
type CourtMeta = { key: string; club: typeof CLUBS[number]; court: typeof CLUBS[number]['courts'][number]; surface: string; lit: boolean }
type Sort = 'time' | 'price' | 'distance'
const courts: CourtMeta[] = CLUBS.flatMap((club, i) => club.courts.map((court, j) => ({
  key: club.id + '/' + court.id, club, court,
  surface: court.sport === 'padel' ? 'Césped sintético' : i % 2 ? 'Tierra batida' : 'Pista dura',
  lit: court.indoor || (i + j) % 4 !== 0,
})))
const courtOf = (s: Slot) => courts.find((c) => c.club.id === s.clubId && c.court.id === s.courtId)!
const starter = (c: CourtMeta, date: string, start: number, duration: number): Slot => ({ clubId: c.club.id, courtId: c.court.id, date, start, duration })
const slotKey = (s: Slot) => [s.clubId, s.courtId, s.date, s.start, s.duration].join('/')
const price = (s: Slot) => priceFor(courtOf(s).club, s.date, s.start, s.duration)
const day = (s: string) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).format(fromIso(s))
const hours = Array.from({ length: 30 }, (_, i) => 480 + 30 * i)
const input = 'mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-court'
const action = 'min-h-11'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block min-w-0 text-sm font-semibold text-ink">{label}{children}</label>
}
function Panel({ number, title, summary, children }: { number: string; title: string; summary: string; children: ReactNode }) {
  return <section id={'smash-' + number} className="card scroll-mt-24 p-4 sm:p-5" aria-labelledby={'title-' + number}>
    <div className="mb-4 flex gap-3">
      <div><h3 className="text-xl font-bold tracking-tight" id={'title-' + number}>{title}</h3><p className="mt-1 text-sm text-mute">{summary}</p></div>
    </div>
    {children}
  </section>
}

function SlotLabel({ value }: { value: Slot }) {
  const { club, court } = courtOf(value)
  return <>
    <span className="block font-bold">{club.name} · {court.name}</span>
    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
      <span className="inline-flex items-center gap-1"><Clock3 size={13} aria-hidden="true" /> {day(value.date)} · {hhmm(value.start)} · {value.duration} min</span>
      <span className="inline-flex items-center gap-1"><MapPin size={13} aria-hidden="true" /> {club.distance.toLocaleString('es-ES')} km orientativos</span>
      <span className="font-bold text-ink">{money(price(value))}</span>
    </span>
  </>
}

function CourtSelect({ label, value, onChange, allowed = courts }: { label: string; value: string; onChange: (value: string) => void; allowed?: CourtMeta[] }) {
  return <Field label={label}>
    <select value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      {allowed.map(({ key, club, court }) => <option key={key} value={key}>{club.name} · {court.name}</option>)}
    </select>
  </Field>
}

function HourSelect({ label, value, onChange, end = false }: { label: string; value: number; onChange: (value: number) => void; end?: boolean }) {
  return <Field label={label}><select value={value} onChange={(e) => onChange(Number(e.target.value))} className={input}>
    {(end ? [...hours.slice(1), 1380] : hours).map((min) => <option key={min} value={min}>{hhmm(min)}</option>)}
  </select></Field>
}

type Recurrence = { id: string; dates: { slot: Slot; bookingId?: string }[] }
type Wait = { id: string; slot: Slot }
const free = (bookings: LabBooking[], s: Slot) => available(bookings, s.clubId, s.courtId, s.date, s.start, s.duration)
const playable = (s: Slot) => s.date >= today() && (s.date > today() || s.start >= nowMinutes()) && s.start >= 480 && s.start + s.duration <= 1380
const tomorrow = () => addDays(today(), 1)
const makeBooking = (s: Slot, players = [ME], name = 'Reserva de Estudio'): LabBooking => ({
  ...s, id: uid(), price: price(s), mine: true, players, createdAt: Date.now(), name, status: 'confirmed',
})
const market = (bookings: LabBooking[], match: { sport: Sport; date: string; begin: number; end: number; duration: number; indoor: boolean; clubId?: string }) =>
  courts.filter((c) => c.court.sport === match.sport && (!match.indoor || c.court.indoor) && (!match.clubId || c.club.id === match.clubId))
    .flatMap((c) => hours.filter((start) => start >= match.begin && start + match.duration <= match.end)
      .map((start) => starter(c, match.date, start, match.duration)).filter((s) => playable(s) && free(bookings, s)))

export function BookingLab({ state, update, notify, navigate }: Props) {
  const suggested = state.rematch
  const [sport, setSport] = useState<Sport>(() => suggested?.sport ?? 'padel')
  const [date, setDate] = useState(tomorrow)
  const [begin, setBegin] = useState(17 * 60)
  const [end, setEnd] = useState(22 * 60)
  const [duration, setDuration] = useState(suggested?.sport === 'tenis' ? 60 : 90)
  const [indoor, setIndoor] = useState(false)
  const [searchClub, setSearchClub] = useState(suggested?.clubId ?? '')
  const [sort, setSort] = useState<Sort>('time')
  const [rows, setRows] = useState(4)
  const [preview, setPreview] = useState<Slot | null>(null)
  const review = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!preview) return
    review.current?.scrollIntoView({ block: 'nearest' })
    review.current?.focus({ preventScroll: true })
  }, [preview])
  const [favorite, saveFavorite] = useLocal<Omit<Slot, 'date'> | null>('booking-favorite', null)
  const [compareA, setCompareA] = useState(courts[0].key)
  const [compareB, setCompareB] = useState(courts.find((c) => c.court.sport === 'padel' && c.club.id !== courts[0].club.id)!.key)
  const [waitCourt, setWaitCourt] = useState(courts[0].key)
  const [waitDate, setWaitDate] = useState(tomorrow)
  const [waitStart, setWaitStart] = useState(19 * 60)
  const [waitDuration, setWaitDuration] = useState(90)
  const [waitlist, setWaitlist] = useLocal<Wait[]>('booking-waitlist', [])
  const [weeklyCourt, setWeeklyCourt] = useState(courts[0].key)
  const [weeklyDate, setWeeklyDate] = useState(tomorrow)
  const [weeklyStart, setWeeklyStart] = useState(19 * 60)
  const [weeklyDuration, setWeeklyDuration] = useState(90)
  const [weeks, setWeeks] = useState(4)
  const [recurrences, setRecurrences] = useLocal<Recurrence[]>('booking-weekly', [])
  const [checkingWeek, setCheckingWeek] = useState(false)

  const slots = useMemo(() => market(state.bookings, { sport, date, begin, end, duration, indoor, clubId: searchClub }).sort((a, b) => {
    const byTime = a.start - b.start
    return sort === 'price' ? price(a) - price(b) || byTime : sort === 'distance' ? courtOf(a).club.distance - courtOf(b).club.distance || byTime : byTime || price(a) - price(b)
  }), [begin, date, duration, end, indoor, searchClub, sort, sport, state.bookings])

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = addDays(date, i)
    const freeSlots = market(state.bookings, { sport, date: d, begin, end, duration, indoor, clubId: searchClub })
    return { day: d, count: freeSlots.length, times: [...new Set(freeSlots.map((s) => s.start).sort((a, b) => a - b))].slice(0, 3) }
  }), [begin, date, duration, end, indoor, searchClub, sport, state.bookings])

  const waitSlot = starter(courts.find((c) => c.key === waitCourt)!, waitDate, waitStart, waitDuration)
  const weekly = Array.from({ length: weeks }, (_, i) => starter(courts.find((c) => c.key === weeklyCourt)!, addDays(weeklyDate, 7 * i), weeklyStart, weeklyDuration))
  const weeklyFree = weekly.filter((s) => playable(s) && free(state.bookings, s))
  const comparable = courts.filter((c) => c.court.sport === sport)

  function setFormat(next: Sport) {
    setSport(next)
    setDuration(next === 'padel' ? 90 : 60)
    setSearchClub('')
    const same = courts.filter((c) => c.court.sport === next)
    setCompareA(same[0].key)
    setCompareB((same.find((c) => c.club.id !== same[0].club.id) ?? same[1] ?? same[0]).key)
  }
  function save(slot: Slot) {
    if (!playable(slot) || !free(state.bookings, slot)) { notify('El hueco no está disponible. Prueba otro horario.'); setPreview(null); return }
    const match = courtOf(slot)
    const pending = state.rematch
    const players = pending && pending.sport === match.court.sport ? [...new Set([ME, ...pending.players])].slice(0, match.court.sport === 'padel' ? 4 : 2) : [ME]
    const b = makeBooking(slot, players)
    update((s) => free(s.bookings, slot) ? {
      ...s, bookings: [...s.bookings, b], selectedId: b.id,
      rematch: pending?.sport === match.court.sport ? null : s.rematch,
    } : s)
    setPreview(null)
    notify('Reserva de prueba guardada. Puedes verla en «Hoy juego».')
  }
  function toggleFavorite(slot: Slot) {
    const { clubId, courtId, duration, start } = slot
    saveFavorite({ clubId, courtId, duration, start })
    notify('Horario guardado para reservarlo en dos toques.')
  }
  function simulateRelease(w: Wait) {
    const { slot } = w
    if (!playable(slot)) { notify('Este horario de prueba ya ha pasado.'); return }
    const blockers = state.bookings.filter((b) => b.clubId === slot.clubId && b.courtId === slot.courtId && b.date === slot.date && b.start < slot.start + slot.duration && slot.start < b.start + b.duration && b.status !== 'cancelled')
    if (blockers.some((b) => b.mine || b.block || b.status === 'blocked' || b.status === 'checked-in' || b.status === 'no-show')) {
      notify('Este ejemplo protege reservas propias, llegadas y bloqueos. Elige otro hueco ocupado.'); return
    }
    const ids = blockers.map((b) => b.id)
    if (!ids.length) { notify('El hueco ya está libre y puedes revisarlo.'); return }
    update((s) => ({ ...s, bookings: s.bookings.map((b) => ids.includes(b.id) ? { ...b, status: 'cancelled' } : b) }))
    notify('Aviso de prueba: se ha liberado tu pista. Aún no se ha reservado.')
  }
  function saveWeekly() {
    if (!weeklyFree.length || !checkingWeek) return
    const series = weeklyFree.map((x) => makeBooking(x, [ME], 'Partido semanal de Estudio'))
    update((s) => {
      const confirmed = series.filter((b) => free(s.bookings, b))
      return { ...s, bookings: [...s.bookings, ...confirmed], selectedId: confirmed[0]?.id ?? s.selectedId }
    })
    setRecurrences([{ id: uid(), dates: weekly.map((slot) => ({ slot, bookingId: series.find((b) => slotKey(b) === slotKey(slot))?.id })) }, ...recurrences].slice(0, 6))
    setCheckingWeek(false)
    notify(`${series.length} fechas guardadas; las que no encajan no se han reservado.`)
  }
  function showOccupiedExample() {
    const b = state.bookings.find((x) => playable(x) && x.date >= tomorrow() && !x.mine && !x.block && x.status !== 'cancelled' && x.status !== 'checked-in' && x.status !== 'no-show' && x.status !== 'blocked')
    if (!b) { notify('No hay una reserva ajena de ejemplo. Prueba otra fecha.'); return }
    setWaitCourt(b.clubId + '/' + b.courtId)
    setWaitDate(b.date)
    setWaitStart(b.start)
    setWaitDuration(b.duration)
    notify('Hueco de prueba seleccionado. Ahora puedes apuntarte a la lista.')
  }

  return <div className="space-y-4">
    {preview && <section className="card scroll-mt-24 border-court bg-court-soft p-4 sm:p-5" aria-labelledby="smash-book-preview" tabIndex={-1} ref={review}>
      <h3 id="smash-book-preview" className="mb-2 text-lg font-bold">Revisar reserva de prueba</h3>
      <SlotLabel value={preview} />
      <p className="mt-2 text-sm text-mute">{free(state.bookings, preview) && playable(preview) ? 'No se hará ningún pago ni se reservará una pista real.' : 'Este hueco está ocupado o fuera de horario.'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={'btn-ball ' + action} disabled={!playable(preview) || !free(state.bookings, preview)} onClick={() => save(preview)}>Confirmar reserva de prueba</button>
        <button className={'btn-ghost ' + action} onClick={() => toggleFavorite(preview)}><Star size={16}/> Guardar favorito</button>
        <button className={'btn-ghost ' + action} onClick={() => setPreview(null)}>Cerrar revisión</button>
      </div>
    </section>}
    <Panel number="01" title="Encuentra el mejor hueco" summary="Elige cuándo podéis jugar y ordena los huecos por hora, precio o distancia.">
      {suggested && <p className="mb-3 rounded-xl bg-ball-soft p-3 text-sm">Revancha preparada: se usará la misma lista de jugadores al reservar en el deporte original.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="Deporte"><select value={sport} onChange={(e) => setFormat(e.target.value as Sport)} className={input}><option value="padel">Pádel</option><option value="tenis">Tenis</option></select></Field>
        <Field label="Fecha de búsqueda"><input type="date" min={today()} value={date} onChange={(e) => { if (e.target.value) setDate(e.target.value) }} className={input} /></Field>
        <HourSelect label="Desde las" value={begin} onChange={setBegin} />
        <HourSelect label="Hasta las" value={end} onChange={setEnd} end />
        <Field label="Duración"><select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={input}><option value={60}>60 min</option><option value={90}>90 min</option><option value={120}>120 min</option></select></Field>
        <Field label="Club"><select value={searchClub} onChange={(e) => setSearchClub(e.target.value)} className={input}><option value="">Todos los clubes</option>{CLUBS.filter((c) => c.courts.some((x) => x.sport === sport)).map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Orden"><select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={input}><option value="time">Hora más temprana</option><option value="price">Menor precio</option><option value="distance">Más cerca</option></select></Field>
        <label className="flex min-h-11 items-center gap-2 self-end text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-court" checked={indoor} onChange={(e) => setIndoor(e.target.checked)} /> Solo pistas cubiertas</label>
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm font-semibold" aria-live="polite"><Search size={16} aria-hidden="true"/>{end < begin + duration ? 'Amplía el intervalo para que quepa el partido.' : `${slots.length} huecos disponibles`}</p>
      {slots.length > 0 && <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
        {slots.slice(0, rows).map((s) => <li key={slotKey(s)} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm"><SlotLabel value={s} /></div>
          <div className="flex flex-wrap gap-2"><button className={'btn-ghost ' + action} onClick={() => toggleFavorite(s)} aria-label={`Guardar favorito: ${courtOf(s).court.name}, ${courtOf(s).club.name}, ${hhmm(s.start)}`}><Star size={16} aria-hidden="true" /></button><button className={'btn-primary ' + action} onClick={() => setPreview(s)}>Revisar</button></div>
        </li>)}
      </ul>}
      {slots.length > rows && <button className={'btn-ghost mt-3 ' + action} onClick={() => setRows(rows + 12)}>Ver más horarios</button>}
      {rows > 4 && slots.length > 4 && <button className={'btn-ghost ml-2 mt-3 ' + action} onClick={() => setRows(4)}>Ver menos horarios</button>}
      {slots.length === 0 && end >= begin + duration && <p className="mt-2 text-sm text-mute">Prueba otro día, más horas o una pista exterior.</p>}
    </Panel>
    <Panel number="02" title="Semana de un vistazo" summary="Siete días a la vez con los filtros de arriba. Abre un día para mirar sus pistas.">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {week.map((row) => <button key={row.day} type="button" className="min-h-24 rounded-xl border border-line bg-paper px-2 py-3 text-left hover:border-court disabled:opacity-70 sm:text-center" onClick={() => { setDate(row.day); document.getElementById('smash-01')?.scrollIntoView({ block: 'start' }) }}>
          <span className="block text-xs capitalize text-mute">{day(row.day)}</span>
          <span className="my-1 block font-display text-xl font-bold">{row.count}</span>
          <span className="block text-[11px] leading-5 text-mute">{row.times.length ? row.times.map(hhmm).join(' · ') : 'Sin huecos'}</span>
        </button>)}
      </div>
    </Panel>
    <Panel number="03" title="Comparador de pistas" summary="Compara dos pistas del mismo deporte con precios para la fecha y hora de búsqueda.">
      <div className="grid gap-3 sm:grid-cols-2">
        {[{ key: compareA, label: 'Primera pista', set: setCompareA }, { key: compareB, label: 'Segunda pista', set: setCompareB }].map((x) => {
          const picked = courts.find((c) => c.key === x.key)!
          const s = starter(picked, date, begin, duration)
          return <div key={x.label} className="rounded-xl border border-line p-3">
            <CourtSelect label={x.label} value={x.key} onChange={x.set} allowed={comparable} />
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <dt className="text-mute">Precio {duration} min</dt><dd className="font-bold">{money(price(s))}</dd>
              <dt className="text-mute">Superficie</dt><dd>{picked.surface}</dd>
              <dt className="text-mute">Tipo</dt><dd>{picked.court.indoor ? 'Cubierta' : 'Exterior'}</dd>
              <dt className="text-mute">Iluminación</dt><dd>{picked.lit ? 'Sí' : 'No'}</dd>
              <dt className="text-mute">Distancia</dt><dd>{picked.club.distance.toLocaleString('es-ES')} km orientativos</dd>
              <dt className="text-mute">Servicios</dt><dd className="capitalize">{picked.club.services.join(', ')}</dd>
            </dl>
            <button type="button" className={'btn-ghost mt-3 ' + action} disabled={!playable(s) || !free(state.bookings, s)} onClick={() => setPreview(s)}>{playable(s) && free(state.bookings, s) ? 'Revisar este horario' : 'Horario no disponible'}</button>
          </div>
        })}
      </div>
    </Panel>
    <Panel number="04" title="Lista de espera" summary="Apúntate a un hueco ocupado. Si se libera, puedes revisarlo antes de decidir.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CourtSelect label="Pista en espera" value={waitCourt} onChange={setWaitCourt} />
        <Field label="Fecha de espera"><input type="date" min={today()} value={waitDate} onChange={(e) => { if (e.target.value) setWaitDate(e.target.value) }} className={input}/></Field>
        <HourSelect label="Hora de espera" value={waitStart} onChange={setWaitStart} />
        <Field label="Minutos de espera"><select value={waitDuration} onChange={(e) => setWaitDuration(Number(e.target.value))} className={input}><option value={60}>60 min de juego</option><option value={90}>90 min de juego</option><option value={120}>120 min de juego</option></select></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={'btn-ghost ' + action} onClick={showOccupiedExample}>Cargar ejemplo ocupado</button>
        {playable(waitSlot) && (free(state.bookings, waitSlot)
          ? <button className={'btn-primary ' + action} onClick={() => setPreview(waitSlot)}>Está libre: revisar</button>
          : <button className={'btn-ball ' + action} disabled={waitlist.some((x) => slotKey(x.slot) === slotKey(waitSlot))} onClick={() => {
              if (waitlist.some((x) => slotKey(x.slot) === slotKey(waitSlot))) return
              setWaitlist([{ id: uid(), slot: waitSlot }, ...waitlist])
              notify('Ya estás en la lista de espera de prueba. No se enviará ningún mensaje externo.')
            }}>Apuntarme a la lista</button>)}
      </div>
      <div className="mt-3 space-y-2" aria-live="polite">
        {!waitlist.length && <p className="text-sm text-mute">Todavía no tienes huecos en espera.</p>}
        {waitlist.map((w) => {
          const canReview = playable(w.slot) && free(state.bookings, w.slot)
          const status = !playable(w.slot) ? 'Horario pasado' : canReview ? 'Hueco liberado · sin reserva' : 'En espera'
          return <div key={w.id} className="rounded-xl border border-line p-3 text-sm">
            <p className={`mb-1 inline-block rounded-full px-2 py-1 text-xs font-bold ${canReview ? 'bg-ball-soft' : 'bg-paper'}`}>{status}</p>
            <SlotLabel value={w.slot} />
            <div className="mt-2 flex flex-wrap gap-2">
              {canReview ? <button className={'btn-ball ' + action} onClick={() => setPreview(w.slot)}>Revisar el hueco liberado</button> : playable(w.slot) && <button className={'btn-ghost ' + action} onClick={() => simulateRelease(w)}>Simular liberación</button>}
              <button className={'btn-ghost ' + action} onClick={() => setWaitlist(waitlist.filter((x) => x.id !== w.id))}>Quitar de la lista</button>
            </div>
          </div>
        })}
      </div>
    </Panel>
    <Panel number="05" title="Reserva en dos toques" summary="Guarda tu club, pista y hora. La próxima vez solo revisas y confirmas.">
      {!favorite
        ? <p className="rounded-xl bg-paper p-3 text-sm text-mute">Pulsa la estrella de uno de los huecos de arriba para guardar tu favorito.</p>
        : <>
          <div className="rounded-xl bg-paper p-3 text-sm"><SlotLabel value={{ ...favorite, date }} /></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={'btn-ball ' + action} onClick={() => setPreview({ ...favorite, date })}><Star size={16}/> Revisar mi favorito</button>
            <button className={'btn-ghost ' + action} onClick={() => saveFavorite(null)}>Quitar favorito</button>
          </div>
          <p className="mt-2 text-xs text-mute">Usa la fecha seleccionada en «Encuentra el mejor hueco». La disponibilidad se comprueba antes de confirmar.</p>
        </>}
    </Panel>
    <Panel number="06" title="Partido fijo semanal" summary="Elige un día y una hora. Antes de guardar la serie verás qué semanas encajan y cuáles no.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <CourtSelect label="Pista semanal" value={weeklyCourt} onChange={(v) => { setWeeklyCourt(v); setCheckingWeek(false) }} />
        <Field label="Primera fecha"><input type="date" min={today()} value={weeklyDate} onChange={(e) => { if (e.target.value) { setWeeklyDate(e.target.value); setCheckingWeek(false) } }} className={input}/></Field>
        <HourSelect label="Hora semanal" value={weeklyStart} onChange={(v) => { setWeeklyStart(v); setCheckingWeek(false) }} />
        <Field label="Duración semanal"><select value={weeklyDuration} onChange={(e) => { setWeeklyDuration(Number(e.target.value)); setCheckingWeek(false) }} className={input}><option value={60}>60 min</option><option value={90}>90 min</option><option value={120}>120 min</option></select></Field>
        <Field label="Semanas"><select value={weeks} onChange={(e) => { setWeeks(Number(e.target.value)); setCheckingWeek(false) }} className={input}>{[2, 3, 4, 5, 6].map((n) => <option value={n} key={n}>{n} semanas</option>)}</select></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={'btn-primary ' + action} onClick={() => setCheckingWeek(true)}><CalendarRange size={16} aria-hidden="true"/> Comprobar fechas</button>
        {checkingWeek && <button className={'btn-ball ' + action} disabled={!weeklyFree.length} onClick={saveWeekly}>Confirmar {weeklyFree.length} {weeklyFree.length === 1 ? 'fecha libre' : 'fechas libres'}</button>}
      </div>
      {checkingWeek && <ul aria-live="polite" className="mt-3 divide-y divide-line rounded-xl border border-line">
        {weekly.map((slot) => {
          const ok = playable(slot) && free(state.bookings, slot)
          return <li key={slotKey(slot)} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span className="font-semibold">{day(slot.date)} · {hhmm(slot.start)}</span><span className={`rounded-full px-2 py-1 text-xs font-bold ${ok ? 'bg-ball-soft' : 'bg-clay-soft'}`}>{ok ? `Libre · ${money(price(slot))}` : 'Sin disponibilidad'}</span></li>
        })}
      </ul>}
      {recurrences.length > 0 && <div className="mt-4">
        <p className="mb-2 text-sm font-bold">Series guardadas</p>
        {recurrences.map((series) => <div key={series.id} className="mb-2 rounded-xl bg-paper p-3 text-sm">
          <p className="font-semibold">{courtOf(series.dates[0].slot).club.name} · {courtOf(series.dates[0].slot).court.name} · {hhmm(series.dates[0].slot.start)}</p>
          <ul className="mt-2 flex flex-wrap gap-2">{series.dates.map(({ slot, bookingId }) => {
            const b = state.bookings.find((x) => x.id === bookingId)
            return <li className={`rounded-full px-2 py-1 text-xs ${b && b.status !== 'cancelled' ? 'bg-ball-soft' : 'bg-white'}`} key={slot.date}>{day(slot.date)} · {b?.status === 'cancelled' ? 'cancelada' : b ? 'reservada' : 'sin reserva'}</li>
          })}</ul>
        </div>)}
        <button className={'btn-ghost ' + action} onClick={() => navigate('hoy')}>Ver mis reservas de prueba</button>
      </div>}
    </Panel>
  </div>
}
