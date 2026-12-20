import { useState } from 'react'
import { ArrowUpRight, ChartNoAxesColumn, ClipboardCopy, Medal, RotateCcw, Share2, Trophy } from 'lucide-react'
import { addDays, CLUBS, ME, player, today, type Sport } from '../data'
import { uid, useLocal, type LabResult, type Props } from './model'

type Side = 0 | 1
export type Score = { text: string; winner: Side; sets: [number, number] }
type Parsed = { score?: Score; error?: string }
const scoreHelp = 'Escribe los sets separados por espacios: 6-4 7-6(7-4). Si decidís el tercer set con un súper tie-break: 6-4 4-6 [10-8].'

function race(a: number, b: number, goal: number): boolean {
  const high = Math.max(a, b), low = Math.min(a, b)
  return high === goal ? high - low >= 2 : high > goal && high - low === 2
}

export function parseScore(raw: string): Parsed {
  const tokens = raw.trim().replace(/[–—]/g, '-').replace(/\s*-\s*/g, '-').split(/\s+/)
  if (tokens.length < 2 || tokens.length > 3) return { error: 'Introduce dos o tres sets completos.' }
  const sets: [number, number] = [0, 0]
  for (const [i, t] of tokens.entries()) {
    if (sets[0] === 2 || sets[1] === 2) return { error: 'El partido ya había terminado antes del último set.' }
    const fast = t.match(/^\[(\d{1,2})-(\d{1,2})\]$/)
    const regular = t.match(/^(\d)-(\d)(?:\((\d{1,2})(?:-(\d{1,2}))?\))?$/)
    if (!fast && !regular) return { error: `Revisa el formato del set ${i + 1}.` }
    const m = (fast ?? regular)!
    const a = Number(m[1]), b = Number(m[2]), hi = Math.max(a, b), lo = Math.min(a, b)
    const winner: Side = a > b ? 0 : 1
    if (fast) {
      if (i !== 2 || sets[0] !== 1 || sets[1] !== 1 || !race(a, b, 10)) return { error: 'El súper tie-break solo puede decidir un empate a un set; se gana a 10 con diferencia de dos puntos.' }
    } else {
      if (!((hi === 6 && lo <= 4) || (hi === 7 && (lo === 5 || lo === 6)))) return { error: `El set ${i + 1} no está cerrado según el formato de esta demo.` }
      if (m[3] !== undefined) {
        if (hi !== 7 || lo !== 6) return { error: 'Los puntos del tie-break solo se anotan en un set 7-6 o 6-7.' }
        const points = Number(m[3])
        if (m[4] !== undefined) {
          const second = Number(m[4])
          if (!race(points, second, 7) || (points > second ? 0 : 1) !== winner) return { error: 'El tie-break se gana a 7 con dos puntos de diferencia y debe coincidir con el ganador del set.' }
        } else if (points > 97) {
          return { error: 'Indica puntos válidos para el tie-break.' }
        }
      }
    }
    sets[winner]++
  }
  if (sets[0] !== 2 && sets[1] !== 2) return { error: 'Aún no hay un equipo con dos sets ganados.' }
  return { score: { text: tokens.join(' '), winner: sets[0] === 2 ? 0 : 1, sets } }
}

type Fixture = { id: string; a?: string; b?: string; round: string }
type Competition = {
  id: string; name: string; type: 'liga' | 'torneo'; sport: Sport; date: string; time: string; step: number; teams: string[]
  scores: Record<string, Score | undefined>
}
const sports: Record<Sport, string> = { padel: 'Pádel', tenis: 'Tenis' }
const field = 'mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink'
const panel = 'card min-w-0 p-4 sm:p-5'
const dateLong = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
const clubName = (id: string) => CLUBS.find(c => c.id === id)?.name ?? 'Pista de muestra'
function shortName(id: string) { return player(id)?.name?.split(' ')[0] ?? 'Jugador' }
const pair = (r: LabResult) => r.sport === 'padel' ? ['Tú y ' + shortName(r.players[1] ?? ''), r.players.slice(2).map(shortName).join(' y ')] : ['Tú', shortName(r.players[1] ?? '')]
const pickedPlayers = (sport: Sport) => sport === 'padel' ? [ME, 'u0', 'u4', 'u9'] : [ME, 'u1']

