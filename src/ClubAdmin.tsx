import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, CalendarDays, Euro, LayoutDashboard, Lock, Pause, RotateCcw, ScanLine, Tag, TrendingUp, Users, Zap } from 'lucide-react'
import { CLOSE_HOUR, CLUBS, OPEN_HOUR, addDays, club as getClub, fromIso, hhmm, nowMinutes, player, today, type BlockKind, type Booking, type Court } from './data'
import { courtName, useT } from './i18n'
import { isFree, useStore } from './store'
import { CourtGrid } from './CourtGrid'
import { Reception } from './Reception'
import type { ClubRole } from './ClubAccess'
import { RoleTools, SectionTabs } from './estudio/RoleTools'
import { Avatar, DateStrip, FullscreenButton, LangSwitch, Logo, Sheet, euro, go, toast, useDateLabel } from './ui'

const busy = (bookings: Booking[], clubId: string, date: string) => bookings.filter((b) => b.clubId === clubId && b.date === date)
const occupancy = (bookings: Booking[], courts: number, clubId: string, date: string) =>
  busy(bookings, clubId, date).reduce((a, b) => a + b.duration, 0) / (courts * (CLOSE_HOUR - OPEN_HOUR) * 60)

export function ClubApp({ route, role, onLogout }: { route: string; role:ClubRole; onLogout:()=>void }) {
  const t = useT()
  const parts = route.split('/').filter(Boolean)
  const sec = parts[1] ?? 'resumen'
  const admin=role==='admin'
  const [clubId, setClubId] = useState('bandeja')
  const [sim, setSim] = useState(false)
  const simulateOne = useStore((s) => s.simulateOne)
  const reset = useStore((s) => s.reset)
  const lang = useStore((s) => s.lang)

  useEffect(() => {
    if (!sim) return
    const tick = () => {
      const b = simulateOne(clubId)
      if (b) toast(`${t.newBooking} · ${courtName(getClub(clubId).courts.find((c) => c.id === b.courtId)!.name, lang)} · ${hhmm(b.start)}`)
    }
    tick()
    const i = setInterval(tick, 1900)
    return () => clearInterval(i)
  }, [sim, clubId, lang]) // eslint-disable-line

  const nav = [
    { id: 'resumen', label: t.dashboard, icon: LayoutDashboard },
    { id: 'agenda', label: t.schedule, icon: CalendarDays },
    { id: 'recepcion', label: t.reception, icon: ScanLine },
    { id: 'precios', label: t.prices, icon: Tag },
    ...(admin ? [{id:'automatizaciones',label:lang==='en'?'Automations':lang==='ca'?'Automatitzacions':'Automatizaciones',icon:Zap}] : [{id:'bonos',label:lang==='en'?'Passes':lang==='ca'?'Abonaments':'Bonos',icon:Tag}]),
  ].filter(x=>admin||['agenda','recepcion','bonos'].includes(x.id))
  const c = getClub(clubId)

  const labels = lang==='ca' ? ['Informe d’ocupació','Manteniment','Arribades i passis QR','Abonaments i hores vall'] : lang==='en' ? ['Occupancy report','Maintenance','Arrivals and QR passes','Bundles and off-peak hours'] : ['Informe de ocupación','Mantenimiento','Llegadas y pases QR','Bonos y horas valle']
  const sections = {
    resumen: {base:t.dashboard,name:labels[0],path:'ocupacion'},
    agenda: {base:t.schedule,name:labels[1],path:'mantenimiento'},
    recepcion: {base:t.reception,name:labels[2],path:'llegadas'},
    precios: {base:t.prices,name:labels[3],path:'bonos'},
  }
  const key = sec as keyof typeof sections
  const sub = sections[key]
  const toolsActive = !!sub && parts[2]===sub.path
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-30 bg-ink pt-[env(safe-area-inset-top)] text-white md:h-screen md:w-64 md:shrink-0">
        <div className="flex items-center gap-3 px-4 py-3 md:flex-col md:items-stretch md:gap-6 md:p-5">
          <button onClick={() => go('/')} className="text-left"><Logo dark /></button>
          <div className="ml-auto md:ml-0">
            <label className="label mb-1 hidden !text-white/50 md:block" htmlFor="club">{t.yourClub}</label>
            <select id="club" value={clubId} onChange={(e) => setClubId(e.target.value)}
              className="max-w-[170px] rounded-xl border border-white/15 bg-ink-2 px-3 py-2 text-sm font-semibold text-white md:w-full md:max-w-none">
              {CLUBS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </div>
          <nav className="hidden flex-col gap-1 md:flex">
            {nav.map(({ id, label, icon: I }) => (
              <button key={id} onClick={() => go(`/club/${id}`)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${sec === id ? 'bg-ball text-ink' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}>
                <I size={18} />{label}
              </button>
            ))}
          </nav>
          <div className="mt-auto hidden flex-col gap-3 md:flex">
            <div className="flex items-center gap-2"><LangSwitch dark /><FullscreenButton dark /></div>
            <button onClick={() => go('/jugador')} className="rounded-xl border border-white/15 px-3 py-2 text-left text-sm font-semibold text-white/80 hover:text-white">{t.asPlayer} →</button>
            {admin&&<button onClick={() => { reset(); toast(t.resetDemo, 'info') }} className="flex items-center gap-2 px-1 text-xs font-medium text-white/50 hover:text-white"><RotateCcw size={13} />{t.resetDemo}</button>}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:hidden">
          {nav.map(({ id, label, icon: I }) => (
            <button key={id} onClick={() => go(`/club/${id}`)}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${sec === id ? 'bg-ball text-ink' : 'text-white/70'}`}><I size={15} />{label}</button>
          ))}
          <div className="ml-auto flex shrink-0 items-center"><LangSwitch dark /></div>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-mute">
              <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ring rounded-full bg-[#16A34A]" /><span className="h-2 w-2 rounded-full bg-[#16A34A]" /></span>
              {t.live}
            </p>
            <h1 className="text-3xl font-extrabold">{c.name}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-mute">{admin?(lang==='en'?'Administration':lang==='ca'?'Administració':'Administración'):(lang==='en'?'Reception':lang==='ca'?'Recepció':'Recepción')}</span><button className="btn-ghost" onClick={onLogout}>{lang==='en'?'Sign out':lang==='ca'?'Tancar sessió':'Cerrar sesión'}</button>{admin&&<button onClick={() => setSim((s) => !s)} className={sim ? 'btn-primary' : 'btn-ball'}>
            {sim ? <><Pause size={16} />{t.stop}</> : <><Zap size={16} />{t.simulate}</>}
          </button>}</div>
        </header>
        {sub && (admin||sec==='recepcion') && <SectionTabs label={sub.base} basePath={'/club/'+sec} baseLabel={sub.base} extraPath={'/club/'+sec+'/'+sub.path} extraLabel={sub.name} active={toolsActive} />}
        {sub && toolsActive && (admin||sec==='recepcion') && <><h2 className="mb-5 text-2xl font-extrabold">{sub.name}</h2><RoleTools tab="club" clubId={clubId} clubSection={key} feature={parts[3]} /></>}
        {admin && sec === 'resumen' && !toolsActive && <Dashboard clubId={clubId} />}
        {sec === 'agenda' && !toolsActive && <Agenda clubId={clubId} canManage={admin} />}
        {admin && sec === 'precios' && !toolsActive && <Prices clubId={clubId} />}
        {sec === 'recepcion' && !toolsActive && <Reception clubId={clubId} />}
        {sec==='bonos' && <RoleTools tab="club" clubId={clubId} clubSection="bonos" />}
        {admin&&sec==='automatizaciones'&&<ClubAutomations lang={lang}/>}
        <button onClick={() => go('/jugador')} className="btn-ghost mt-8 w-full md:hidden">{t.asPlayer} →</button>
      </main>
    </div>
  )
}

// ================== resumen ==================
function Dashboard({ clubId }: { clubId: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const bookings = useStore((s) => s.bookings)
  const label = useDateLabel()
  const c = getClub(clubId)
  const d0 = today()
  const todays = busy(bookings, clubId, d0).filter((b) => !b.block)
  const occ = occupancy(bookings, c.courts.length, clubId, d0)
  const rev = todays.reduce((a, b) => a + b.price, 0)
  const opens = todays.filter((b) => b.open).length
  const days = Array.from({ length: 7 }, (_, i) => addDays(d0, i))
  const weekRev = days.map((d) => busy(bookings, clubId, d).reduce((a, b) => a + b.price, 0))
  const maxRev = Math.max(...weekRev, 1)
  const hours = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i)
  const heat = useMemo(() => days.map((d) => hours.map((h) => {
    const list = busy(bookings, clubId, d)
    let used = 0
    for (const k of c.courts) for (const m of [0, 30]) if (!isFree(list, clubId, k.id, d, h * 60 + m, 30)) used++
    return used / (c.courts.length * 2)
  })), [bookings, clubId]) // eslint-disable-line
  const now = nowMinutes()
  const [, force] = useState(0)
  useEffect(() => { const i = setInterval(() => force((x) => x + 1), 15000); return () => clearInterval(i) }, [])
  const feed = bookings.filter((b) => b.clubId === clubId && !b.block).sort((a, b) => b.createdAt - a.createdAt).slice(0, 7)
  const ago = (ms: number) => {
    const m = Math.floor((Date.now() - ms) / 60000)
    if (m < 1) return t.agoNow
    if (m < 60) return t.agoMin(m)
    const h = Math.floor(m / 60)
    return t.agoH(h)
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Activity size={16} />} label={t.occupancy} value={`${Math.round(occ * 100)}%`} delta="+8%" bar={occ} />
        <Kpi icon={<Euro size={16} />} label={t.revenueToday} value={euro(rev, lang)} delta="+12%" />
        <Kpi icon={<CalendarDays size={16} />} label={t.bookingsToday} value={String(todays.length)} delta="+5" />
        <Kpi icon={<Users size={16} />} label={t.openToday} value={String(opens)} delta="+2" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <section className="card p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">{t.courtStatus}</h2>
            <span className="text-sm tabular-nums text-mute">{hhmm(now)}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {c.courts.map((k) => {
              const list = busy(bookings, clubId, d0).filter((b) => b.courtId === k.id).sort((a, b) => a.start - b.start)
              const cur = list.find((b) => b.start <= now && now < b.start + b.duration)
              const next = list.find((b) => b.start > now)
              const pct = cur ? (now - cur.start) / cur.duration : 0
              return (
                <div key={k.id} className={`rounded-xl border p-3 ${cur ? 'border-ink bg-ink text-white' : 'border-line'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{courtName(k.name, lang)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cur ? (cur.block ? 'bg-white/15' : 'bg-ball text-ink') : 'bg-[#DCFCE7] text-[#15803D]'}`}>
                      {cur ? (cur.block ? t.blocked[cur.block] : t.inUse) : t.freeNow}
                    </span>
                  </div>
                  {cur ? (
                    <>
                      <div className="mt-2 flex items-center justify-between text-xs text-white/70">
                        <div className="flex -space-x-1.5">{cur.players.map((p) => <Avatar key={p} id={p} size={20} ring />)}</div>
                        <span>{t.until} {hhmm(cur.start + cur.duration)}</span>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/15"><div className="h-full bg-ball" style={{ width: `${pct * 100}%` }} /></div>
                    </>
                  ) : <p className="mt-2 text-xs text-mute">{next ? `${t.nextAt}: ${hhmm(next.start)}` : '—'}</p>}
                </div>
              )
            })}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">{t.liveFeed}</h2>
          <ul className="space-y-3">
            {feed.map((b) => {
              const k = c.courts.find((x) => x.id === b.courtId)!
              const fresh = Date.now() - b.createdAt < 5000
              return (
                <li key={b.id} className={`flex items-center gap-3 rounded-xl ${fresh ? 'animate-flash' : ''}`}>
                  <Avatar id={b.players[0]} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{player(b.players[0]).name}</p>
                    <p className="truncate text-xs text-mute">{courtName(k.name, lang)} · {label(b.date)} {hhmm(b.start)}{b.open ? ` · ${t.openMatch}` : ''}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">+{euro(b.price, lang)}</p>
                    <p className="text-[11px] text-mute">{ago(b.createdAt)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">{t.weekRevenue}</h2>
            <span className="flex items-center gap-1 text-sm font-semibold text-[#15803D]"><TrendingUp size={14} />{euro(weekRev.reduce((a, b) => a + b, 0), lang)}</span>
          </div>
          <div className="flex h-48 items-end gap-2">
            {weekRev.map((v, i) => (
              <div key={i} className="group flex flex-1 flex-col items-center gap-2">
                <span className="text-[11px] font-semibold tabular-nums text-mute opacity-0 transition group-hover:opacity-100">{euro(v, lang)}</span>
                <div className={`w-full rounded-t-lg transition-[height] duration-500 ${i === 0 ? 'bg-ball' : 'bg-ink'}`} style={{ height: `${(v / maxRev) * 140}px` }} />
                <span className={`text-xs ${i === 0 ? 'font-bold' : 'text-mute'}`}>{i === 0 ? t.todayW : t.days[fromIso(days[i]).getDay()]}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-bold">{t.heatmap}</h2>
          <p className="mb-4 text-sm text-mute">{t.heatSub}</p>
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-[3px] text-[10px]">
              <thead><tr><th />{hours.map((h) => <th key={h} className="font-medium text-mute">{h % 2 === 0 ? h : ''}</th>)}</tr></thead>
              <tbody>
                {heat.map((row, i) => (
                  <tr key={i}>
                    <td className="pr-1 text-right font-medium text-mute">{i === 0 ? t.todayW : t.days[fromIso(days[i]).getDay()]}</td>
                    {row.map((v, j) => (
                      <td key={j} title={`${Math.round(v * 100)}%`} className="h-6 min-w-[16px] rounded"
                        style={{ background: v === 0 ? '#F5F6F1' : `color-mix(in srgb, #1F4FD1 ${Math.round(15 + v * 85)}%, #E6ECFC)` }} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}

function Kpi({ icon, label, value, delta, bar }: { icon: React.ReactNode; label: string; value: string; delta: string; bar?: number }) {
  const t = useT()
  const prev = useRef(value)
  const [pulse, setPulse] = useState(false)
  useEffect(() => { if (prev.current !== value) { setPulse(true); prev.current = value; const i = setTimeout(() => setPulse(false), 900); return () => clearTimeout(i) } }, [value])
  return (
    <div className="card p-4">
      <p className="flex items-center gap-1.5 text-sm font-medium text-mute">{icon}{label}</p>
      <p className={`mt-1 font-display text-3xl font-extrabold tabular-nums transition-colors ${pulse ? 'text-court' : ''}`}>{value}</p>
      {bar !== undefined && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-court transition-[width] duration-700" style={{ width: `${bar * 100}%` }} /></div>}
      <p className="mt-1.5 text-xs"><span className="font-semibold text-[#15803D]">{delta}</span> <span className="text-mute">{t.vsLastWeek}</span></p>
    </div>
  )
}

// ================== agenda ==================
function Agenda({ clubId,canManage }: { clubId: string;canManage:boolean }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const block = useStore((s) => s.block)
  const cancel = useStore((s) => s.cancel)
  const bookings = useStore((s) => s.bookings)
  const label = useDateLabel()
  const c = getClub(clubId)
  const [date, setDate] = useState(today())
  const [slot, setSlot] = useState<{ court: Court; start: number } | null>(null)
  const [kind, setKind] = useState<BlockKind>('clase')
  const [dur, setDur] = useState(60)
  const [detail, setDetail] = useState<Booking | null>(null)
  const durs = slot ? [30, 60, 90, 120].filter((d) => slot.start + d <= CLOSE_HOUR * 60 && isFree(bookings, clubId, slot.court.id, date, slot.start, d)) : []
  return (
    <div>
      <div className="mb-3"><DateStrip value={date} onChange={setDate} days={14} /></div>
      <p className="mb-3 text-sm text-mute">{canManage?t.clubHint:(lang==='en'?'Consult reservations and available courts. Court blocks are managed by administration.':lang==='ca'?'Consulta les reserves i les pistes disponibles. Administració gestiona els bloquejos.':'Consulta reservas y pistas disponibles. Administración gestiona los bloqueos.')}</p>
      <CourtGrid club={c} date={date} mode="admin" onSlot={(court, start) => { if(canManage){setSlot({ court, start }); setDur(60)} }} onBooking={setDetail} />

      <Sheet open={canManage&&!!slot} onClose={() => setSlot(null)} title={t.blockCourt}>
        {slot && <>
          <p className="mb-4 text-sm text-mute">{courtName(slot.court.name, lang)} · {label(date, true)} · {hhmm(slot.start)}. {t.blockSub}.</p>
          <p className="label mb-2">{t.blockAs}</p>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {(['clase', 'torneo', 'mantenimiento'] as const).map((k) => (
              <button key={k} onClick={() => setKind(k)} className={`rounded-xl border py-2.5 text-sm font-semibold ${kind === k ? 'border-ink bg-ink text-white' : 'border-line'}`}>{t.blocked[k]}</button>
            ))}
          </div>
          <p className="label mb-2">{t.duration}</p>
          <div className="mb-5 grid grid-cols-4 gap-2">
            {[30, 60, 90, 120].map((d) => (
              <button key={d} disabled={!durs.includes(d)} onClick={() => setDur(d)} className={`rounded-xl border py-2 text-sm font-semibold disabled:opacity-30 ${dur === d ? 'border-ink bg-ink text-white' : 'border-line'}`}>{d}′</button>
            ))}
          </div>
          <button className="btn-primary w-full" disabled={!durs.includes(dur)} onClick={() => {
            block({ clubId, courtId: slot.court.id, date, start: slot.start, duration: dur, kind }); setSlot(null); toast(`${t.blocked[kind]} · ${hhmm(slot.start)}`)
          }}><Lock size={16} />{t.confirmBlock} {hhmm(slot.start)}–{hhmm(slot.start + dur)}</button>
        </>}
      </Sheet>

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.block ? t.blocked[detail.block] : t.bookingDetail}>
        {detail && <>
          <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-mute">{t.court}</dt><dd className="font-semibold">{courtName(c.courts.find((k) => k.id === detail.courtId)!.name, lang)}</dd></div>
            <div><dt className="text-mute">{t.time}</dt><dd className="font-semibold">{label(detail.date, true)} · {hhmm(detail.start)}–{hhmm(detail.start + detail.duration)}</dd></div>
            {!detail.block && <div><dt className="text-mute">{t.total}</dt><dd className="font-semibold">{euro(detail.price, lang)} · <span className="text-[#15803D]">{t.paid}</span></dd></div>}
            {detail.open && <div><dt className="text-mute">{t.openMatch}</dt><dd className="font-semibold">{t.level} {detail.open.min.toFixed(1)}–{detail.open.max.toFixed(1)}</dd></div>}
          </dl>
          {!detail.block && <ul className="mb-5 space-y-2">
            {detail.players.map((p) => (
              <li key={p} className="flex items-center gap-3"><Avatar id={p} size={32} /><span className="flex-1 text-sm font-semibold">{player(p).name}</span><span className="text-xs text-mute">{t.level} {player(p).level.toFixed(1)}</span></li>
            ))}
          </ul>}
          {(canManage||!detail.block)&&<button className="btn-ghost w-full !text-clay" onClick={() => { cancel(detail.id); setDetail(null); toast(detail.block ? t.unblock : t.cancelled, 'info') }}>
            {detail.block ? t.unblock : t.cancel}
          </button>}
        </>}
      </Sheet>
    </div>
  )
}

// ================== precios ==================
function Prices({ clubId }: { clubId: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const p = useStore((s) => s.prices[clubId])
  const setPrices = useStore((s) => s.setPrices)
  const [off, setOff] = useState(p.off)
  const [peak, setPeak] = useState(p.peak)
  useEffect(() => { setOff(p.off); setPeak(p.peak) }, [clubId]) // eslint-disable-line
  const Field = ({ label, value, set }: { label: string; value: number; set: (n: number) => void }) => (
    <div className="card p-5">
      <p className="text-sm font-medium text-mute">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <button className="btn-ghost !px-3" aria-label="-" onClick={() => set(Math.max(5, value - 1))}>−</button>
        <span className="min-w-[110px] text-center font-display text-4xl font-extrabold tabular-nums">{euro(value, lang)}</span>
        <button className="btn-ghost !px-3" aria-label="+" onClick={() => set(Math.min(99, value + 1))}>+</button>
      </div>
      <p className="mt-3 text-sm text-mute">90 {t.min}: <span className="font-semibold text-ink">{euro(value * 1.5, lang)}</span> · {euro(Math.round(value * 1.5 / 4 * 100) / 100, lang)} {t.perPlayer}</p>
    </div>
  )
  return (
    <div className="max-w-3xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`${t.priceOff} ${t.perHour}`} value={off} set={setOff} />
        <Field label={`${t.pricePeak} ${t.perHour}`} value={peak} set={setPeak} />
      </div>
      <p className="mt-3 text-sm text-mute">{t.peakNote}</p>
      <button className="btn-primary mt-5" onClick={() => { setPrices(clubId, off, peak); toast(t.saved) }}>{t.save}</button>
    </div>
  )
}


function ClubAutomations({lang}:{lang:'es'|'ca'|'en'}) { const links=lang==='en'?[['Family planner','Tournament and schedule coordination','planificador-familiar/'],['Agents office','Operational reviews','oficina-virtual/#automatizaciones'],['CRM','Local commercial activity','oficina-virtual/crm/'],['Repartus','Team food orders','repartus/'],['Benito y Cía.','Facility maintenance','benito-y-cia/']]:lang==='ca'?[['Planificador familiar','Coordinació de tornejos i horaris','planificador-familiar/'],['Oficina d’agents','Revisions operatives','oficina-virtual/#automatizaciones'],['CRM','Activitat comercial local','oficina-virtual/crm/'],['Repartus','Comandes de menjar de l’equip','repartus/'],['Benito y Cía.','Manteniment d’instal·lacions','benito-y-cia/']]:[['Planificador familiar','Coordinación de torneos y horarios','planificador-familiar/'],['Oficina de Agentes','Revisiones operativas','oficina-virtual/#automatizaciones'],['CRM','Actividad comercial local','oficina-virtual/crm/'],['Repartus','Pedidos de comida del equipo','repartus/'],['Benito y Cía.','Mantenimiento de instalaciones','benito-y-cia/']];const root=location.pathname.startsWith('/smash/')?'../':'https://jordiespel.com/';return <section><h2 className="mb-2 text-2xl font-extrabold">{lang==='en'?'Automations':lang==='ca'?'Automatitzacions':'Automatizaciones'}</h2><p className="mb-5 text-sm text-mute">{lang==='en'?'Example workflows in the connected portfolio. No real transactions.':lang==='ca'?'Circuits d’exemple a la web connectada, sense transaccions reals.':'Circuitos de ejemplo en la versión conectada de la web. Sin transacciones reales.'}</p><div className="grid gap-3 sm:grid-cols-2">{links.map(([name,desc,path])=><article key={path} className="card p-5"><h3 className="text-lg font-bold">{name}</h3><p className="my-2 text-sm text-mute">{desc}</p><a className="btn-ghost" href={root+path}>{lang==='en'?'Open':lang==='ca'?'Obrir':'Abrir'}</a></article>)}</div></section>}
