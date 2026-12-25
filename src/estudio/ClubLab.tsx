import { useMemo, useState, type ReactNode } from 'react'
import { Building2, CalendarClock, ChartNoAxesColumn, Check, Clock, Download, QrCode, Ticket, Wrench } from 'lucide-react'
import { QR } from '../ui'
import { addDays, CLUBS, hhmm, PLAYERS, today } from '../data'
import { active, available, uid, useLocal, type LabBooking, type Props } from './model'

const field = 'w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2.5 text-sm focus:border-court'
const action = 'btn-ghost min-h-11'
function LabCard({ number, title, subtitle, icon, children }: { number: number; title: string; subtitle: string; icon: ReactNode; children: ReactNode }) {
  return <section id={`mejora-${number}`} className="card min-w-0 overflow-hidden scroll-mt-24">
    <div className="flex items-start gap-3 border-b border-line p-4 sm:p-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-ball">{icon}</span>
      <div className="min-w-0"><h2 className="text-xl font-bold">{title}</h2><p className="text-sm text-mute">{subtitle}</p></div></div>
    <div className="space-y-4 p-4 sm:p-5">{children}</div>
  </section>
}

type Pass = { code: string; bookingId: string; date: string; courtId: string; start: number; used: boolean }
type BondUse = { id: string; date: string; reversed: boolean }
type Bond = { id: string; name: string; total: number; expiry: string; uses: BondUse[] }
type ClubOffer = { id: string; clubId: string; date: string; start: number; discount: number }
type Extras = { passes: Pass[]; bonds: Bond[]; offers: ClubOffer[] }
const defaultExtras = (): Extras => ({
  passes: [],
  bonds: [{ id: 'initial-bond', name: 'Álex · Bono 5 pistas', total: 5, expiry: addDays(today(), 45), uses: [] }],
  offers: [],
})
const codeFor = () => `SMASH-${uid().slice(0, 8).toUpperCase()}`
const pct = (n: number, d: number) => d ? Math.round(n / d * 100) : 0
const rangesOverlap = (aStart: number, aDuration: number, bStart: number, bDuration: number) =>
  aStart < bStart + bDuration && bStart < aStart + aDuration
const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { dateStyle: 'medium' })

