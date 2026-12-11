import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, RotateCcw, Trophy, Undo2, X } from 'lucide-react'
import { FRIENDS, ME, club as getClub, hhmm, initials, player, today, type Booking } from './data'
import { courtName, useT } from './i18n'
import { useMe, useStore } from './store'
import { Sheet, go } from './ui'

// ---------- lógica de puntuación (pádel/tenis) ----------
interface Score {
  points: [number, number]
  games: [number, number]
  sets: [number, number][]
  tiebreak: boolean
  server: 0 | 1
  winner?: 0 | 1
}
const START: Score = { points: [0, 0], games: [0, 0], sets: [], tiebreak: false, server: 0 }
const SETS_TO_WIN = 2

function addPoint(s: Score, team: 0 | 1, golden: boolean): Score {
  if (s.winner !== undefined) return s
  const o = (1 - team) as 0 | 1
  const p = [...s.points] as [number, number]
  p[team]++
  let gameWon = false
  if (s.tiebreak) {
    gameWon = p[team] >= 7 && p[team] - p[o] >= 2
  } else if (golden) {
    gameWon = p[team] >= 4
  } else {
    if (p[team] >= 4 && p[team] - p[o] >= 2) gameWon = true
    else if (p[team] === 4 && p[o] === 4) { p[0] = 3; p[1] = 3 } // vuelve a iguales
  }
  if (!gameWon) {
    // en el tie-break cambia el saque tras el primer punto y luego cada dos
    const total = p[0] + p[1]
    const server = s.tiebreak && total % 2 === 1 ? (1 - s.server) as 0 | 1 : s.server
    return { ...s, points: p, server }
  }
  const g = [...s.games] as [number, number]
  g[team]++
  const server = (1 - s.server) as 0 | 1
  const setWon = s.tiebreak || (g[team] >= 6 && g[team] - g[o] >= 2) || g[team] === 7
  if (!setWon) return { ...s, points: [0, 0], games: g, tiebreak: g[0] === 6 && g[1] === 6, server }
  const sets = [...s.sets, g]
  const won = sets.filter((x) => x[team] > x[1 - team]).length
  return { points: [0, 0], games: [0, 0], sets, tiebreak: false, server, winner: won >= SETS_TO_WIN ? team : undefined }
}

function pointLabel(s: Score, team: 0 | 1, golden: boolean) {
  if (s.tiebreak) return String(s.points[team])
  const a = s.points[team], b = s.points[1 - team]
  if (!golden && a >= 3 && b >= 3) return a > b ? 'AD' : '40'
  return ['0', '15', '30', '40'][Math.min(a, 3)]
}

const TEAM_COLORS = ['#3FE6CB', '#D7F34A'] as const