function Heading({ title, copy }: { n: string; title: string; copy: string }) {
  return <div className="mb-3"><h3 className="mt-1 text-xl font-extrabold">{title}</h3><p className="mt-1 text-sm leading-relaxed text-mute">{copy}</p></div>
}

function fixtures(c: Competition): Fixture[] {
  const ts = c.teams
  if (c.type === 'liga') return ts.flatMap((a, i) => ts.slice(i + 1).map((b, j) => ({ id: 'l-' + i + '-' + (i + j + 1), a, b, round: 'Liga' })))
  const winner = (f: Fixture) => {
    const score = c.scores[f.id]
    return score && f.a && f.b ? (score.winner === 0 ? f.a : f.b) : undefined
  }
  const first: Fixture[] = [{ id: 'semi-1', a: ts[0], b: ts[1], round: 'Semifinal 1' }, { id: 'semi-2', a: ts[2], b: ts[3], round: 'Semifinal 2' }]
  return [...first, { id: 'final', a: winner(first[0]), b: winner(first[1]), round: 'Final' }]
}
function standings(c: Competition) {
  const table = c.teams.map(team => ({ team, played: 0, wins: 0, points: 0, setDiff: 0 }))
  for (const f of fixtures(c)) {
    const score = c.scores[f.id], a = table.find(x => x.team === f.a), b = table.find(x => x.team === f.b)
    if (!score || !a || !b) continue
    a.played++
    b.played++
    a.setDiff += score.sets[0] - score.sets[1]
    b.setDiff += score.sets[1] - score.sets[0]
    const winner = score.winner === 0 ? a : b
    winner.wins++
    winner.points += 3
  }
  return table.sort((a, b) => b.points - a.points || b.setDiff - a.setDiff || a.team.localeCompare(b.team, 'es'))
}

function fixtureWhen(c: Competition, i: number) {
  const [h, m] = c.time.split(':').map(Number)
  const offset = (h * 60 + m) + c.step * i
  return `${dateLong(addDays(c.date, Math.floor(offset / 1440)))} · ${String(Math.floor(offset / 60) % 24).padStart(2, '0')}:${String(offset % 60).padStart(2, '0')}`
}

