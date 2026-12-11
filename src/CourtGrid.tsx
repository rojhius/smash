import { useEffect, useRef, useState } from 'react'
import { Lock, Sun, Warehouse } from 'lucide-react'
import { CLOSE_HOUR, ME, OPEN_HOUR, SLOT, hhmm, nowMinutes, today, type Booking, type Club, type Court } from './data'
import { courtName, useT } from './i18n'
import { isFree, useStore } from './store'
import { Avatar } from './ui'

const H = 30 // alto de cada media hora en px
const ROWS = ((CLOSE_HOUR - OPEN_HOUR) * 60) / SLOT

export function CourtGrid({ club, date, mode, sport, onSlot, onBooking }: {
  club: Club; date: string; mode: 'player' | 'admin'; sport?: 'padel' | 'tenis' | 'all'
  onSlot: (court: Court, start: number) => void; onBooking?: (b: Booking) => void
}) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const all = useStore((s) => s.bookings)
  const bookings = all.filter((b) => b.clubId === club.id && b.date === date)
  const courts = club.courts.filter((c) => !sport || sport === 'all' || c.sport === sport)
  const isToday = date === today()
  const [now, setNow] = useState(nowMinutes())
  useEffect(() => { const i = setInterval(() => setNow(nowMinutes()), 30000); return () => clearInterval(i) }, [])
  const scroller = useRef<HTMLDivElement>(null)

  // al abrir, desplaza hasta la hora actual o a media tarde
  useEffect(() => {
    const target = isToday ? Math.max(now - 60, OPEN_HOUR * 60) : 17 * 60
    scroller.current?.scrollTo({ top: ((target - OPEN_HOUR * 60) / SLOT) * H - 8 })
  }, [date, club.id]) // eslint-disable-line

  const minStart = isToday ? Math.ceil(now / SLOT) * SLOT : 0

  return (
    <div className="card overflow-hidden">
      <div ref={scroller} className="relative max-h-[62vh] overflow-auto">
        {/* cabecera */}
        <div className="sticky top-0 z-20 flex border-b border-line bg-white">
          <div className="sticky left-0 z-10 w-14 shrink-0 bg-white" />
          {courts.map((c) => (
            <div key={c.id} className="flex min-w-[96px] flex-1 flex-col items-center gap-0.5 border-l border-line px-1 py-2">
              <span className="text-sm font-semibold">{courtName(c.name, lang)}</span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${c.sport === 'tenis' ? 'text-clay' : 'text-court'}`}>
                {c.indoor ? <Warehouse size={11} /> : <Sun size={11} />}
                {c.sport === 'tenis' ? t.tenis : t.padel} · {c.indoor ? t.indoor : t.outdoor}
              </span>
            </div>
          ))}
        </div>

        <div className="relative flex" style={{ height: ROWS * H }}>
          {/* columna de horas */}
          <div className="sticky left-0 z-10 w-14 shrink-0 bg-white">
            {Array.from({ length: ROWS }, (_, i) => (
              <div key={i} style={{ height: H }} className="relative">
                {i % 2 === 0 && <span className="absolute -top-2 right-2 text-[11px] font-medium tabular-nums text-mute">{hhmm(OPEN_HOUR * 60 + i * SLOT)}</span>}
              </div>
            ))}
          </div>

          {courts.map((c) => {
            const own = bookings.filter((b) => b.courtId === c.id)
            return (
              <div key={c.id} className="relative min-w-[96px] flex-1 border-l border-line">
                {Array.from({ length: ROWS }, (_, i) => {
                  const start = OPEN_HOUR * 60 + i * SLOT
                  const past = start < minStart
                  const taken = !isFree(own, club.id, c.id, date, start, SLOT)
                  if (taken) return <div key={i} style={{ height: H }} className={i % 2 === 0 ? 'border-t border-line/70' : ''} />
                  const fits = mode === 'admin' ? !past : !past && start + 60 <= CLOSE_HOUR * 60 && isFree(own, club.id, c.id, date, start, 60)
                  return (
                    <button key={i} disabled={!fits} onClick={() => onSlot(c, start)} style={{ height: H }}
                      aria-label={`${courtName(c.name, lang)} ${hhmm(start)} ${t.free}`}
                      className={`group block w-full ${i % 2 === 0 ? 'border-t border-line/70' : ''} ${past ? 'bg-[repeating-linear-gradient(135deg,#F5F6F1_0_4px,#fff_4px_8px)]' : ''} ${fits ? 'hover:bg-ball-soft' : ''}`}>
                      {fits && <span className="text-[11px] font-medium tabular-nums text-mute/40 group-hover:font-semibold group-hover:text-ink">{hhmm(start)}</span>}
                    </button>
                  )
                })}

                {own.map((b) => <Block key={b.id} b={b} mode={mode} onClick={onBooking} />)}
              </div>
            )
          })}

          {isToday && now > OPEN_HOUR * 60 && now < CLOSE_HOUR * 60 && (
            <div className="pointer-events-none absolute left-14 right-0 z-[5] border-t-2 border-clay" style={{ top: ((now - OPEN_HOUR * 60) / SLOT) * H }}>
              <span className="absolute -left-1.5 -top-[5px] h-2 w-2 rounded-full bg-clay" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Block({ b, mode, onClick }: { b: Booking; mode: 'player' | 'admin'; onClick?: (b: Booking) => void }) {
  const t = useT()
  const top = ((b.start - OPEN_HOUR * 60) / SLOT) * H
  const height = (b.duration / SLOT) * H
  const mine = mode === 'player' && b.players.includes(ME)
  const fresh = Date.now() - b.createdAt < 4000
  const style = b.block
    ? 'bg-[repeating-linear-gradient(135deg,#2A3850_0_6px,#1B2638_6px_12px)] text-white'
    : mine ? 'bg-ball text-ink ring-2 ring-ink' : b.open ? 'bg-court text-white' : mode === 'admin' ? 'bg-ink text-white' : 'bg-paper text-mute'
  const clickable = mode === 'admin' || b.open || mine
  return (
    <button
      disabled={!clickable}
      onClick={() => onClick?.(b)}
      style={{ top: top + 2, height: height - 4 }}
      className={`absolute inset-x-1 z-[2] overflow-hidden rounded-lg px-2 py-1 text-left text-[11px] leading-tight transition ${style} ${clickable ? 'hover:brightness-110' : 'cursor-default'} ${fresh ? 'animate-[up_.4s_ease-out]' : ''}`}
    >
      {fresh && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-ball"><span className="absolute inset-0 animate-ring rounded-full bg-ball" /></span>}
      <div className="font-semibold tabular-nums">{hhmm(b.start)}–{hhmm(b.start + b.duration)}</div>
      {b.block ? (
        <div className="mt-0.5 flex items-center gap-1 font-medium"><Lock size={10} /> {t.blocked[b.block]}</div>
      ) : mine ? (
        <div className="mt-0.5 font-semibold">{t.yours}</div>
      ) : b.open ? (
        <div className="mt-0.5 font-medium">{t.openMatch} · {4 - b.players.length} {4 - b.players.length === 1 ? t.seatLeft : t.seatsLeft}</div>
      ) : mode === 'admin' && height > 50 ? (
        <div className="mt-1 flex -space-x-1.5">{b.players.slice(0, 4).map((p) => <Avatar key={p} id={p} size={18} ring />)}</div>
      ) : mode === 'player' ? <div className="mt-0.5">{t.taken}</div> : null}
    </button>
  )
}
