import { useState } from 'react'
import { CalendarDays, Check, MapPin, RotateCcw, Trophy, Zap } from 'lucide-react'
import { FRIENDS, ME, PLAYERS, bracket, club as getClub, hhmm, player, type Tournament } from './data'
import { useT } from './i18n'
import { useStore } from './store'
import { Avatar, LevelPill, Sheet, euro, toast, useDateLabel } from './ui'

const short = (id: string) => player(id).name.split(' ')[0]
const pairName = (p?: string[]) => (p ? p.map(short).join(' / ') : '')

export function Tournaments() {
  const t = useT()
  const list = useStore((s) => s.tournaments)
  return (
    <div className="animate-fade">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t.tournaments}</h1>
      <p className="mt-1 text-mute">{t.tSub}</p>
      <div className="mt-6 space-y-6">
        {list.map((tr) => (tr.format === 'cuadro' ? <Draw key={tr.id} tr={tr} /> : <OpenTournament key={tr.id} tr={tr} />))}
      </div>
    </div>
  )
}

function Header({ tr, badge }: { tr: Tournament; badge: React.ReactNode }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const label = useDateLabel()
  const c = getClub(tr.clubId)
  return (
    <div className="relative overflow-hidden p-5 text-white sm:p-6" style={{ background: `linear-gradient(120deg, ${c.hue[0]}, ${c.hue[1]})` }}>
      <Trophy className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 rotate-12 opacity-10" />
      <div className="relative">
        {badge}
        <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">{tr.name}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/80">
          <span className="flex items-center gap-1"><MapPin size={14} />{c.name}</span>
          <span className="flex items-center gap-1"><CalendarDays size={14} />{label(tr.date, true)} · {hhmm(tr.start)}</span>
          <span>{tr.format === 'americana' ? t.americana : t.knockout}</span>
          <span className="font-semibold text-white">{euro(tr.price, lang)} {t.perPlayer}</span>
        </p>
        <div className="mt-3"><LevelPill min={tr.min} max={tr.max} /></div>
      </div>
    </div>
  )
}

// ---------- torneo con inscripción abierta ----------
function OpenTournament({ tr }: { tr: Tournament }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const register = useStore((s) => s.registerPair)
  const [open, setOpen] = useState(false)
  const [partner, setPartner] = useState(FRIENDS[0])
  const [step, setStep] = useState<'pick' | 'paying' | 'done'>('pick')
  const mine = tr.pairs.some((p) => p.includes(ME))
  const full = tr.pairs.length >= tr.spots
  const taken = new Set(tr.pairs.flat())
  const available=[...new Set([...FRIENDS,...PLAYERS.map(p=>p.id)])].filter(id=>id!==ME&&!taken.has(id))
  const pay = () => {
    if(!available.includes(partner))return
    const entrant=ME
    setStep('paying')
    setTimeout(() => { if(ME!==entrant)return;register(tr.id, partner);const confirmed=useStore.getState().tournaments.find(t=>t.id===tr.id)?.pairs.some(p=>p.includes(entrant)&&p.includes(partner));setStep(confirmed?'done':'pick') }, 1100)
  }
  return (
    <section className="card overflow-hidden">
      <Header tr={tr} badge={<span className="inline-flex items-center gap-1.5 rounded-full bg-ball px-2.5 py-1 text-xs font-bold text-ink">{t.registration}</span>} />
      <div className="p-5">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="font-semibold">{tr.pairs.length}/{tr.spots} {t.pairsReg}</p>
          {mine ? <span className="flex items-center gap-1 text-sm font-semibold text-[#16A34A]"><Check size={16} />{t.registered}</span>
            : <button className="btn-primary !py-2" disabled={full||available.length===0} onClick={() => { setPartner(available[0]);setStep('pick');setOpen(true) }}>{full ? t.full : t.register}</button>}
        </div>
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-court transition-[width] duration-700" style={{ width: `${(tr.pairs.length / tr.spots) * 100}%` }} /></div>
        <p className="label mb-2">{t.registeredList}</p>
        <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {tr.pairs.map((p, i) => {
            const me = p.includes(ME)
            return (
              <li key={i} className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 sm:gap-3 ${me ? 'border-ink bg-ball-soft' : 'border-line'}`}>
                <div className="flex -space-x-2">{p.map((x) => <Avatar key={x} id={x} size={30} ring />)}</div>
                <span className="truncate text-xs font-semibold sm:text-sm">{pairName(p)}</span>
              </li>
            )
          })}
        </ul>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={step === 'done' ? undefined : t.choosePartner}>
        {step === 'done' ? (
          <div className="flex flex-col items-center text-center">
            <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-ball"><Check size={28} strokeWidth={3} /></span>
            <h2 className="text-2xl font-extrabold">{t.registered}</h2>
            <p className="mt-1 text-sm text-mute">{t.registeredSub}</p>
            <p className="mt-4 font-semibold">{tr.name}</p>
            <div className="mt-2 flex items-center gap-2"><Avatar id={ME} size={34} /><Avatar id={partner} size={34} /><span className="text-sm font-semibold">{pairName([ME, partner])}</span></div>
            <button className="btn-primary mt-6 w-full" onClick={() => setOpen(false)}>{t.close}</button>
          </div>
        ) : (
          <>
            <div className="mb-5 grid grid-cols-3 gap-3">
              {available.map((f) => {
                const busy = taken.has(f)
                const on = partner === f
                return (
                  <button key={f} disabled={busy} onClick={() => setPartner(f)} aria-pressed={on}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 transition disabled:opacity-30 ${on ? 'border-ink bg-ball-soft' : 'border-line hover:border-ink/30'}`}>
                    <Avatar id={f} size={42} />
                    <span className="w-full truncate text-xs font-semibold">{short(f)}</span>
                    <span className="text-[11px] text-mute">{t.level} {player(f).level.toFixed(1)}</span>
                  </button>
                )
              })}
            </div>
            <div className="mb-4 flex items-end justify-between border-t border-line pt-4">
              <div><p className="text-sm text-mute">{t.youAndPartner}</p><p className="font-semibold">{pairName([ME, partner])}</p></div>
              <p className="font-display text-2xl font-extrabold">{euro(tr.price, lang)}</p>
            </div>
            <button className="btn-ball w-full !py-3.5 text-base" disabled={step === 'paying' || !available.includes(partner)} onClick={pay}>
              {step === 'paying' ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />{t.processing}</> : <>{t.confirmPay} {euro(tr.price, lang)}</>}
            </button>
            <p className="mt-2 text-center text-xs text-mute">{t.demoPay}</p>
          </>
        )}
      </Sheet>
    </section>
  )
}