function downloadReport(rows: (string | number)[][], date: string) {
  const csv = '\ufeff' + rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = `smash-ocupacion-${date}.csv`; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const START = 8 * 60, END = 23 * 60, STEP = 30
const CAP = (END - START) / STEP
const slots = Array.from({ length: CAP }, (_, i) => START + i * STEP)
const unchanged = (p: Pass, b: LabBooking) => p.bookingId === b.id && p.date === b.date && p.courtId === b.courtId && p.start === b.start
const isBlock = (b: LabBooking) => b.status === 'blocked' || Boolean(b.block)
const isBooking = (b: LabBooking) => !isBlock(b)
const statusText = (b: LabBooking) =>
  b.status === 'checked-in' ? 'Ha llegado' : b.status === 'cancelled' ? 'Cancelada' : b.status === 'no-show' ? 'No presentado' : isBlock(b) ? 'Bloqueada' : 'Pendiente de llegar'

type Section = 'resumen' | 'agenda' | 'recepcion' | 'precios' | 'bonos'
const sectionCards: Record<Section, number[]> = { resumen:[30], agenda:[26], recepcion:[25,27], precios:[28,29], bonos:[28] }
export function ClubLab({ state, update, notify, section, selectedClubId }: Props & {section?: Section; selectedClubId?: string}) {
  const show = (n:number) => !section || sectionCards[section].includes(n)
  const mine = state.bookings.find(b => b.id === state.selectedId && active(b) && isBooking(b))
  const [clubId, setClubId] = useState(selectedClubId ?? mine?.clubId ?? CLUBS[0].id)
  const club = CLUBS.find(c => c.id === clubId) ?? CLUBS[0]
  const [date, setDate] = useState(mine?.date ?? today())
  const [courtId, setCourtId] = useState(club.id===mine?.clubId ? mine.courtId : club.courts[0].id)
  const [blockStart, setBlockStart] = useState(mine?.start ?? 18 * 60)
  const [duration, setDuration] = useState(60)
  const [maintenancePreview, setMaintenancePreview] = useState(false)
  const [reservationId, setReservationId] = useState('')
  const [token, setToken] = useState('')
  const [visiblePass, setVisiblePass] = useState('')
  const [bondSelector, setBondSelector] = useState('')
  const [bondName, setBondName] = useState('')
  const [bondTotal, setBondTotal] = useState(5)
  const [bondExpiry, setBondExpiry] = useState(addDays(today(), 60))
  const [discount, setDiscount] = useState(15)
  const [week, setWeek] = useState(false)
  const [extras, setExtras] = useLocal<Extras>('club-30-v1', defaultExtras)
  const dailyRows = state.bookings.filter(b => b.clubId === club.id && b.date === date)
  const receptionRows = dailyRows.filter(isBooking).sort((a, b) => a.start - b.start || a.courtId.localeCompare(b.courtId))
  const arriving = receptionRows.filter(b => b.status !== 'cancelled' && b.status !== 'no-show')
  const selectedBooking = arriving.find(b => b.id === reservationId) ?? arriving.find(b => b.status !== 'checked-in') ?? arriving[0]
  const generatedPass = extras.passes.find(p => p.code === visiblePass)
  const bond = extras.bonds.find(b => b.id === bondSelector) ?? extras.bonds[0]
  const used = bond?.uses.filter(u => !u.reversed).length ?? 0
  const proposed = receptionRows.filter(b => active(b) && b.courtId === courtId && rangesOverlap(b.start, b.duration, blockStart, duration))
  const existingBlocks = dailyRows.filter(b => active(b) && isBlock(b))
  const pending = receptionRows.filter(b => active(b) && existingBlocks.some(x => x.courtId === b.courtId && rangesOverlap(b.start, b.duration, x.start, x.duration)))
  const courtName = (id: string) => club.courts.find(c => c.id === id)?.name ?? id
  const bookingName = (b: LabBooking) => b.name || PLAYERS.find(p => p.id === b.players[0])?.name || 'Reserva demo'
  const playerNames = (b: LabBooking) => b.players.map(id => PLAYERS.find(p => p.id === id)?.name).filter(Boolean).join(', ')
  const blockOverlaps = existingBlocks.some(b => b.courtId === courtId && rangesOverlap(b.start, b.duration, blockStart, duration))
  const blockValid = blockStart >= START && blockStart + duration <= END && !blockOverlaps

  const slotsByDateAndCourt = useMemo(() => {
    const index = new Map<string, LabBooking[]>()
    for (const b of state.bookings) {
      if (b.clubId !== club.id) continue
      const key = `${b.date}/${b.courtId}`
      const entries = index.get(key)
      if (entries) entries.push(b)
      else index.set(key, [b])
    }
    return index
  }, [state.bookings, club.id])
  const reservationsAt = (d: string, c: string, start: number) =>
    (slotsByDateAndCourt.get(`${d}/${c}`) ?? []).filter(b => rangesOverlap(b.start, b.duration, start, STEP))
  function summarize(dates: string[], courtIds: string[], timeSlots: number[]) {
    let offeredSlots = 0, occupiedSlots = 0, blockedSlots = 0, maintenanceConflicts = 0
    for (const d of dates) for (const c of courtIds) for (const start of timeSlots) {
      const bucket = reservationsAt(d, c, start)
      const matched = bucket.some(b => isBooking(b) && active(b) && b.status !== 'no-show' && b.status !== 'cancelled')
      if (bucket.some(b => isBlock(b) && active(b))) {
        blockedSlots++
        if (matched) maintenanceConflicts++
        continue
      }
      offeredSlots++
      if (matched) occupiedSlots++
    }
    return { offeredSlots, occupiedSlots, blockedSlots, maintenanceConflicts }
  }
  const timeBands = [8, 10, 12, 14, 16, 18, 20, 22].map(h => {
    const start = h * 60, close = Math.min(start + 120, END)
    const stats = summarize([date], club.courts.map(c => c.id), slots.filter(m => m >= start && m < close))
    return { ...stats, start, close, rate: pct(stats.occupiedSlots, stats.offeredSlots) }
  }).filter(x => x.offeredSlots > x.occupiedSlots).sort((a, b) => a.rate - b.rate || a.start - b.start).slice(0, 3)
  const dates = week ? Array.from({ length: 7 }, (_, i) => addDays(date, i)) : [date]
  const statistics = club.courts.map(c => {
    const entries = state.bookings.filter(b => b.clubId === club.id && b.courtId === c.id && dates.includes(b.date) && isBooking(b))
    const times = summarize(dates, [c.id], slots)
    return { court: c.name, ...times, confirmed: entries.filter(b => b.status !== 'cancelled' && b.status !== 'no-show').length,
      cancelled: entries.filter(b => b.status === 'cancelled').length, absences: entries.filter(b => b.status === 'no-show').length }
  })
  const aggregate = statistics.reduce((a, r) => ({ offered: a.offered + r.offeredSlots, occupied: a.occupied + r.occupiedSlots,
    blocked: a.blocked + r.blockedSlots, conflicts: a.conflicts + r.maintenanceConflicts, confirmed: a.confirmed + r.confirmed,
    cancelled: a.cancelled + r.cancelled, absences: a.absences + r.absences }), { offered: 0, occupied: 0, blocked: 0, conflicts: 0, confirmed: 0, cancelled: 0, absences: 0 })

  function markArrival(id: string) {
    update(s => ({ ...s, bookings: s.bookings.map(b => b.id === id && active(b) && isBooking(b) ? { ...b, status: 'checked-in' } : b) }))
    notify('Llegada marcada en el listado de prueba.')
  }

  function addMaintenance() {
    if (!maintenancePreview || !blockValid) return
    const block: LabBooking = { id: uid(), clubId: club.id, courtId, date, start: blockStart, duration, players: [], block: 'mantenimiento',
      price: 0, createdAt: Date.now(), status: 'blocked', name: 'Mantenimiento de prueba' }
    update(s => ({ ...s, bookings: [...s.bookings, block] }))
    setMaintenancePreview(false)
    notify(proposed.length ? 'Bloqueo guardado. Las reservas afectadas siguen anotadas para que puedas recolocarlas.' : 'Franja bloqueada para mantenimiento.')
  }

  function moveOption(b: LabBooking) {
    const type = club.courts.find(c => c.id === b.courtId)?.sport
    const valid = club.courts.filter(c => c.sport === type)
    const ordered = [...slots].sort((a, c) => Math.abs(a - b.start) - Math.abs(c - b.start))
    for (const start of ordered) for (const court of valid) {
      if (start + b.duration <= END && available(state.bookings, club.id, court.id, b.date, start, b.duration, b.id)) return { court, start }
    }
    return null
  }

  function issuePass() {
    if (!selectedBooking || selectedBooking.status === 'checked-in') return
    const pass = extras.passes.find(p => !p.used && unchanged(p, selectedBooking)) ??
      { code: codeFor(), bookingId: selectedBooking.id, date: selectedBooking.date, courtId: selectedBooking.courtId, start: selectedBooking.start, used: false }
    if (!extras.passes.some(p => p.code === pass.code)) setExtras({ ...extras, passes: [...extras.passes, pass] })
    setVisiblePass(pass.code)
    notify('Invitación de prueba lista. El código no contiene el teléfono ni el nombre.')
  }

  function redeem(raw: string) {
    const pass = extras.passes.find(p => p.code === raw.trim().toUpperCase())
    if (!pass) return notify('Código desconocido en este navegador.')
    if (pass.used) return notify('Ese código ya fue utilizado. La segunda entrada está bloqueada.')
    const b = state.bookings.find(b => b.clubId === club.id && b.date === date && unchanged(pass, b) && active(b) && isBooking(b))
    if (!b || b.status === 'checked-in') return notify('La reserva no coincide con esta recepción, se modificó o la llegada ya está registrada.')
    setExtras({ ...extras, passes: extras.passes.map(p => p.code === pass.code ? { ...p, used: true } : p) })
    markArrival(b.id)
  }

  const disabledBond = !bond || used >= bond.total || bond.expiry < date
  function saveBond() {
    if (!bondName.trim() || !Number.isInteger(bondTotal) || bondTotal < 1 || bondTotal > 30 || bondExpiry < date) return
    const created = { id: uid(), name: bondName.trim(), total: bondTotal, expiry: bondExpiry, uses: [] }
    setExtras({ ...extras, bonds: [...extras.bonds, created] })
    setBondSelector(created.id); setBondName('')
    notify('Bono ficticio creado; no se ha hecho ningún cobro.')
  }

  return <div className="space-y-5">
    <div className="card flex flex-wrap items-end gap-3 p-4">
      {!selectedClubId && <label className="min-w-[220px] flex-1 space-y-1"><span className="label">Club</span><select className={field} value={club.id} onChange={e => {
        const c = CLUBS.find(c => c.id === e.target.value) ?? CLUBS[0]
        setClubId(c.id); setCourtId(c.courts[0].id); setMaintenancePreview(false); setVisiblePass(''); setReservationId('')
      }}>{CLUBS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      <label className="min-w-[160px] flex-1 space-y-1"><span className="label">Día de trabajo</span><input type="date" className={field} value={date} onChange={e => {
        if (e.target.value) { setDate(e.target.value); setMaintenancePreview(false); setVisiblePass(''); setReservationId('') }
      }} /></label>
      <button className={action} onClick={() => { setDate(today()); setMaintenancePreview(false); setVisiblePass(''); setReservationId('') }}>Ir a hoy</button>
    </div>

    <div className={'grid items-start gap-5 '+(!section || sectionCards[section].length>1 ? 'xl:grid-cols-2':'')}>
      {show(25) && <LabCard number={25} title="Recepción de un vistazo" subtitle="Quién viene, qué pista tiene y quién ha llegado." icon={<Building2 size={20} />}>
        <div className="grid grid-cols-3 gap-2">
          {[['Con reserva', arriving.length], ['Han llegado', arriving.filter(b => b.status === 'checked-in').length], ['Pistas bloqueadas', new Set(existingBlocks.map(b => b.courtId)).size]].map(([label, n]) =>
            <div key={label} className="rounded-xl bg-paper p-2 text-sm sm:p-3"><strong className="block font-display text-xl">{n}</strong>{label}</div>)}
        </div>
        {receptionRows.length ? <div className="max-h-80 space-y-2 overflow-auto" aria-label="Reservas del día" tabIndex={0}>
          {receptionRows.map(b => <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
            <div className="min-w-0"><strong>{hhmm(b.start)} · {courtName(b.courtId)} · {bookingName(b)}</strong>
              <p className="break-words text-xs text-mute">{statusText(b)}{playerNames(b) ? ` · ${playerNames(b)}` : ''}</p></div>
            {b.status !== 'checked-in' && b.status !== 'cancelled' && b.status !== 'no-show' &&
              <div className="flex flex-wrap gap-1"><button className="btn-ball min-h-11" onClick={() => markArrival(b.id)}>Marcar llegada</button>
              <button className={action} onClick={() => { update(s => ({ ...s, bookings: s.bookings.map(r => r.id === b.id ? { ...r, status: 'no-show' } : r) })); notify('Ausencia registrada en el informe de prueba.') }}>No se presentó</button></div>}
          </div>)}
        </div> : <p className="text-sm text-mute">No hay reservas de prueba este día. Puedes reservar una pista o cambiar la fecha.</p>}
      </LabCard>}

      {show(26) && <LabCard number={26} title="Bloqueos por mantenimiento" subtitle="Comprueba los cruces antes de cerrar una pista y recoloca sin borrar nada." icon={<Wrench size={20} />}>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1"><span className="label">Pista</span><select className={field} value={courtId} onChange={e => { setCourtId(e.target.value); setMaintenancePreview(false) }}>
            {club.courts.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="space-y-1"><span className="label">Hora</span><select className={field} value={blockStart} onChange={e => { setBlockStart(Number(e.target.value)); setMaintenancePreview(false) }}>
            {slots.map(m => <option key={m} value={m}>{hhmm(m)}</option>)}</select></label>
          <label className="space-y-1"><span className="label">Duración</span><select className={field} value={duration} onChange={e => { setDuration(Number(e.target.value)); setMaintenancePreview(false) }}>
            {[30, 60, 90, 120, 180].map(m => <option key={m} value={m}>{m} minutos</option>)}</select></label>
        </div>
        <button className="btn-primary min-h-11" onClick={() => setMaintenancePreview(true)}>Ver a quién afecta</button>
        {maintenancePreview && <div className="space-y-3 rounded-xl bg-paper p-3 text-sm" role="status">
          {!blockValid ? <p>{blockOverlaps ? 'Ya hay un bloqueo en ese horario.' : 'El bloqueo acabaría fuera del horario del club.'}</p> : <>
            <p><strong>{proposed.length ? `${proposed.length} reserva(s) afectada(s)` : 'Sin reservas afectadas'}</strong></p>
            {!!proposed.length && <ul className="space-y-1">{proposed.map(b => <li key={b.id}>{hhmm(b.start)} · {bookingName(b)}</li>)}</ul>}
            <button className="btn-ball min-h-11" onClick={addMaintenance}>Confirmar bloqueo</button>
          </>}
        </div>}
        {existingBlocks.length > 0 && <ul className="space-y-2 text-sm">{existingBlocks.map(b => <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
          <span>{courtName(b.courtId)} · {hhmm(b.start)}–{hhmm(b.start + b.duration)}<span className="block text-xs text-mute">{b.block ?? 'Mantenimiento'}</span></span>
          {b.name === 'Mantenimiento de prueba' && <button className={action} onClick={() => { update(s => ({ ...s, bookings: s.bookings.filter(r => r.id !== b.id) })); notify('Bloqueo de prueba retirado.') }}>Quitar bloqueo</button>}
        </li>)}</ul>}
        {pending.length > 0 && <div className="space-y-2 rounded-xl bg-clay-soft p-3"><h3 className="text-sm font-bold">Reservas por recolocar</h3>
          {pending.map(b => { const alternative = moveOption(b); return <div key={b.id} className="text-sm">
            <p className="mb-1">{bookingName(b)} · {courtName(b.courtId)} · {hhmm(b.start)}</p>
            {alternative ? <button className={action} onClick={() => {
              update(s => ({ ...s, bookings: s.bookings.map(r => r.id === b.id ? { ...r, courtId: alternative.court.id, start: alternative.start } : r) }))
              notify('Reserva recolocada: conserva duración, jugadores y precio de prueba.')
            }}>Mover a {alternative.court.name} · {hhmm(alternative.start)}</button> : <p className="text-xs">No hay pista compatible libre en esta fecha.</p>}
          </div> })}
        </div>}
      </LabCard>}

      {show(27) && <LabCard number={27} title="Invitación con QR" subtitle="Valida una llegada una sola vez. La demostración no pide cámara, móvil ni cuenta." icon={<QrCode size={20} />}>
        {arriving.length ? <label className="block space-y-1"><span className="label">Reserva que recibe el QR</span>
          <select className={field} value={selectedBooking?.id ?? ''} onChange={e => { setReservationId(e.target.value); setVisiblePass('') }}>
            {arriving.map(b => <option value={b.id} key={b.id}>{hhmm(b.start)} · {courtName(b.courtId)} · {bookingName(b)}</option>)}</select></label>
          : <p className="text-sm text-mute">Elige un día con reservas para generar una invitación.</p>}
        <button className="btn-ball min-h-11" disabled={!selectedBooking || selectedBooking.status === 'checked-in'} onClick={issuePass}>Generar invitación QR</button>
        {generatedPass && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <QR value={generatedPass.code} size={122} /><div className="space-y-2"><p className="break-all font-mono text-sm font-bold">{generatedPass.code}</p>
          <span className="chip">{generatedPass.used ? 'Usado' : 'Sin usar'}</span>
          <button className={action} onClick={() => setToken(generatedPass.code)}>Cargar código en recepción</button></div>
        </div>}
        <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); redeem(token) }}>
          <label className="min-w-[170px] flex-1 space-y-1"><span className="label">Código de recepción</span><input className={field} value={token} onChange={e => setToken(e.target.value)} placeholder="SMASH-XXXXXXXX" autoCapitalize="characters" maxLength={24} /></label>
          <button className="btn-primary min-h-11" disabled={!token.trim()} type="submit"><Check size={16} />Validar llegada</button>
        </form>
        <p className="text-xs text-mute">Código de prueba sin datos de contacto. Su uso se guarda solo en este navegador y no autoriza el acceso a un club real.</p>
      </LabCard>}

      {show(28) && <LabCard number={28} title="Bonos de pista" subtitle="Saldo, caducidad y correcciones sin cobros ni datos personales." icon={<Ticket size={20} />}>
        <label className="block space-y-1"><span className="label">Bono</span><select className={field} value={bond?.id ?? ''} onChange={e => setBondSelector(e.target.value)}>
          {extras.bonds.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        {bond && <div className="rounded-xl bg-ball-soft p-3">
          <p className="font-display text-xl font-bold">{bond.total - used} de {bond.total} sesiones</p><p className="text-sm text-mute">{bond.expiry < date ? 'Caducado el' : 'Válido hasta el'} {fmtDate(bond.expiry)}</p>
          <button className="btn-primary mt-2 min-h-11" disabled={disabledBond} onClick={() => {
            if (disabledBond) return
            setExtras({ ...extras, bonds: extras.bonds.map(b => b.id === bond.id ? { ...b, uses: [...b.uses, { id: uid(), date, reversed: false }] } : b) })
            notify('Una sesión descontada del bono de prueba.')
          }}>Anotar uso</button>
        </div>}
        {bond && bond.uses.length > 0 && <div className="max-h-48 space-y-2 overflow-auto" tabIndex={0} aria-label="Movimientos del bono">
          {[...bond.uses].reverse().map(u => <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-2 text-sm">
            <span>{fmtDate(u.date)} · {u.reversed ? 'Uso revertido' : '1 sesión usada'}</span>
            {!u.reversed && <button className={action} onClick={() => {
              setExtras({ ...extras, bonds: extras.bonds.map(b => b.id === bond.id ? { ...b, uses: b.uses.map(v => v.id === u.id ? { ...v, reversed: true } : v) } : b) })
              notify('Sesión devuelta al bono de prueba.')
            }}>Revertir este uso</button>}
          </div>)}
        </div>}
        <details className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer font-semibold">Crear un bono de prueba</summary>
          <form className="mt-3 space-y-2" onSubmit={e => { e.preventDefault(); saveBond() }}>
            <label className="block space-y-1"><span className="label">Nombre ficticio del bono</span><input className={field} value={bondName} onChange={e => setBondName(e.target.value)} maxLength={40} required /></label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1"><span className="label">Sesiones</span><input className={field} type="number" min={1} max={30} value={bondTotal || ''} onChange={e => setBondTotal(Number(e.target.value))} required /></label>
              <label className="space-y-1"><span className="label">Caduca el</span><input className={field} type="date" min={date} value={bondExpiry} onChange={e => setBondExpiry(e.target.value)} required /></label>
            </div><button className="btn-ball min-h-11" type="submit">Guardar bono</button>
          </form>
        </details>
      </LabCard>}

      {show(29) && <LabCard number={29} title="Horas valle" subtitle="Detecta franjas con huecos y prepara una oferta manual." icon={<CalendarClock size={20} />}>
        <p className="text-sm text-mute">Ordenado por menor ocupación en {fmtDate(date)}. Los bloqueos no cuentan como pistas disponibles.</p>
        <label className="block max-w-[190px] space-y-1"><span className="label">Descuento del borrador</span>
          <select className={field} value={discount} onChange={e => setDiscount(Number(e.target.value))}>
            {[5, 10, 15, 20, 25, 30].map(x => <option value={x} key={x}>{x} %</option>)}</select></label>
        {!timeBands.length && <p className="text-sm">No hay franjas libres para este día.</p>}
        {timeBands.map(x => {
          const offer = extras.offers.find(o => o.clubId === club.id && o.date === date && o.start === x.start)
          return <div key={x.start} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
            <div><strong>{hhmm(x.start)}–{hhmm(x.close)}</strong><p className="text-xs text-mute">{x.rate} % ocupado · {x.offeredSlots - x.occupiedSlots} huecos de 30 min{offer ? ` · Borrador: ${offer.discount} %` : ''}</p></div>
            {offer ? <button className={action} onClick={() => { setExtras({ ...extras, offers: extras.offers.filter(o => o.id !== offer.id) }); notify('Borrador retirado.') }}>Retirar borrador</button> :
              <button className="btn-ball min-h-11" onClick={() => {
                setExtras({ ...extras, offers: [...extras.offers, { id: uid(), clubId: club.id, date, start: x.start, discount }] })
                notify('Oferta anotada como borrador; no cambia ninguna tarifa.')
              }}>Preparar oferta</button>}
          </div>
        })}
      </LabCard>}

      {show(30) && <LabCard number={30} title="Informe de ocupación" subtitle="Separa reservas, cancelaciones y ausencias, pista por pista." icon={<ChartNoAxesColumn size={20} />}>
        <div className="flex flex-wrap items-center gap-2"><button className={`chip ${!week ? 'chip-on' : ''}`} aria-pressed={!week} onClick={() => setWeek(false)}>Día</button>
          <button className={`chip ${week ? 'chip-on' : ''}`} aria-pressed={week} onClick={() => setWeek(true)}>7 días desde la fecha</button>
          <button className={action} onClick={() => downloadReport([
            ['Periodo inicio', 'Periodo fin', 'Pista', 'Medias horas ofrecidas', 'Ocupadas', 'Bloqueadas', 'En conflicto', 'Reservas', 'Cancelaciones', 'Ausencias', 'Ocupación %'],
            ...statistics.map(r => [dates[0], dates[dates.length - 1], r.court, r.offeredSlots, r.occupiedSlots, r.blockedSlots, r.maintenanceConflicts, r.confirmed, r.cancelled, r.absences, pct(r.occupiedSlots, r.offeredSlots)]),
          ], date)}><Download size={16} />Descargar CSV</button></div>
        <div className="rounded-xl bg-court-soft p-3">
          <p className="text-sm"><Clock size={15} className="mr-1 inline" />{fmtDate(dates[0])}{week ? ` – ${fmtDate(dates[dates.length - 1])}` : ''}</p>
          <p className="font-display text-2xl font-bold">{aggregate.offered ? `${pct(aggregate.occupied, aggregate.offered)} % ocupado` : 'Sin horas ofrecidas'}</p>
          <p className="text-sm">{aggregate.confirmed} reservas · {aggregate.cancelled} canceladas · {aggregate.absences} ausencias</p>
          <p className="mt-1 text-xs text-mute">{aggregate.occupied} de {aggregate.offered} tramos disponibles de media hora. Se excluyen {aggregate.blocked} bloqueados.
            {!!aggregate.conflicts && ` Hay ${aggregate.conflicts} tramos con reservas y bloqueo pendientes de recolocar.`}</p>
        </div>
        <div className="overflow-x-auto" tabIndex={0} aria-label="Informe de ocupación por pista">
          <table className="w-full text-left text-xs sm:text-sm"><caption className="sr-only">Ocupación por pista, reservas, cancelaciones y ausencias</caption>
            <thead className="border-b border-line"><tr>{['Pista', 'Ocupación', 'Reservas', 'Canceladas', 'Ausencias'].map(h => <th key={h} scope="col" className="px-2 py-2">{h}</th>)}</tr></thead>
            <tbody>{statistics.map(r => <tr key={r.court} className="border-b border-line"><th scope="row" className="whitespace-nowrap px-2 py-2">{r.court}</th><td className="px-2 py-2">{r.offeredSlots ? `${pct(r.occupiedSlots, r.offeredSlots)} %` : '—'}</td>
              <td className="px-2 py-2">{r.confirmed}</td><td className="px-2 py-2">{r.cancelled}</td><td className="px-2 py-2">{r.absences}</td></tr>)}</tbody>
          </table>
        </div>
      </LabCard>}
    </div>
  </div>
}
