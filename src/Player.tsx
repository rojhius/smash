import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { ArrowLeft, CalendarCheck, Check, ChevronRight, Compass, Flame, MapPin, Minus, Plus, QrCode, Star, Trophy, User, Users, Warehouse } from 'lucide-react'
import { CLOSE_HOUR, CLUBS, FRIENDS, ME, OPEN_HOUR, PLAYERS, SLOT, club as getClub, hhmm, nowMinutes, player, qrValue, today, type Booking, type Club, type Court } from './data'
import { courtName, locale, useT } from './i18n'
import { clubPrice, isFree, useMe, useStore } from './store'
import { CourtGrid } from './CourtGrid'
import { Scoreboard } from './Scoreboard'
import { Tournaments } from './Tournaments'
import { CityMap } from './CityMap'
import { RoleTools, SectionTabs } from './estudio/RoleTools'
import type { Tab } from './estudio/model'
import { Avatar, DateStrip, FullscreenButton, EmptySeat, LangSwitch, LevelPill, Logo, QR, Sheet, euro, go, toast, useDateLabel } from './ui'

const useFilters = create<{ date: string; sport: 'all' | 'padel' | 'tenis'; covered: boolean; set: (p: Partial<{ date: string; sport: 'all' | 'padel' | 'tenis'; covered: boolean }>) => void }>((set) => ({
  date: today(), sport: 'all', covered: false, set: (p) => set(p),
}))

const capacity = (c: Court) => (c.sport === 'padel' ? 4 : 2)

function freeStarts(bookings: Booking[], c: Club, date: string, sport: string, covered: boolean) {
  const from = date === today() ? Math.ceil(nowMinutes() / SLOT) * SLOT : 0
  const courts = c.courts.filter((k) => (sport === 'all' || k.sport === sport) && (!covered || k.indoor))
  const out: { start: number; court: Court }[] = []
  for (let s = Math.max(OPEN_HOUR * 60, from); s + 60 <= CLOSE_HOUR * 60; s += SLOT) {
    const court = courts.find((k) => isFree(bookings, c.id, k.id, date, s, 60))
    if (court) out.push({ start: s, court })
  }
  return out
}