function CompetitionLab({ items, setItems }: { items: Competition[]; setItems: (c: Competition[]) => void }) {
  const [title, setTitle] = useState('')
  const [format, setFormat] = useState<Competition['type']>('liga')
  const [sport, setSport] = useState<Sport>('padel')
  const [teams, setTeams] = useState('Equipo Lima, Equipo Ace, Equipo Red, Equipo Deuce')
  const [date, setDate] = useState(addDays(today(), 2))
  const [time, setTime] = useState('17:00')
  const [step, setStep] = useState(90)
  const [active, setActive] = useState<string>(items[0]?.id ?? '')
  const [fixtureId, setFixtureId] = useState('')
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const c = items.find(t => t.id === active)
  const draft = c ? fixtures(c).find(f => f.id === fixtureId) : undefined
  function create() {
    const names = teams.split(/[,\n]+/).map(x => x.trim()).filter(Boolean)
    if (!title.trim() || !date || !time) { setError('Pon un nombre, una fecha y una hora.'); return }
    if (names.some(n => n.length > 36) || new Set(names.map(n => n.toLocaleLowerCase('es'))).size !== names.length) { setError('Usa nombres de equipo únicos y de hasta 36 caracteres.'); return }
    if (format === 'torneo' ? names.length !== 4 : names.length < 3 || names.length > 6) { setError(format === 'torneo' ? 'El cuadro necesita exactamente 4 equipos.' : 'La miniliga admite de 3 a 6 equipos.'); return }
    const id = uid()
    setItems([{ id, name: title.trim(), type: format, sport, date, time, step, teams: names, scores: {} }, ...items])
    setActive(id); setFixtureId(''); setError(''); setNotice('Competición creada. Ya puedes anotar marcadores.')
  }
  function save() {
    if (!c || !draft?.a || !draft.b || c.scores[draft.id]) return
    const { score, error } = parseScore(input)
    if (!score) { setError(error ?? 'Revisa el marcador.'); return }
    const next = { ...c, scores: { ...c.scores, [draft.id]: score } }
    setItems(items.map(t => t.id === c.id ? next : t)); setError(''); setNotice('Marcador guardado.'); setFixtureId('')
  }
  return <section className={panel} id="smash-feature-24">
    <Heading n="24" title="Miniligas y torneos" copy="Crea una liga todos contra todos o un cuadro a cuatro equipos. Los turnos son de prueba y no reservan pista." />
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); create() }}>
      <label className="text-sm font-semibold">Nombre<input className={field} maxLength={70} value={title} onChange={e => setTitle(e.target.value)} placeholder="Liga de los jueves" required /></label>
      <label className="text-sm font-semibold">Formato<select className={field} value={format} onChange={e => setFormat(e.target.value as Competition['type'])}><option value="liga">Miniliga · 3–6 equipos</option><option value="torneo">Torneo · cuadro de 4 equipos</option></select></label>
      <label className="text-sm font-semibold">Deporte<select className={field} value={sport} onChange={e => setSport(e.target.value as Sport)}><option value="padel">Pádel</option><option value="tenis">Tenis</option></select></label>
      <label className="text-sm font-semibold">Fecha de inicio<input className={field} type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
      <label className="text-sm font-semibold">Primer turno<input className={field} type="time" value={time} onChange={e => setTime(e.target.value)} required /></label>
      <label className="text-sm font-semibold">Minutos entre partidos<select className={field} value={step} onChange={e => setStep(+e.target.value)}><option value={60}>60</option><option value={90}>90</option><option value={120}>120</option></select></label>
      <label className="text-sm font-semibold sm:col-span-2">Equipos separados por coma<textarea rows={2} className={field} maxLength={225} value={teams} onChange={e => setTeams(e.target.value)} required /></label>
      <button className="btn-ball justify-self-start" type="submit"><Trophy size={17} /> Crear competición</button>
    </form>
    {items.length > 0 && <label className="mt-5 block text-sm font-semibold">Competiciones de prueba<select className={field} value={active} onChange={e => { setActive(e.target.value); setFixtureId(''); setError(''); setNotice('') }}>{items.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
    {c && <div className="mt-4 space-y-4 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-display text-lg font-bold">{c.name}</h4><span className="chip">{sports[c.sport]} · {c.type === 'liga' ? 'Clasificación' : 'Cuadro'}</span></div>
      {c.type === 'liga' ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Clasificación de la miniliga</caption><thead><tr className="border-b border-line"><th scope="col" className="py-2">Equipo</th><th scope="col">Jug.</th><th scope="col">Gan.</th><th scope="col">Dif. sets</th><th scope="col">Puntos</th></tr></thead><tbody>
        {standings(c).map((r, i) => <tr key={r.team} className="border-b border-line"><th scope="row" className="py-2 pr-2 font-semibold">{i + 1}. {r.team}</th><td>{r.played}</td><td>{r.wins}</td><td>{r.setDiff > 0 ? '+' : ''}{r.setDiff}</td><td>{r.points}</td></tr>)}
      </tbody></table><p className="mt-1 text-xs text-mute">Tres puntos por victoria; desempate por diferencia de sets.</p></div> : (() => {
        const f = fixtures(c).at(-1)!
        const result = c.scores[f.id]
        return result ? <p className="rounded-xl bg-ball-soft p-3 font-semibold"><Medal className="mr-2 inline" size={18} /> Campeón: {result.winner === 0 ? f.a : f.b}</p> : null
      })()}
      <h5 className="label">Encuentros y horarios previstos</h5>
      <ul className="space-y-2">{fixtures(c).map((f, i) => <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
        <div className="min-w-0"><p className="text-xs text-mute">{f.round} · {fixtureWhen(c, i)}</p><p className="break-words font-semibold">{f.a ?? 'Por decidir'} vs. {f.b ?? 'Por decidir'}</p>{c.scores[f.id] && <p className="text-sm">{c.scores[f.id]?.text}</p>}</div>
        {!c.scores[f.id] && <button className="btn-ghost !py-2" type="button" disabled={!f.a || !f.b} onClick={() => { setFixtureId(f.id); setInput(''); setError(''); setNotice('') }}>Anotar · {f.round === 'Liga' ? (i + 1) : f.round}</button>}
      </li>)}</ul>
      {draft && <form className="space-y-2 rounded-xl bg-paper p-3" onSubmit={e => { e.preventDefault(); save() }}><label className="block text-sm font-semibold">Marcador de {draft.a} contra {draft.b}<input className={field} value={input} onChange={e => setInput(e.target.value)} placeholder="6-4 7-6(7-4)" maxLength={65} required /></label><p className="text-xs text-mute">{scoreHelp}</p><div className="flex flex-wrap gap-2"><button className="btn-primary" type="submit">Guardar marcador del encuentro</button><button className="btn-ghost" type="button" onClick={() => { setFixtureId(''); setError('') }}>Cerrar marcador</button></div></form>}
    </div>}
    {error && <p className="mt-3 text-sm font-semibold text-red-700" role="alert">{error}</p>}
    {notice && <p className="mt-3 text-sm font-semibold text-ink" role="status">{notice}</p>}
  </section>
}

export function estimateLevel(matches: LabResult[], sport: Sport, base = player(ME).level) {
  const valid = matches.filter(m => m.confirmed && m.sport === sport && Boolean(parseScore(m.score).score))
  if (valid.length < 5) return { count: valid.length, base, suggested: null }
  const recent = [...valid].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
  const tendency = recent.reduce((sum, m) => {
    const rivals = m.players.slice(sport === 'padel' ? 2 : 1)
    const levels = rivals.map(id => player(id)?.level).filter((n): n is number => typeof n === 'number')
    const mean = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : base
    const expected = 1 / (1 + Math.pow(10, (mean - base) / 2))
    return sum + (m.won ? 1 : 0) - expected
  }, 0) / recent.length
  const adjustment = Math.max(-0.3, Math.min(0.3, tendency * 0.6))
  return { count: valid.length, base, suggested: Math.max(1, Math.min(7, Math.round((base + adjustment) * 10) / 10)) }
}

function escapeXML(v: string) { return v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!) }
function shareText(m: LabResult) {
  const parsed = parseScore(m.score).score
  return `SMASH · ${sports[m.sport]} · ${dateLong(m.date)}\nEquipo A vs. Equipo B\n${parsed?.text ?? 'Sin marcador válido'}\n${parsed ? (parsed.winner === 0 ? 'Gana el equipo A' : 'Gana el equipo B') : ''}\nPartido de demostración`
}
function svgCard(m: LabResult) {
  const parsed = parseScore(m.score).score
  const score = parsed?.text ?? 'Sin marcador válido'
  const title = `${sports[m.sport]} · ${dateLong(m.date)}`
  const winner = parsed ? (parsed.winner === 0 ? 'Gana el equipo A' : 'Gana el equipo B') : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="620" viewBox="0 0 1080 620" role="img" aria-label="Resultado de demostración de Smash"><rect width="1080" height="620" rx="45" fill="#0C1429"/><path d="M845 0V620M760 310H1080" stroke="#fff" opacity=".14" stroke-width="3"/><circle cx="960" cy="142" r="44" fill="#D7F34A"/><g fill="#fff" font-family="system-ui,sans-serif"><text x="64" y="105" font-size="54" font-weight="800" fill="#D7F34A">SMASH</text><text x="64" y="188" font-size="31">${escapeXML(title)}</text><text x="64" y="269" font-size="46" font-weight="700">Equipo A vs. Equipo B</text><text x="64" y="380" font-size="${score.length > 30 ? 47 : 66}" font-weight="800" fill="#D7F34A">${escapeXML(score)}</text><text x="64" y="452" font-size="34">${escapeXML(winner)}</text><text x="64" y="554" fill="#B3BDCB" font-size="22">PARTIDO DE DEMOSTRACIÓN · SIN DATOS PERSONALES</text></g></svg>`
}

function ResultCard({ result, notify }: { result: LabResult | undefined; notify: Props['notify'] }) {
  const [copyVisible, setCopyVisible] = useState(false)
  const parsed = result ? parseScore(result.score).score : undefined
  async function share() {
    if (!result) return
    const text = shareText(result)
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: 'Resultado de Smash', text }); return }
      catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(text); notify('Ficha de resultado copiada, sin datos personales.') }
    catch { setCopyVisible(true) }
  }
  function download() {
    if (!result) return
    const url = URL.createObjectURL(new Blob([svgCard(result)], { type: 'image/svg+xml' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'smash-resultado.svg'; document.body.append(link); link.click(); link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section className={panel} id="smash-feature-20">
    <Heading n="20" title="Ficha compartible" copy="Solo deporte, fecha, marcador y alias de equipo. No incluye nombres, teléfonos ni otros datos de jugadores." />
    {result && parsed ? <>
      <div className="relative overflow-hidden rounded-2xl bg-ink px-4 py-4 text-white">
        <span className="absolute -right-7 -top-10 block h-32 w-32 rounded-full border border-white/10" aria-hidden="true" />
        <p className="font-display text-sm font-bold uppercase tracking-widest text-ball">Smash</p>
        <p className="mt-1 text-xs text-white/70">{sports[result.sport]} · {dateLong(result.date)}</p>
        <p className="mt-4 font-semibold">Equipo A vs. Equipo B</p>
        <p className="my-1 break-words font-display text-2xl font-extrabold text-ball">{parsed.text}</p>
        <p className="text-sm">{parsed.winner === 0 ? 'Gana el equipo A' : 'Gana el equipo B'}</p>
        <p className="mt-3 text-xs text-white/60">Resultado de demostración</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-primary" onClick={share}><Share2 size={16} /> Compartir ficha</button><button type="button" className="btn-ghost" onClick={download}><ClipboardCopy size={16} /> Descargar imagen</button></div>
      {copyVisible && <label className="mt-3 block text-sm font-semibold">Copia la ficha<textarea className={field} rows={5} value={shareText(result)} readOnly onFocus={e => e.currentTarget.select()} /></label>}
    </> : <p className="rounded-xl bg-paper p-3 text-sm text-mute">Elige un resultado válido del historial para preparar la ficha.</p>}
  </section>
}

export function ScoresLab({ state, update, notify, navigate }: Props) {
  const [filter, setFilter] = useState<Sport | 'todos'>('todos')
  const [ratingSport, setRatingSport] = useState<Sport>('padel')
  const [entrySport, setEntrySport] = useState<Sport>('padel')
  const [entryDate, setEntryDate] = useState(today())
  const [entryClub, setEntryClub] = useState('bandeja')
  const [entryBookingId, setEntryBookingId] = useState('')
  const [entryScore, setEntryScore] = useState('')
  const [formError, setFormError] = useState('')
  const [selectedId, setSelectedId] = useState<string>()
  const [competitions, setCompetitions] = useLocal<Competition[]>('scores-competitions', [])
  const playable = state.bookings.filter(b => b.mine && !b.block && b.status !== 'cancelled' && b.status !== 'no-show' && b.date <= today())
  const booking = playable.find(b => b.id === entryBookingId)
  const list = [...state.history].filter(m => filter === 'todos' || m.sport === filter).sort((a, b) => b.date.localeCompare(a.date))
  const result = list.find(m => m.id === selectedId) ?? list.find(m => parseScore(m.score).score)
  const rating = estimateLevel(state.history, ratingSport)
  const availableClubs = CLUBS.filter(c => c.courts.some(p => p.sport === entrySport))
  function chooseBooking(id: string) {
    setEntryBookingId(id)
    const b = playable.find(row => row.id === id)
    if (!b) return
    const sport = CLUBS.find(c => c.id === b.clubId)?.courts.find(p => p.id === b.courtId)?.sport ?? 'padel'
    setEntrySport(sport); setEntryClub(b.clubId); setEntryDate(b.date); setFormError('')
  }

  function save() {
    if (!entryDate || entryDate > today()) { setFormError('El marcador debe ser de hoy o de un día anterior.'); return }
    const { score, error } = parseScore(entryScore)
    if (!score) { setFormError(error ?? 'Revisa el marcador.'); return }
    if (booking && state.history.some(m => m.id === 'resultado-' + booking.id)) { setFormError('Esta reserva ya tiene un resultado en el historial.'); return }
    const fallbackPlayers = pickedPlayers(entrySport)
    const n = entrySport === 'padel' ? 4 : 2
    const players = booking ? [...new Set([ME, ...booking.players, ...fallbackPlayers])].slice(0, n) : fallbackPlayers
    const m: LabResult = { id: booking ? 'resultado-' + booking.id : uid(), sport: entrySport, date: entryDate, clubId: entryClub, players, score: score.text, won: score.winner === 0, confirmed: false }
    update(s => ({ ...s, history: [m, ...s.history] }))
    setEntryScore(''); setFormError(''); setFilter(entrySport); setSelectedId(m.id); notify('Marcador guardado. Puedes confirmarlo en el historial de la demo.')
  }
  function confirm(m: LabResult) {
    update(s => ({ ...s, history: s.history.map(row => row.id === m.id ? { ...row, confirmed: true } : row) }))
    notify('Resultado confirmado en esta demo. No se ha avisado a otros jugadores.')
  }
  function rematch(m: LabResult) {
    update(s => ({ ...s, rematch: { sport: m.sport, clubId: m.clubId, players: [...m.players] } }))
    navigate('reservas'); notify('Revancha preparada. Falta elegir pista y hora; todavía no está reservada.')
  }
  return <div className="space-y-4">
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel} id="smash-feature-19">
        <Heading n="19" title="Marcador rápido" copy="Formato al mejor de tres, con tie-break a 7 y súper tie-break final opcional. En la anotación, tú eres el equipo A." />
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); save() }}>
          {playable.length > 0 && <label className="text-sm font-semibold sm:col-span-2">Reserva de prueba (opcional)<select className={field} value={entryBookingId} onChange={e => chooseBooking(e.target.value)}><option value="">Anotar sin reserva</option>{playable.map(b => <option key={b.id} value={b.id}>{clubName(b.clubId)} · {dateLong(b.date)}</option>)}</select></label>}
          <label className="text-sm font-semibold">Deporte del resultado<select className={field} disabled={Boolean(booking)} value={entrySport} onChange={e => { const sport = e.target.value as Sport; setEntrySport(sport); setEntryClub(CLUBS.find(c => c.courts.some(p => p.sport === sport))!.id) }}><option value="padel">Pádel</option><option value="tenis">Tenis</option></select></label>
          <label className="text-sm font-semibold">Fecha del partido<input className={field} type="date" disabled={Boolean(booking)} value={entryDate} max={today()} onChange={e => setEntryDate(e.target.value)} required /></label>
          <label className="text-sm font-semibold sm:col-span-2">Club del resultado<select className={field} disabled={Boolean(booking)} value={entryClub} onChange={e => setEntryClub(e.target.value)}>{availableClubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="text-sm font-semibold sm:col-span-2">Marcador de tu partido<input className={field} value={entryScore} onChange={e => { setEntryScore(e.target.value); setFormError('') }} placeholder="6-4 7-6(7-4)" maxLength={65} autoComplete="off" aria-describedby="smash-score-help" required /></label>
          <p id="smash-score-help" className="text-xs leading-relaxed text-mute sm:col-span-2">{scoreHelp}</p>
          {formError && <p className="text-sm font-semibold text-red-700 sm:col-span-2" role="alert">{formError}</p>}
          <button type="submit" className="btn-ball justify-self-start">Guardar resultado</button>
        </form>
      </section>
      <ResultCard result={result} notify={notify} key={result?.id ?? 'vacio'} />
      <section className={panel} id="smash-feature-21">
        <Heading n="21 · 23" title="Historial y revancha" copy="Filtra por deporte, abre la ficha o repite el partido con los mismos jugadores." />
        <div className="mb-3 flex flex-wrap gap-2" aria-label="Filtrar historial">
          {(['todos', 'padel', 'tenis'] as const).map(s => <button key={s} type="button" className={`chip ${filter === s ? 'chip-on' : ''}`} aria-pressed={filter === s} onClick={() => { setFilter(s); setSelectedId(undefined) }}>{s === 'todos' ? 'Todos' : sports[s]}</button>)}
        </div>
        {list.length === 0 ? <p className="rounded-xl bg-paper p-3 text-sm text-mute">No hay resultados para este deporte todavía.</p> : <ul className="space-y-2" aria-label="Resultados">
          {list.map(m => {
            const names = pair(m)
            return <li key={m.id} className={`rounded-xl border p-3 ${result?.id === m.id ? 'border-ink bg-ball-soft' : 'border-line'}`}>
              <p className="text-xs text-mute">{sports[m.sport]} · {dateLong(m.date)} · {clubName(m.clubId)}</p>
              <p className="break-words font-semibold">{names[0]} <span className="text-sm text-mute">vs.</span> {names[1] || 'Equipo B'}</p>
              <p className="mt-0.5 text-sm">{m.score} · {m.confirmed ? (m.won ? 'Victoria confirmada' : 'Derrota confirmada') : 'Pendiente de confirmar'}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="chip" aria-pressed={result?.id === m.id} onClick={() => { setSelectedId(m.id); document.getElementById('smash-feature-20')?.scrollIntoView({ block: 'nearest' }) }}><ArrowUpRight size={14} /> Ver ficha</button>
                {!m.confirmed && <button type="button" className="chip" onClick={() => confirm(m)}>Confirmar en la demo</button>}
                <button type="button" className="chip" onClick={() => rematch(m)}><RotateCcw size={14} /> Revancha</button>
              </div>
            </li>
          })}
        </ul>}
      </section>
      <section className={panel} id="smash-feature-22">
        <Heading n="22" title="Nivel orientativo" copy="Recomendación de la demo, separada del perfil. Solo tiene en cuenta resultados confirmados del mismo deporte." />
        <label className="text-sm font-semibold">Deporte para estimar el nivel<select className={field} value={ratingSport} onChange={e => setRatingSport(e.target.value as Sport)}><option value="padel">Pádel</option><option value="tenis">Tenis</option></select></label>
        <div className="mt-3 rounded-xl bg-paper p-3"><ChartNoAxesColumn size={17} className="mr-2 inline text-court" />{rating.suggested === null ? <strong>Aún no hay suficientes partidos</strong> : <strong>Nivel sugerido: {rating.suggested.toFixed(1).replace('.', ',')}</strong>}<p className="mt-1 text-sm text-mute">{rating.count} resultados válidos confirmados · Mínimo 5. Nivel de partida: {rating.base.toFixed(1).replace('.', ',')}.</p></div>
        <p className="mt-2 text-xs text-mute">Usa hasta los 10 resultados más recientes y el nivel de los rivales cuando se conoce. Orienta, no modifica tu categoría.</p>
      </section>
    </div>
    <CompetitionLab items={competitions} setItems={setCompetitions} />
  </div>
}