// ---------- pantalla ----------
export function Scoreboard({ id }: { id: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const bookings = useStore((s) => s.bookings)
  const saveResult = useStore((s) => s.saveResult)
  const me = useMe()
  const booking: Booking | undefined = bookings.find((b) => b.id === id)
  const quick = !booking
  const clubId = booking?.clubId ?? 'bandeja'
  const c = getClub(clubId)
  const court = c.courts.find((k) => k.id === (booking?.courtId ?? 'p1'))!

  // equipos: mi pareja contra el resto; se completan con invitados si faltan jugadores
  const teams = useMemo(() => {
    const ps = booking ? [...booking.players] : [ME, FRIENDS[0], FRIENDS[1], FRIENDS[2]]
    const others = ps.filter((p) => p !== ME)
    const four = [ME, ...others]
    while (four.length < 4) four.push(`guest${four.length}`)
    return [[four[0], four[1]], [four[2], four[3]]] as [string[], string[]]
  }, [booking])

  const [golden, setGolden] = useState(true)
  const [score, setScore] = useState<Score>(START)
  const [history, setHistory] = useState<Score[]>([])
  const [bump, setBump] = useState<0 | 1 | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const [saved, setSaved] = useState<number | null>(null)
  const bumpTimer = useRef<number>(undefined)

  const point = (team: 0 | 1) => {
    if (score.winner !== undefined) return
    setHistory((h) => [...h, score])
    setScore((s) => addPoint(s, team, golden))
    setBump(team)
    window.clearTimeout(bumpTimer.current)
    bumpTimer.current = window.setTimeout(() => setBump(null), 260)
    try { navigator.vibrate?.(15) } catch { /* sin vibración */ }
  }
  const undo = () => { const h = [...history]; const last = h.pop(); if (last) { setScore(last); setHistory(h) } }
  const restart = () => { setScore(START); setHistory([]); setSaved(null) }

  // teclado: ← / A para el equipo 1, → / L para el equipo 2, Z deshacer
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (confirmExit) return
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') point(0)
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') point(1)
      else if (e.key.toLowerCase() === 'z') undo()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const started = history.length > 0
  const exit = () => (started && score.winner === undefined ? setConfirmExit(true) : go('/jugador/reservas'))
  const isDeuce = !score.tiebreak && score.points[0] >= 3 && score.points[1] >= 3 && score.points[0] === score.points[1]
  const name = (pid: string) => (pid.startsWith('guest') ? t.guest : player(pid).name.split(' ')[0])
  const scoreText = (mine: 0 | 1) => score.sets.map((x) => `${x[mine]}-${x[1 - mine]}`).join(' ')

  const save = () => {
    const won = score.winner === 0
    const delta = saveResult({
      date: booking?.date ?? today(), clubId, partner: teams[0][1].startsWith('guest') ? FRIENDS[0] : teams[0][1],
      rivals: teams[1].map((p) => (p.startsWith('guest') ? FRIENDS[1] : p)), score: scoreText(0), won,
    })
    setSaved(delta)
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-ink text-white">
      {/* barra superior */}
      <div className="flex items-center gap-2 px-3 pb-2 pt-[max(12px,env(safe-area-inset-top))] sm:px-5">
        <button onClick={exit} aria-label={t.exit} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/15"><X size={20} /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{quick ? t.quickMatch : c.name}</p>
          <p className="truncate text-xs text-white/60">{courtName(court.name, lang)}{booking ? ` · ${hhmm(booking.start)}` : ''}</p>
        </div>
        <button onClick={() => !started && setGolden((g) => !g)} disabled={started} aria-pressed={golden}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${golden ? 'bg-ball text-ink' : 'bg-white/10 text-white/80'} disabled:opacity-60`}>
          {golden ? t.goldenPoint : t.advantage}
        </button>
        <button onClick={undo} disabled={!started} aria-label={t.undo} title={t.undo} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-30"><Undo2 size={18} /></button>
      </div>

      {/* sets */}
      <div className="flex items-center justify-center gap-2 px-4 pb-2">
        {[0, 1, 2].map((i) => {
          const set = score.sets[i] ?? (i === score.sets.length && score.winner === undefined ? score.games : null)
          const live = i === score.sets.length && score.winner === undefined
          return (
            <div key={i} className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-lg font-bold tabular-nums ${live ? 'bg-white/15' : 'bg-white/5'} ${set ? '' : 'opacity-30'}`}>
              <span style={{ color: TEAM_COLORS[0] }}>{set ? set[0] : '–'}</span>
              <span className="text-white/30">·</span>
              <span style={{ color: TEAM_COLORS[1] }}>{set ? set[1] : '–'}</span>
            </div>
          )
        })}
      </div>

      {/* dos mitades */}
      <div className="grid flex-1 grid-rows-2 gap-2 p-2 sm:p-3 landscape:grid-cols-2 landscape:grid-rows-1">
        {([0, 1] as const).map((team) => (
          <button key={team} onClick={() => point(team)} aria-label={`${t.scoreboard}: ${teams[team].map(name).join(' / ')}`}
            className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl transition active:scale-[.99]"
            style={{ background: `radial-gradient(120% 90% at 50% 100%, ${TEAM_COLORS[team]}33, ${TEAM_COLORS[team]}0d 60%, #ffffff08)`, boxShadow: `inset 0 0 0 1.5px ${TEAM_COLORS[team]}55` }}>
            <div className="absolute left-4 top-4 flex items-center gap-2">
              <div className="flex -space-x-2">
                {teams[team].map((p) => (
                  <span key={p} className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-ink ring-2 ring-ink" style={{ background: TEAM_COLORS[team] }}>
                    {p.startsWith('guest') ? '?' : initials(player(p).name)}
                  </span>
                ))}
              </div>
              <span className="text-sm font-semibold text-white/85">{teams[team].map(name).join(' / ')}</span>
            </div>
            {score.server === team && score.winner === undefined && (
              <span className="absolute right-4 top-4 flex items-center gap-1.5 text-xs font-semibold text-white/70">
                <span className="h-3 w-3 rounded-full" style={{ background: TEAM_COLORS[team] }} />{t.serving}
              </span>
            )}
            <span className={`font-display font-extrabold leading-none tabular-nums transition-transform duration-200 ${bump === team ? 'scale-110' : ''}`}
              style={{ color: TEAM_COLORS[team], fontSize: 'clamp(84px, 22vmin, 220px)', textShadow: `0 0 40px ${TEAM_COLORS[team]}55` }}>
              {pointLabel(score, team, golden)}
            </span>
            <span className="mt-2 text-sm font-medium text-white/60">{t.games}: <span className="font-bold text-white">{score.games[team]}</span></span>
          </button>
        ))}
      </div>

      <p className="px-4 pb-[max(12px,env(safe-area-inset-bottom))] text-center text-xs font-medium text-white/50">
        {score.tiebreak ? <span className="font-bold text-ball">{t.tiebreak}</span>
          : isDeuce ? <span className="font-bold text-ball">{golden ? t.goldenPoint : t.deuce}</span>
          : t.tapToScore}
      </p>

      {/* fin del partido */}
      {score.winner !== undefined && (
        <div className="absolute inset-0 z-10 flex animate-fade items-center justify-center bg-ink/85 p-5 backdrop-blur">
          <div className="w-full max-w-sm animate-up rounded-3xl bg-ink-2 p-6 text-center ring-1 ring-white/10">
            <Trophy className="mx-auto mb-2" size={40} style={{ color: TEAM_COLORS[score.winner] }} />
            <p className="text-sm font-semibold text-white/60">{t.matchOver}</p>
            <h2 className="mt-1 text-2xl font-extrabold">{t.winners}: {teams[score.winner].map(name).join(' / ')}</h2>
            <p className="mt-3 font-display text-3xl font-extrabold tabular-nums" style={{ color: TEAM_COLORS[score.winner] }}>{scoreText(score.winner)}</p>
            {saved === null ? (
              <div className="mt-6 grid gap-2">
                <button className="btn-ball !py-3" onClick={save}><Check size={18} />{t.saveResult}</button>
                <button className="btn rounded-xl bg-white/10 text-white hover:bg-white/15" onClick={undo}><Undo2 size={16} />{t.undo}</button>
              </div>
            ) : (
              <div className="mt-6">
                <div className="rounded-2xl bg-white/5 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/50">{t.yourLevel}</p>
                  <p className="mt-1 font-display text-4xl font-extrabold tabular-nums text-ball">{me.level.toFixed(2)}</p>
                  <p className={`text-sm font-bold ${saved > 0 ? 'text-[#4ADE80]' : 'text-clay'}`}>{saved > 0 ? '▲ +' : '▼ '}{saved.toFixed(2)}</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button className="btn rounded-xl bg-white/10 text-white hover:bg-white/15" onClick={restart}><RotateCcw size={16} />{t.playAgain}</button>
                  <button className="btn-ball" onClick={() => go('/jugador/perfil')}>{t.viewProfile}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <Sheet open={confirmExit} onClose={() => setConfirmExit(false)} title={t.exitSure}>
        <div className="grid grid-cols-2 gap-2 text-ink">
          <button className="btn-ghost" onClick={() => setConfirmExit(false)}>{t.keepPlaying}</button>
          <button className="btn bg-clay text-white hover:brightness-110" onClick={() => go('/jugador/reservas')}>{t.exit}</button>
        </div>
      </Sheet>
    </div>
  )
}