// ---------- cuadro de eliminatorias ----------
function Draw({ tr }: { tr: Tournament }) {
  const t = useT()
  const setWinner = useStore((s) => s.setWinner)
  const simulate = useStore((s) => s.simulateRound)
  const resetB = useStore((s) => s.resetBracket)
  const { rounds, champion } = bracket(tr)
  const names = [t.quarter, t.semi, t.final].slice(-rounds.length)
  const pending = rounds.some((r) => r.some((m) => m.a && m.b && !m.res))
  return (
    <section className="card overflow-hidden">
      <Header tr={tr} badge={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold backdrop-blur">
          <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ring rounded-full bg-ball" /><span className="h-2 w-2 rounded-full bg-ball" /></span>{t.liveNow}
        </span>} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <p className="text-sm text-mute">{t.pickWinner}</p>
        <div className="flex gap-2">
          <button className="btn-ghost whitespace-nowrap !py-2" onClick={() => resetB(tr.id)}><RotateCcw size={15} />{t.resetBracket}</button>
          <button className="btn-ball whitespace-nowrap !py-2" disabled={!pending} onClick={() => simulate(tr.id)}><Zap size={15} />{t.simRound}</button>
        </div>
      </div>
      <div className="no-scrollbar overflow-x-auto">
        <div className="flex min-w-max gap-4 p-5">
          {rounds.map((round, ri) => (
            <div key={ri} className="flex w-60 flex-col">
              <p className="label mb-3 text-center">{names[ri]}</p>
              <div className="flex flex-1 flex-col justify-around gap-4">
                {round.map((m) => (
                  <div key={m.key} className="relative">
                    <div className={`overflow-hidden rounded-xl border bg-white ${m.res ? 'border-line' : m.a && m.b ? 'border-ink/40 shadow-card' : 'border-dashed border-line'}`}>
                      {([0, 1] as const).map((side) => {
                        const pair = side === 0 ? m.a : m.b
                        const win = m.res?.winner === side
                        const lose = m.res && !win
                        const clickable = !!(m.a && m.b && !m.res)
                        return (
                          <button key={side} disabled={!clickable} onClick={() => { setWinner(tr.id, m.key, side); toast(`${pairName(pair)} ✓`) }}
                            className={`flex w-full items-center gap-2 px-3 py-2.5 text-left transition ${side === 1 ? 'border-t border-line' : ''} ${win ? 'bg-ball-soft' : ''} ${lose ? 'opacity-45' : ''} ${clickable ? 'hover:bg-ball-soft' : ''}`}>
                            {pair ? (
                              <>
                                <div className="flex -space-x-1.5">{pair.map((x) => <Avatar key={x} id={x} size={22} ring />)}</div>
                                <span className={`min-w-0 flex-1 truncate text-sm ${win ? 'font-bold' : 'font-medium'}`}>{pairName(pair)}</span>
                                {win && <span className="shrink-0 font-display text-xs font-bold tabular-nums">{m.res!.score}</span>}
                              </>
                            ) : <span className="text-sm italic text-mute">{t.pending}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="flex w-52 flex-col">
            <p className="label mb-3 text-center">{t.champion}</p>
            <div className="flex flex-1 items-center">
              <div className={`w-full rounded-2xl p-4 text-center transition ${champion ? 'animate-up bg-ink text-white' : 'border border-dashed border-line text-mute'}`}>
                <Trophy className={`mx-auto mb-2 ${champion ? 'text-ball' : ''}`} size={32} />
                {champion ? (
                  <>
                    <div className="mb-2 flex justify-center -space-x-2">{champion.map((x) => <Avatar key={x} id={x} size={36} ring />)}</div>
                    <p className="font-display font-bold">{pairName(champion)}</p>
                  </>
                ) : <p className="text-sm">{t.pending}</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