// ================== estructura ==================
export function PlayerApp({ route,onLogout }: { route: string;onLogout:()=>void }) {
  const t = useT()
  const parts = route.split('/').filter(Boolean) // ['jugador', ...]
  const sec = parts[1] ?? 'explorar'
  const tabs = [
    { id: 'explorar', label: t.explore, icon: Compass },
    { id: 'partidos', label: t.matches, icon: Users },
    { id: 'torneos', label: t.tournaments, icon: Trophy },
    { id: 'reservas', label: t.bookings, icon: CalendarCheck },
    { id: 'perfil', label: t.profile, icon: User },
  ]
  const active = sec === 'club' ? 'explorar' : sec
  const lang = useStore(s => s.lang)
  const copy = lang === 'ca' ? {search:'Cerca',plan:'Planifica pista',list:'Partits',group:'Organitza el partit',mine:'Les meves reserves',day:'Dia de partit',profile:'El meu perfil',scores:'Resultats i lligues'} : lang === 'en' ? {search:'Search',plan:'Plan a booking',list:'Matches',group:'Organise a match',mine:'My bookings',day:'Match day',profile:'My profile',scores:'Results and leagues'} : {search:'Buscar pista',plan:'Planificar pista',list:'Partidos',group:'Organizar partido',mine:'Mis reservas',day:'Día de partido',profile:'Mi perfil',scores:'Resultados y ligas'}
  const sections = {
    explorar: {base:copy.search,name:copy.plan,path:'planificar',tab:'reservas'},
    partidos: {base:copy.list,name:copy.group,path:'organizar',tab:'partidos'},
    reservas: {base:copy.mine,name:copy.day,path:'hoy',tab:'hoy'},
    perfil: {base:copy.profile,name:copy.scores,path:'resultados',tab:'resultados'},
  } satisfies Record<string,{base:string;name:string;path:string;tab:Tab}>
  const sub = sections[sec as keyof typeof sections]
  const toolsActive = !!sub && parts[2]===sub.path
  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <button onClick={() => go('/')} aria-label="Smash"><Logo /></button>
          <nav className="ml-6 hidden gap-1 md:flex">
            {tabs.map((tb) => (
              <button key={tb.id} onClick={() => go(`/jugador/${tb.id}`)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${active === tb.id ? 'bg-ink text-white' : 'text-mute hover:text-ink'}`}>{tb.label}</button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LangSwitch />
            <FullscreenButton />
            <button className="btn-ghost !px-2 !text-xs" onClick={onLogout}>{lang==='en'?'Sign out':lang==='ca'?'Tancar sessió':'Cerrar sesión'}</button>
            <button onClick={() => go('/club')} className="btn-ghost hidden !py-1.5 sm:inline-flex">{t.asClub}</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5">
        {sub && <SectionTabs label={sub.base} basePath={'/jugador/'+sec} baseLabel={sub.base} extraPath={'/jugador/'+sec+'/'+sub.path} extraLabel={sub.name} active={toolsActive} />}
        {sub && toolsActive && <><h1 className="mb-5 text-3xl font-extrabold sm:text-4xl">{sub.name}</h1><RoleTools tab={sub.tab} feature={parts[3]} /></>}
        {sec === 'explorar' && !toolsActive && <Explore />}
        {sec === 'club' && parts[2] && <ClubPage id={parts[2]} />}
        {sec === 'partidos' && !toolsActive && <Matches />}
        {sec === 'reservas' && !toolsActive && <MyBookings />}
        {sec === 'perfil' && !toolsActive && <Profile />}
        {sec === 'torneos' && <Tournaments />}
        {sec === 'marcador' && <Scoreboard id={parts[2] ?? 'rapido'} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {tabs.map(({ id, label, icon: I }) => (
            <button key={id} onClick={() => go(`/jugador/${id}`)} className={`flex min-w-0 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${active === id ? 'text-ink' : 'text-mute'}`}>
              <span className={`rounded-full px-3.5 py-1 transition ${active === id ? 'bg-ball' : ''}`}><I size={20} /></span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

// ================== explorar ==================
function Explore() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const bookings = useStore((s) => s.bookings)
  const { date, sport, covered, set } = useFilters()
  const [active, setActive] = useState<string>()
  const [sheet, setSheet] = useState<{ club: Club; court: Court; start: number } | null>(null)
  const me = useMe()

  const rows = useMemo(() => CLUBS
    .filter((c) => c.courts.some((k) => (sport === 'all' || k.sport === sport) && (!covered || k.indoor)))
    .map((c) => ({ c, free: freeStarts(bookings, c, date, sport, covered) }))
    .sort((a, b) => a.c.distance - b.c.distance), [bookings, date, sport, covered])
  const freeMap = Object.fromEntries(rows.map((r) => [r.c.id, r.free.length]))

  return (
    <div>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-mute">{t.hello}, {me.name.split(' ')[0]} 👋</p>
          <h1 className="mt-0.5 text-3xl font-extrabold sm:text-4xl">{t.findCourt}</h1>
        </div>
        <span className="hidden shrink-0 rounded-full bg-ink px-3 py-1.5 text-sm font-bold text-ball sm:inline">{t.level} {me.level.toFixed(1)}</span>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {(['all', 'padel', 'tenis'] as const).map((s) => (
          <button key={s} onClick={() => set({ sport: s })} className={`chip ${sport === s ? 'chip-on' : ''}`} aria-pressed={sport === s}>{s === 'all' ? t.all : t[s]}</button>
        ))}
        <button onClick={() => set({ covered: !covered })} className={`chip ${covered ? 'chip-on' : ''}`} aria-pressed={covered}><Warehouse size={14} />{t.covered}</button>
      </div>
      <div className="mb-5"><DateStrip value={date} onChange={(d) => set({ date: d })} /></div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="order-2 min-w-0 space-y-4 lg:order-1">
          <h2 className="label">{t.clubsNear}</h2>
          {rows.map(({ c, free }) => (
            <article key={c.id} onMouseEnter={() => setActive(c.id)}
              className={`card overflow-hidden transition ${active === c.id ? 'border-ink/40' : ''}`}>
              <button onClick={() => go(`/jugador/club/${c.id}`)} className="flex w-full items-stretch text-left">
                <div className="relative w-28 shrink-0 sm:w-36" style={{ background: `linear-gradient(140deg, ${c.hue[0]}, ${c.hue[1]})` }}>
                  <CourtLines />
                </div>
                <div className="min-w-0 flex-1 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-bold">{c.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-mute"><MapPin size={13} />{c.area} · {c.distance.toLocaleString(locale(lang))} {t.km}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-sm font-semibold"><Star size={14} className="fill-[#F5B301] text-[#F5B301]" />{c.rating}</span>
                  </div>
                  <p className="mt-2 text-sm"><span className="font-semibold">{free.length} {t.freeSlots}</span> <span className="text-mute">· {t.from} {euro(c.priceOff, lang)}{t.perHour}</span></p>
                </div>
              </button>
              {free.length > 0 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-line px-4 py-3">
                  {free.slice(0, 8).map((f) => (
                    <button key={f.start} onClick={() => setSheet({ club: c, court: f.court, start: f.start })}
                      className="shrink-0 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm font-semibold tabular-nums transition hover:border-ink hover:bg-ball-soft">{hhmm(f.start)}</button>
                  ))}
                  {free.length > 8 && <button onClick={() => go(`/jugador/club/${c.id}`)} className="flex shrink-0 items-center px-2 text-sm font-semibold text-court">+{free.length - 8}<ChevronRight size={14} /></button>}
                </div>
              )}
            </article>
          ))}
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <div className="h-56 lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]">
            <CityMap clubs={rows.map((r) => r.c)} active={active} free={freeMap} onPick={(id) => go(`/jugador/club/${id}`)} />
          </div>
        </div>
      </div>
      {sheet && <BookingSheet {...sheet} date={date} onClose={() => setSheet(null)} />}
    </div>
  )
}

function CourtLines() {
  return (
    <svg viewBox="0 0 100 160" className="absolute inset-0 h-full w-full opacity-40" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g stroke="#fff" strokeWidth="1.6" fill="none">
        <rect x="18" y="14" width="64" height="132" /><path d="M18 80 H82" strokeWidth="2.6" /><path d="M18 46 H82 M18 114 H82 M50 46 V114" />
      </g>
    </svg>
  )
}

// ================== club ==================
function ClubPage({ id }: { id: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const prices = useStore((s) => s.prices[id])
  const join = useStore((s) => s.join)
  const c = getClub(id)
  const { date, set } = useFilters()
  const sports = [...new Set(c.courts.map((k) => k.sport))]
  const [sport, setSport] = useState<'all' | 'padel' | 'tenis'>('all')
  const [sheet, setSheet] = useState<{ court: Court; start: number } | null>(null)
  const [joinB, setJoinB] = useState<Booking | null>(null)
  if (!c) return null
  return (
    <div className="animate-fade">
      <button onClick={() => history.length > 1 ? history.back() : go('/jugador')} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-mute hover:text-ink"><ArrowLeft size={16} />{t.back}</button>
      <section className="relative mb-5 overflow-hidden rounded-3xl p-6 text-white sm:p-8" style={{ background: `linear-gradient(120deg, ${c.hue[0]}, ${c.hue[1]})` }}>
        <svg viewBox="0 0 300 120" className="pointer-events-none absolute -right-10 top-0 h-full opacity-20" aria-hidden>
          <g stroke="#fff" strokeWidth="2" fill="none"><rect x="20" y="10" width="260" height="100" /><path d="M150 10 V110" strokeWidth="4" /><path d="M75 10 V110 M225 10 V110 M75 60 H225" /></g>
        </svg>
        <div className="relative">
          <p className="flex items-center gap-1 text-sm text-white/80"><MapPin size={14} />{c.area} · {c.distance.toLocaleString(locale(lang))} {t.km}</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{c.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="flex items-center gap-1 font-semibold"><Star size={14} className="fill-[#F5B301] text-[#F5B301]" />{c.rating} <span className="font-normal text-white/70">({c.reviews} {t.reviews})</span></span>
            <span className="text-white/70">{c.courts.length} {t.courts}</span>
            <span className="font-semibold">{euro(prices.off, lang)}–{euro(prices.peak, lang)}{t.perHour}</span>
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {c.services.map((s) => <span key={s} className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium backdrop-blur">{t.services[s]}</span>)}
          </div>
        </div>
      </section>

      <div className="mb-3"><DateStrip value={date} onChange={(d) => set({ date: d })} /></div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {sports.length > 1 ? (
          <div className="flex gap-2">
            {(['all', ...sports] as const).map((s) => <button key={s} onClick={() => setSport(s)} className={`chip ${sport === s ? 'chip-on' : ''}`}>{s === 'all' ? t.all : t[s]}</button>)}
          </div>
        ) : <p className="text-sm text-mute">{t.pickSlot}</p>}
        <div className="flex flex-wrap gap-3 text-xs font-medium text-mute">
          <Legend cls="bg-white border border-line" label={t.free} />
          <Legend cls="bg-paper border border-line" label={t.taken} />
          <Legend cls="bg-court" label={t.openMatch} />
          <Legend cls="bg-ball ring-1 ring-ink" label={t.yours} />
        </div>
      </div>
      <CourtGrid club={c} date={date} mode="player" sport={sport}
        onSlot={(court, start) => setSheet({ court, start })}
        onBooking={(b) => (b.players.includes(ME) ? go('/jugador/reservas') : setJoinB(b))} />
      {sheet && <BookingSheet club={c} court={sheet.court} start={sheet.start} date={date} onClose={() => setSheet(null)} />}
      {joinB && <JoinSheet b={joinB} onClose={() => setJoinB(null)} onJoin={() => { join(joinB.id); setJoinB(null); toast(t.joined) }} />}
    </div>
  )
}
const Legend = ({ cls, label }: { cls: string; label: string }) => <span className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${cls}`} />{label}</span>

// ================== reserva ==================
function BookingSheet({ club: c, court, start, date, onClose }: { club: Club; court: Court; start: number; date: string; onClose: () => void }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const store = useStore()
  const label = useDateLabel()
  const me = useMe()
  const durations = [60, 90, 120].filter((d) => start + d <= CLOSE_HOUR * 60 && isFree(store.bookings, c.id, court.id, date, start, d))
  const [duration, setDuration] = useState(durations.includes(90) ? 90 : durations[0])
  const cap = capacity(court)
  const [mates, setMates] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [lvl, setLvl] = useState(Math.round(me.level * 2) / 2)
  const [step, setStep] = useState<'form' | 'paying' | 'done'>('form')
  const [result, setResult] = useState<Booking | null>(null)
  const total = clubPrice(store, c.id, date, start, duration)
  const each = Math.round((total / cap) * 100) / 100

  const toggle = (id: string) => setMates((m) => (m.includes(id) ? m.filter((x) => x !== id) : m.length < cap - 1 ? [...m, id] : m))
  const pay = () => {
    setStep('paying')
    setTimeout(() => {
      const b = store.book({ clubId: c.id, courtId: court.id, date, start, duration, players: [ME, ...mates], open: open ? { min: lvl - 0.5, max: lvl + 0.5 } : undefined, mine: true })
      if (!b) { toast(t.slotTaken, 'info'); onClose(); return }
      setResult(b); setStep('done')
    }, 1300)
  }

  if (step === 'done' && result) return (
    <Sheet open onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-ball"><Check size={28} strokeWidth={3} /></span>
        <h2 className="text-2xl font-extrabold">{t.done}</h2>
        <p className="mt-1 text-sm text-mute">{t.doneSub}</p>
        <div className="my-5 rounded-2xl border border-line p-3"><QR value={qrValue(result)} /></div>
        <p className="font-semibold">{c.name} · {courtName(court.name, lang)}</p>
        <p className="text-sm text-mute">{label(date, true)} · {hhmm(start)}–{hhmm(start + duration)}</p>
        <div className="mt-6 grid w-full grid-cols-2 gap-2">
          <button className="btn-ghost" onClick={onClose}>{t.close}</button>
          <button className="btn-primary" onClick={() => { onClose(); go('/jugador/reservas') }}>{t.viewBookings}</button>
        </div>
      </div>
    </Sheet>
  )

  return (
    <Sheet open onClose={onClose} title={t.booking}>
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-paper p-3">
        <span className="h-12 w-12 shrink-0 rounded-xl" style={{ background: `linear-gradient(140deg, ${c.hue[0]}, ${c.hue[1]})` }} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{c.name}</p>
          <p className="text-sm text-mute">{courtName(court.name, lang)} · {label(date, true)} · {hhmm(start)}</p>
        </div>
      </div>

      <p className="label mb-2">{t.duration}</p>
      <div className="mb-5 grid grid-cols-3 gap-2">
        {[60, 90, 120].map((d) => (
          <button key={d} disabled={!durations.includes(d)} onClick={() => setDuration(d)}
            className={`rounded-xl border py-2.5 text-sm font-semibold transition ${duration === d ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink/40'} disabled:opacity-30`}>
            {d} {t.min}<span className={`block text-xs font-medium ${duration === d ? 'text-ball' : 'text-mute'}`}>{hhmm(start)}–{hhmm(start + d)}</span>
          </button>
        ))}
      </div>

      <p className="label">{t.invite}</p>
      <p className="mb-2 text-xs text-mute">{t.inviteSub}</p>
      <div className="no-scrollbar -mx-5 mb-4 flex gap-3 overflow-x-auto px-5 pb-1">
        {FRIENDS.map((f) => {
          const on = mates.includes(f)
          return (
            <button key={f} onClick={() => toggle(f)} aria-pressed={on} className="flex w-14 shrink-0 flex-col items-center gap-1">
              <span className={`relative rounded-full p-0.5 transition ${on ? 'bg-ball' : ''}`}>
                <Avatar id={f} size={44} />
                {on && <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-ball ring-2 ring-white"><Check size={12} strokeWidth={3} /></span>}
              </span>
              <span className="w-full truncate text-center text-[11px] font-medium">{player(f).name.split(' ')[0]}</span>
            </button>
          )
        })}
      </div>

      {court.sport === 'padel' && mates.length < cap - 1 && (
        <div className="mb-5 rounded-2xl border border-line p-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="mt-1 h-4 w-4 accent-[#1F4FD1]" />
            <span><span className="block text-sm font-semibold">{t.makeOpen}</span><span className="text-xs text-mute">{t.makeOpenSub}</span></span>
          </label>
          {open && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-court-soft px-3 py-2">
              <span className="text-sm font-semibold">{t.levelRange} {(lvl - 0.5).toFixed(1)}–{(lvl + 0.5).toFixed(1)}</span>
              <span className="flex gap-1">
                <button aria-label="-" onClick={() => setLvl((l) => Math.max(1.5, l - 0.5))} className="rounded-lg bg-white p-1.5"><Minus size={14} /></button>
                <button aria-label="+" onClick={() => setLvl((l) => Math.min(6.5, l + 0.5))} className="rounded-lg bg-white p-1.5"><Plus size={14} /></button>
              </span>
            </div>
          )}
        </div>
      )}

      <div className="mb-4 flex items-end justify-between border-t border-line pt-4">
        <div>
          <p className="text-sm text-mute">{t.total}</p>
          <p className="font-display text-3xl font-extrabold">{euro(total, lang)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold">{euro(each, lang)} {t.perPlayer}</p>
          <p className="text-xs text-mute">{t.splitNote} {cap} {t.players}</p>
        </div>
      </div>
      <button className="btn-ball w-full !py-3.5 text-base" onClick={pay} disabled={step === 'paying'}>
        {step === 'paying' ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />{t.processing}</> : <>{t.confirmPay} {euro(each, lang)}</>}
      </button>
      <p className="mt-2 text-center text-xs text-mute">{t.demoPay}</p>
    </Sheet>
  )
}

// ================== partidos abiertos ==================
function MatchCard({ b, onJoin }: { b: Booking; onJoin?: () => void }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const label = useDateLabel()
  const c = getClub(b.clubId)
  const court = c.courts.find((k) => k.id === b.courtId)!
  const left = capacity(court) - b.players.length
  const inIt = b.players.includes(ME)
  return (
    <article className="card flex flex-col p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-lg font-bold">{label(b.date, true)} · {hhmm(b.start)}</p>
          <p className="text-sm text-mute">{c.name} · {courtName(court.name, lang)}</p>
        </div>
        {b.open && <LevelPill min={b.open.min} max={b.open.max} />}
      </div>
      <div className="mb-4 flex items-center gap-3">
        <div className="flex -space-x-2">
          {b.players.map((p) => <Avatar key={p} id={p} size={36} ring />)}
          {Array.from({ length: left }, (_, i) => <EmptySeat key={i} size={36} />)}
        </div>
        <span className="text-sm font-semibold text-court">{left} {left === 1 ? t.seatLeft : t.seatsLeft}</span>
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
        <span className="text-sm"><span className="font-semibold">{euro(Math.round((b.price / capacity(court)) * 100) / 100, lang)}</span> <span className="text-mute">{t.perPlayer}</span></span>
        {inIt ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#16A34A]"><Check size={16} />{t.joined}</span>
          : <button className="btn-primary !py-2" onClick={onJoin}>{t.join}</button>}
      </div>
    </article>
  )
}

function JoinSheet({ b, onClose, onJoin }: { b: Booking; onClose: () => void; onJoin: () => void }) {
  const t = useT()
  return (
    <Sheet open onClose={onClose} title={t.openMatch}>
      <MatchCard b={b} onJoin={onJoin} />
    </Sheet>
  )
}

function Matches() {
  const t = useT()
  const bookings = useStore((s) => s.bookings)
  const join = useStore((s) => s.join)
  const me = useMe()
  const [mine, setMine] = useState(true)
  const [done, setDone] = useState<string | null>(null)
  const now = nowMinutes()
  const list = bookings
    .filter((b) => b.open && (b.date > today() || (b.date === today() && b.start > now)))
    .filter((b) => { const k = getClub(b.clubId).courts.find((x) => x.id === b.courtId)!; return b.players.length < capacity(k) || b.players.includes(ME) })
    .filter((b) => !mine || (me.level >= b.open!.min - 0.01 && me.level <= b.open!.max + 0.01))
    .sort((a, b) => (a.date + hhmm(a.start)).localeCompare(b.date + hhmm(b.start)))
  return (
    <div className="animate-fade">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t.openMatches}</h1>
      <p className="mt-1 text-mute">{t.openSub}</p>
      <div className="my-5 flex gap-2">
        <button onClick={() => setMine(true)} className={`chip ${mine ? 'chip-on' : ''}`}>{t.myLevel} ({me.level.toFixed(1)})</button>
        <button onClick={() => setMine(false)} className={`chip ${!mine ? 'chip-on' : ''}`}>{t.anyLevel}</button>
      </div>
      {list.length === 0 ? (
        <div className="card flex flex-col items-center p-10 text-center">
          <Users className="mb-3 text-mute" size={32} />
          <p className="font-semibold">{t.noMatches}</p>
          <p className="mt-1 text-sm text-mute">{t.noMatchesSub}</p>
          <button className="btn-primary mt-4" onClick={() => go('/jugador/explorar')}>{t.exploreCourts}</button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((b) => <MatchCard key={b.id} b={b} onJoin={() => { join(b.id); setDone(b.id) }} />)}
        </div>
      )}
      <Sheet open={!!done} onClose={() => setDone(null)}>
        <div className="flex flex-col items-center text-center">
          <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-ball"><Check size={28} strokeWidth={3} /></span>
          <h2 className="text-2xl font-extrabold">{t.joined}</h2>
          <p className="mt-1 text-sm text-mute">{t.joinedSub}</p>
          <div className="mt-6 grid w-full grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setDone(null)}>{t.close}</button>
            <button className="btn-primary" onClick={() => { setDone(null); go('/jugador/reservas') }}>{t.viewBookings}</button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

// ================== mis reservas ==================
function MyBookings() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const bookings = useStore((s) => s.bookings)
  const cancel = useStore((s) => s.cancel)
  const label = useDateLabel()
  const [qr, setQr] = useState<Booking | null>(null)
  const [del, setDel] = useState<Booking | null>(null)
  const now = nowMinutes()
  const list = bookings.filter((b) => b.players.includes(ME) && (b.date > today() || (b.date === today() && b.start + b.duration > now)))
    .sort((a, b) => (a.date + hhmm(a.start)).localeCompare(b.date + hhmm(b.start)))
  return (
    <div className="animate-fade">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t.bookings}</h1>
      <p className="label mb-3 mt-5">{t.upcoming}</p>
      {list.length === 0 ? (
        <div className="card flex flex-col items-center p-10 text-center">
          <CalendarCheck className="mb-3 text-mute" size={32} />
          <p className="font-semibold">{t.noBookings}</p>
          <p className="mt-1 text-sm text-mute">{t.noBookingsSub}</p>
          <button className="btn-primary mt-4" onClick={() => go('/jugador/explorar')}>{t.exploreCourts}</button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((b) => {
            const c = getClub(b.clubId)
            const court = c.courts.find((k) => k.id === b.courtId)!
            const cap = capacity(court)
            return (
              <article key={b.id} className="card overflow-hidden">
                <div className="flex items-center justify-between gap-3 p-4 text-white" style={{ background: `linear-gradient(120deg, ${c.hue[0]}, ${c.hue[1]})` }}>
                  <div>
                    <p className="font-display text-xl font-bold">{label(b.date, true)} · {hhmm(b.start)}</p>
                    <p className="text-sm text-white/80">{c.name} · {courtName(court.name, lang)} · {b.duration} {t.min}</p>
                  </div>
                  <button onClick={() => setQr(b)} aria-label={t.showQr} className="rounded-xl bg-white/15 p-2.5 backdrop-blur hover:bg-white/25"><QrCode size={22} /></button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-2">
                      {b.players.map((p) => <Avatar key={p} id={p} size={32} ring />)}
                      {Array.from({ length: Math.max(0, cap - b.players.length) }, (_, i) => <EmptySeat key={i} />)}
                    </div>
                    {b.players.length < cap && <span className="text-xs font-semibold text-court">{t.waitingPlayers}</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button onClick={() => setDel(b)} className="text-sm font-semibold text-mute hover:text-clay">{t.cancel}</button>
                    <button onClick={() => go(`/jugador/marcador/${b.id}`)} className="btn-primary !px-3 !py-2"><Trophy size={15} />{t.scoreboard}</button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <Sheet open={!!qr} onClose={() => setQr(null)}>
        {qr && <div className="flex flex-col items-center text-center">
          <p className="font-display text-xl font-bold">{getClub(qr.clubId).name}</p>
          <p className="text-sm text-mute">{label(qr.date, true)} · {hhmm(qr.start)}–{hhmm(qr.start + qr.duration)}</p>
          <div className="my-5 rounded-2xl border border-line p-3"><QR value={qrValue(qr)} size={220} /></div>
          <p className="text-sm text-mute">{t.doneSub}</p>
        </div>}
      </Sheet>
      <Sheet open={!!del} onClose={() => setDel(null)} title={t.cancelSure}>
        {del && <>
          <p className="mb-5 text-sm text-mute">{getClub(del.clubId).name} · {label(del.date, true)} · {hhmm(del.start)}</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setDel(null)}>{t.cancelKeep}</button>
            <button className="btn bg-clay text-white hover:brightness-110" onClick={() => { cancel(del.id); setDel(null); toast(t.cancelled, 'info') }}>{t.cancel}</button>
          </div>
        </>}
      </Sheet>
    </div>
  )
}

// ================== perfil ==================
function Profile() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const allResults = useStore((s) => s.results)
  const results=allResults.filter(r=>(r.owner||'me')===ME)
  const label = useDateLabel()
  const me = useMe()
  const played = me.wins + me.losses
  const [shown, setShown] = useState(0)
  useEffect(() => { const id = requestAnimationFrame(() => setShown(me.level)); return () => cancelAnimationFrame(id) }, [me.level])
  const everyone = (PLAYERS.some(p=>p.id===ME)?PLAYERS.map(p=>p.id===ME?me:p):[...PLAYERS,me]).sort((a, b) => b.level - a.level || b.wins - a.wins)
  const ranking = everyone.slice(0, 10)
  const myRank = everyone.findIndex((p) => p.id === ME) + 1
  const streak = (() => { let n = 0; for (const r of results) { if (r.won) n++; else break } return n })()
  return (
    <div className="animate-fade grid gap-5 lg:grid-cols-[380px_1fr]">
      <div className="space-y-5">
        <section className="card overflow-hidden">
          <div className="bg-ink p-6 text-white">
            <div className="flex items-center gap-4">
              <span className="rounded-full bg-ball p-1"><Avatar id={ME} size={64} /></span>
              <div>
                <h1 className="text-2xl font-extrabold">{me.name}</h1>
                <p className="text-sm text-white/70">{getClub('bandeja').name}</p>
              </div>
            </div>
            <div className="mt-6">
              <div className="flex items-end justify-between">
                <span className="label !text-white/60">{t.level}</span>
                <span className="font-display text-4xl font-extrabold tabular-nums text-ball">{me.level.toFixed(2)}</span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-ball transition-[width] duration-1000 ease-out" style={{ width: `${((shown - 1) / 6) * 100}%` }} />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-white/50">{[1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n}>{n}</span>)}</div>
              <p className="mt-2 text-xs text-white/60">{t.levelScale}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 divide-x divide-line">
            <Stat icon={<Trophy size={16} />} value={String(played)} label={t.played} />
            <Stat icon={<Star size={16} />} value={`${played?Math.round((me.wins / played) * 100):0}%`} label={t.winRate} />
            <Stat icon={<Flame size={16} />} value={String(streak)} label={t.streak} />
          </div>
        </section>
      </div>
      <div className="space-y-5">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{t.recent}</h2>
            <button onClick={() => go('/jugador/marcador/rapido')} className="btn-ball !py-2"><Trophy size={15} />{t.quickMatch}</button>
          </div>
          <ul className="divide-y divide-line">
            {results.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${r.won ? 'bg-ball text-ink' : 'bg-paper text-mute'}`}>{(r.won ? t.won : t.lost)[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.with} {player(r.partner).name.split(' ')[0]} {t.vs} {r.rivals.map((x) => player(x).name.split(' ')[0]).join(' / ')}</p>
                  <p className="text-xs text-mute">{label(r.date, true)} · {getClub(r.clubId).name}</p>
                </div>
                <span className="font-display font-bold tabular-nums">{r.score}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-bold">{t.ranking}</h2>
          <ol className="space-y-1">
            {ranking.map((p, i) => (
              <li key={p.id} className={`flex items-center gap-3 rounded-xl px-2 py-2 ${p.id === ME ? 'bg-ball-soft' : ''}`}>
                <span className="w-6 text-center font-display font-bold text-mute">{i + 1}</span>
                <Avatar id={p.id} size={30} />
                <span className="flex-1 truncate text-sm font-semibold">{p.id === ME ? `${p.name} (${t.you})` : p.name}</span>
                <span className="text-xs text-mute">{p.wins}–{p.losses}</span>
                <span className="w-10 text-right font-display font-bold">{p.level.toFixed(1)}</span>
              </li>
            ))}
            {myRank > 10 && (
              <li className="flex items-center gap-3 rounded-xl bg-ball-soft px-2 py-2">
                <span className="w-6 text-center font-display font-bold text-mute">{myRank}</span>
                <Avatar id={ME} size={30} />
                <span className="flex-1 truncate text-sm font-semibold">{me.name} ({t.you})</span>
                <span className="text-xs text-mute">{me.wins}–{me.losses}</span>
                <span className="w-10 text-right font-display font-bold">{me.level.toFixed(1)}</span>
              </li>
            )}
          </ol>
        </section>
      </div>
      <span className="hidden">{lang}</span>
    </div>
  )
}
const Stat = ({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) => (
  <div className="flex flex-col items-center gap-0.5 py-4">
    <span className="text-mute">{icon}</span>
    <span className="font-display text-xl font-bold">{value}</span>
    <span className="text-xs text-mute">{label}</span>
  </div>
)
