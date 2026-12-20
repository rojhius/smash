import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { CalendarClock, CalendarPlus, Check, Clipboard, MapPin, RotateCcw, UserPlus, Users } from 'lucide-react'

import { addDays, CLUBS, hhmm, ME, nowMinutes, player, priceFor, today } from '../data'
import { active as isActive, available, useLocal, type LabBooking, type Props } from './model'

type Person = { id: string; name: string; level: number }
type OpenMatch = { id: string; sport: 'Pádel' | 'Tenis'; court: string; time: string; date: string; km: number; min: number; max: number; roster: Person[]; capacity: number }
type Invite = { match: OpenMatch; ref: string }
type Group = { id: string; name: string; people: Person[] }
type Ballot = { ref: string; dates: string[] }
type GroupState = { ballot?: Ballot; substitutes: Person[]; offered: string | null; votes: Record<string, string[]>; groups: Group[]; invite: Invite | null }
const people = [ME, 'u0', 'u1', 'u3', 'u4', 'u5', 'u6', 'u7'].map(player)
const seedRoster = [ME,'u0','u1']
const votePeople = [people[0], people[1], people[2], people[3]]
const fmtDate = (input: number | string) => new Date((typeof input === 'number' ? addDays(today(), input) : input) + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
const voteOptions = [{ id: 'a', offset: 1, time: '18:30' }, { id: 'b', offset: 2, time: '19:30' }, { id: 'c', offset: 3, time: '20:00' }]
const seeds: GroupState = {
  substitutes: [people[3], people[4]], offered: null,
  votes: { [people[1].name]: ['a', 'b'], [people[2].name]: ['a'], [people[3].name]: ['b', 'c'] },
  groups: [{ id: 'tarde', name: 'Los de la tarde', people: people.slice(0, 4) }],
  invite: null,
}
const norm = (s: string) => s.trim().normalize('NFC').toLocaleLowerCase('es-ES')
const shortId = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')
const isRef = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]{8}$/.test(s)
const asDate = (m: OpenMatch) => `${fmtDate(m.date)} · ${m.time}`
const byBooking = (b: LabBooking, fallbackRange = [2.5, 6.5]): OpenMatch => {
  const c = CLUBS.find(x => x.id === b.clubId)!
  const court = c.courts.find(x => x.id === b.courtId)!
  return { id: b.id, sport: court.sport === 'padel' ? 'Pádel' : 'Tenis', court: `${c.name} · ${court.name}`, time: hhmm(b.start), date: b.date, km: c.distance, min: b.open?.min ?? fallbackRange[0], max: b.open?.max ?? fallbackRange[1], roster: b.players.flatMap(id => player(id) || []), capacity: court.sport === 'padel' ? 4 : 2 }
}
const labelLevel = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
function getIncoming(): Invite | null {
  const p = new URLSearchParams(location.search).get('smashInv') || ''
  const [ref, id, clubId, courtId, date, time, extra] = p.split('.')
  const c = CLUBS.find(x => x.id === clubId)
  if (extra || !isRef(ref) || !/^[\w-]{1,48}$/.test(id || '') || !c?.courts.some(x => x.id === courtId) || !/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Number.isFinite(Date.parse(date)) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return null
  const [h,m] = time.split(':').map(Number)
  return { ref, match: byBooking({ id, clubId, courtId, date, start: h*60+m, duration: 90, players: [], price: 0, createdAt: 0 }) }
}
function getIncomingBallot(): Ballot | null {
  const tokens = (new URLSearchParams(location.search).get('smashBallot') || '').split('.')
  const [ref, ...dates] = tokens
  return isRef(ref) && dates.length === 3 && dates.every(value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))) ? { ref, dates } : null
}
function protocolLink(key: string, value: string) {
  const u = new URL(location.href)
  u.searchParams.delete('smashInv')
  u.searchParams.delete('smashBallot')
  u.searchParams.set(key, value)
  u.hash = '/estudio/partidos'
  return u.href
}
function responseCode(invite: Invite, id: string) { return `SMASH-${invite.ref}-${id}` }
function readResponse(value: string, invite: Invite): Person | null {
  const [prefix, ref, id, extra] = value.trim().split('-')
  return prefix === 'SMASH' && ref === invite.ref && !extra
    ? people.find(p => p.id === id && id !== ME) || null : null
}
function allPairs(players: Person[]) {
  if (players.length !== 4) return []
  return [1, 2, 3].map((x) => {
    const a = [players[0], players[x]], b = players.filter((_, n) => n !== 0 && n !== x)
    return { a, b, delta: Math.round(Math.abs(a[0].level + a[1].level - b[0].level - b[1].level) * 10) / 10 }
  }).sort((a, b) => a.delta - b.delta)
}
const formClass = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink'
function Card({ num, title, lead, children }: { num: string; title: string; lead: string; children: ReactNode }) {
  return <section className="card scroll-mt-24 p-5 sm:p-6" id={`smash-f${num}`} aria-labelledby={`smash-f${num}-heading`}>
    <div className="flex items-start gap-3">
      <div className="min-w-0"><h2 className="text-xl font-extrabold" id={`smash-f${num}-heading`}>{title}</h2><p className="mt-1 text-sm text-mute">{lead}</p></div>
    </div>
    <div className="mt-4">{children}</div>
  </section>
}
function People({ items }: { items: Person[] }) {
  return <ul className="flex flex-wrap gap-2" aria-label="Jugadores confirmados">
    {items.map(({ name, level }) => <li key={name} className="rounded-full bg-paper px-3 py-1 text-sm font-medium">{name} <span className="text-xs text-mute">· {labelLevel(level)}</span></li>)}
  </ul>
}
async function clipboard(value: string, setFeedback: (s: string) => void, success: string) {
  try { await navigator.clipboard.writeText(value); setFeedback(success) }
  catch { setFeedback('No se pudo copiar. Mantén pulsado el campo y copia su contenido.') }
}
export function GroupsLab({ state, update: updateLab, notify, navigate }: Props) {
  const [data, setData] = useLocal('partidos', seeds)
  const [incoming] = useState(getIncoming)
  const [remoteBallot] = useState(getIncomingBallot)
  const [remoteVoter, setRemoteVoter] = useState('')
  const [remoteSlots, setRemoteSlots] = useState<string[]>([])
  const [ballotResponse, setBallotResponse] = useState('')
  const [voteEntry, setVoteEntry] = useState('')
  const [alias, setAlias] = useState('')
  const [answer, setAnswer] = useState('')
  const [codeEntry, setCodeEntry] = useState('')
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({})
  const [selectedMatch, setSelectedMatch] = useState('m1')
  const [voter, setVoter] = useState(votePeople[0].name)
  const [sport, setSport] = useState('all')
  const [daypart, setDaypart] = useState('all')
  const [level, setLevel] = useState('3.8')
  const [radius, setRadius] = useState('5')
  const [groupName, setGroupName] = useState('')
  const [groupPeople, setGroupPeople] = useState<string[]>([people[0].name])
  const [editing, setEditing] = useState('')
  const [rebuiltGroup, setRebuiltGroup] = useState<Group | null>(null)
  const [pairingGroup, setPairingGroup] = useState('')
  const [pairChoice, setPairChoice] = useState(0)
  const update = (patch: Partial<GroupState>) => setData(previous => ({ ...previous, ...patch }))
  const msg = (slot: string, s: string) => setFeedbacks(previous => ({ ...previous, [slot]: s }))
  const status = (slot: string) => <p role="status" className="mt-2 text-sm font-medium text-court">{feedbacks[slot]}</p>
  const primary = state.bookings.find(b => b.id === 'm1')
  const primaryMatch = primary ? byBooking(primary) : undefined
  const primaryRoster = primaryMatch?.roster || []
  const primaryHasOpen = Boolean(primary && isActive(primary) && primary.date >= today() && primaryRoster.length < 4)
  const eligibleSubs = data.substitutes.filter(p => !primaryRoster.some(q => q.id === p.id))
  const primarySub = eligibleSubs.find(p => p.name === data.offered)
  const assignPlayer = (id: string, person: Person) => updateLab(previous => ({
    ...previous, selectedId: id,
    bookings: previous.bookings.map(b => b.id === id && isActive(b) && b.players.length < byBooking(b).capacity && !b.players.includes(person.id)
      ? { ...b, players: [...b.players, person.id], ...(person.id === ME ? { mine: true } : {}) } : b),
  }))
  const inviteBooking = state.bookings.find(b => b.id === data.invite?.match.id && isActive(b))
  const inviteURL = data.invite && inviteBooking && data.invite.match.date === inviteBooking.date && data.invite.match.time === hhmm(inviteBooking.start)
    ? protocolLink('smashInv', [data.invite.ref, inviteBooking.id, inviteBooking.clubId, inviteBooking.courtId, inviteBooking.date, hhmm(inviteBooking.start)].join('.')) : ''
  const ballotURL = data.ballot ? protocolLink('smashBallot', [data.ballot.ref, ...data.ballot.dates].join('.')) : ''
  const incomingMatch = incoming?.match
  const inFuture = (b: LabBooking) => b.date > today() || b.date === today() && b.start > nowMinutes()
  const opened = state.bookings.filter(b => b.open && isActive(b) && !b.block && inFuture(b))
  const tennisClub = CLUBS.find(c => c.id === 'sarria')!
  const tennisWindow = [2, 3, 4, 5, 6, 7].flatMap(offset => {
    const date=addDays(today(), offset)
    return tennisClub.courts.filter(c => c.sport === 'tenis').map(court => ({ date, court }))
  }).find(({date, court}) => Array.from({length: 29}, (_, i) => 480 + i * 30).some(t => available(state.bookings, tennisClub.id, court.id, date, t, 60)))
  const tennisHour = tennisWindow && [1080, 1050, 1110, 1020, 1140, ...Array.from({length: 29}, (_, i) => 480 + i * 30)].find(t => available(state.bookings, tennisClub.id, tennisWindow.court.id, tennisWindow.date, t, 60))
  const trialTennis: LabBooking | undefined = !tennisWindow || tennisHour == null || state.bookings.some(b => b.id === 'studio-open-tennis') ? undefined : {
    id: 'studio-open-tennis', clubId: tennisClub.id, courtId: tennisWindow.court.id, date: tennisWindow.date, start: tennisHour, duration: 60,
    price: priceFor(tennisClub, tennisWindow.date, tennisHour, 60), players: ['u7'], createdAt: 0, open: { min: 2, max: 5 }, status: 'confirmed',
  }
  const matchPool = [...opened.map(b => byBooking(b)), ...(trialTennis ? [byBooking(trialTennis)] : [])]
  const active = matchPool.find(m => m.id === selectedMatch) || primaryMatch
  const liveRoster = active?.roster || []
  const filters = matchPool.filter(m => {
    const l = Number(level)
    return (m.roster.length < m.capacity || m.roster.some(p => p.id === ME))
      && (sport === 'all' || m.sport === sport)
      && (level === 'all' || (l >= m.min && l <= m.max))
      && (daypart === 'all' || (daypart === 'morning' ? m.time < '13:00' : m.time >= '13:00'))
      && m.km <= Number(radius)
  }).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)).slice(0, 12)
  const votes = voteOptions.map((o, i) => ({ ...o, date: data.ballot?.dates[i] ?? addDays(today(), o.offset), count: votePeople.filter(p => data.votes[p.name]?.includes(o.id)).length }))
  const top = Math.max(...votes.map(o => o.count))
  const winning = top ? votes.filter(o => o.count === top) : []
  const pairPeople = (pairingGroup ? data.groups.find(g => g.id === pairingGroup)?.people : primaryRoster) || []
  const rankedPairs = allPairs(pairPeople)
  const pair = rankedPairs[pairChoice] || rankedPairs[0]

  function formResponse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (incoming && people.some(p => p.id === alias && p.id !== ME)) {
      setAnswer(responseCode(incoming, alias)); msg('recipient', 'Código listo. Envíalo tú a quien organizó el partido para que lo importe.')
    } else msg('recipient', 'Elige un jugador de muestra.')
  }
  function importReply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!data.invite || !inviteBooking || !inviteURL) return
    const person = readResponse(codeEntry, data.invite)
    if (!person) return msg('invite', 'El código no pertenece a esta invitación o no tiene un formato válido.')
    if (inviteBooking.players.includes(person.id)) return msg('invite', 'Esta persona ya figura en el partido.')
    if (!primaryHasOpen) return msg('invite', 'La pista ya no tiene plazas.')
    assignPlayer(inviteBooking.id, person)
    update({ offered: null })
    setCodeEntry('')
    msg('invite', `${person.name} ha confirmado en tu copia de prueba.`)
  }
  function editGroup(g?: Group) {
    setEditing(g?.id || '')
    setGroupName(g?.name || '')
    setGroupPeople(g?.people.map(p => p.name) || [people[0].name])
  }
  function saveGroup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const name = groupName.trim()
    if (name.length < 2 || groupPeople.length < 2 || groupPeople.length > 4) return msg('group', 'Ponle nombre y elige entre dos y cuatro personas.')
    if (data.groups.some(g => g.id !== editing && norm(g.name) === norm(name))) return msg('group', 'Ya tienes un grupo con ese nombre.')
    const entry = { id: editing || shortId(), name, people: people.filter(p => groupPeople.includes(p.name)) }
    update({ groups: editing ? data.groups.map(g => g.id === editing ? entry : g) : [...data.groups, entry] })
    editGroup()
    msg('group', `Grupo «${name}» guardado en este navegador.`)
  }

  return <div className="grid gap-4 xl:grid-cols-2">
    {incoming && incomingMatch && <section className="card border-court/30 bg-court-soft p-5 xl:col-span-2" aria-labelledby="smash-incoming">
      <h2 className="text-xl font-extrabold" id="smash-incoming">Te han invitado a un partido de prueba</h2>
      <p className="mt-1 flex items-center gap-2 text-sm font-medium"><MapPin size={16}/> {incomingMatch.court} · {asDate(incomingMatch)}</p>
      <p className="mb-3 text-sm text-mute">{incomingMatch.sport} · Nivel {labelLevel(incomingMatch.min)}–{labelLevel(incomingMatch.max)}. No reserva pista ni notifica automáticamente.</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={formResponse}>
        <label className="w-full max-w-xs text-sm font-medium">Tu jugador de prueba<select className={formClass} value={alias} onChange={e => setAlias(e.target.value)} required><option value="">Elige una persona de muestra</option>{people.filter(p => p.id !== ME).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <button className="btn-primary min-h-11" type="submit">Generar confirmación</button>
      </form>
      {answer && <div className="mt-2 flex flex-wrap items-end gap-2"><label className="w-full max-w-xs text-sm font-medium">Código de respuesta<input className={formClass} readOnly value={answer} /></label><button className="btn-ghost min-h-11" onClick={() => void clipboard(answer, s => msg('recipient', s), 'Código copiado. Compártelo con quien organizó.')}>Copiar código</button></div>}
      {status('recipient')}
    </section>}
    {remoteBallot && <section className="card border-court/30 bg-court-soft p-5 xl:col-span-2" aria-labelledby="smash-ballot">
      <h2 className="text-xl font-extrabold" id="smash-ballot">Te han pedido elegir horario</h2>
      <p className="mt-1 text-sm text-mute">Votación de prueba. Devuelve el código al organizador para que cuente tus opciones.</p>
      <form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); if (!remoteVoter || !remoteSlots.length) return msg('remotevote', 'Elige un jugador y al menos una hora.'); setBallotResponse(`VOTO-${remoteBallot.ref}-${remoteVoter}-${[...remoteSlots].sort().join('')}`); msg('remotevote', 'Código listo. No se ha enviado automáticamente.') }}>
        <label className="block max-w-xs text-sm font-medium">Jugador de muestra<select className={formClass} value={remoteVoter} onChange={e => setRemoteVoter(e.target.value)} required><option value="">Elige una persona</option>{votePeople.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <fieldset className="flex flex-wrap gap-2"><legend className="mb-1 text-sm font-medium">Horas que te van bien</legend>{voteOptions.map((o, i) => <label key={o.id} className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm"><input type="checkbox" className="accent-court" checked={remoteSlots.includes(o.id)} onChange={e => setRemoteSlots(e.target.checked ? [...remoteSlots, o.id] : remoteSlots.filter(id => id !== o.id))} />{fmtDate(remoteBallot.dates[i])} · {o.time}</label>)}</fieldset>
        <button className="btn-primary min-h-11" type="submit">Generar código de voto</button>
      </form>
      {ballotResponse && <div className="mt-2 flex flex-wrap items-end gap-2"><label className="w-full max-w-xs text-sm font-medium">Tu voto<input className={formClass} readOnly value={ballotResponse} /></label><button className="btn-ghost min-h-11" onClick={() => void clipboard(ballotResponse, x => msg('remotevote', x), 'Código copiado.')}>Copiar voto</button></div>}
      {status('remotevote')}
    </section>}
    <Card num="07" title="Nos falta uno" lead="Comparte el último hueco sin pasar la hora y el club por separado.">
      <div className="mb-3 rounded-xl bg-paper p-3"><strong>{primaryMatch?.court || 'Reserva de demostración'}</strong><p className="mb-2 text-sm text-mute">{primaryMatch ? asDate(primaryMatch) : 'Sin reserva'} · Pádel</p><People items={primaryRoster} /></div>
      <button className="btn-ball min-h-11" disabled={!primaryHasOpen} onClick={() => { if (!primaryMatch) return; update({ invite: { match: primaryMatch, ref: shortId() } }); msg('invite', 'Invitación lista. Solo la compartes si copias o envías tú el enlace.') }}><UserPlus size={18}/>{primaryHasOpen ? 'Crear invitación de prueba' : 'Partido completo'}</button>
      {inviteURL && <div className="mt-3 space-y-3">
        <div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm font-medium">Enlace de invitación<input className={formClass} value={inviteURL} readOnly /></label><button className="btn-ghost min-h-11" onClick={() => void clipboard(inviteURL, s => msg('invite', s), 'Enlace copiado. Puedes abrirlo en otro navegador de prueba.')}><Clipboard size={16}/>Copiar enlace</button></div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={importReply}><label className="min-w-0 flex-1 text-sm font-medium">Código que te devuelve la otra persona<input placeholder="SMASH-…" className={formClass} value={codeEntry} onChange={e => setCodeEntry(e.target.value)} maxLength={120} required /></label><button className="btn-primary min-h-11" type="submit">Confirmar plaza</button></form>
        <p className="text-xs text-mute">La confirmación se importa manualmente. No hay sincronización entre móviles ni reservas reales.</p>
      </div>}
      {status('invite')}
    </Card>
    <Card num="08" title="Suplentes" lead="Simula una baja y prueba el orden de los avisos antes de dar una plaza.">
      <People items={primaryRoster} />
      <ul role="list" className="mt-3 space-y-1">{data.substitutes.map((p) => <li key={p.name} className="flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-sm"><span>{p.name}</span><span className="text-mute">{p.name === primarySub?.name ? 'Respuesta pendiente' : eligibleSubs.includes(p) ? 'En espera' : 'Ya está en el partido'}</span></li>)}</ul>
      {!data.substitutes.length && <p className="mt-3 text-sm text-mute">No quedan suplentes en la cola.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost min-h-11" disabled={!primary || !isActive(primary) || !primary.players.includes('u1')} onClick={() => { updateLab(p => ({ ...p, bookings: p.bookings.map(b => b.id === 'm1' ? { ...b, players: b.players.filter(x => x !== 'u1') } : b) })); msg('sub', 'Baja simulada: se ha liberado una plaza.') }}>Simular baja</button>
        <button className="btn-primary min-h-11" disabled={!primaryHasOpen || !eligibleSubs.length || !!primarySub} onClick={() => { update({ offered: eligibleSubs[0].name }); msg('sub', `Aviso simulado a ${eligibleSubs[0].name}. No se ha enviado nada.`) }}>Simular aviso</button>
      </div>
      {primarySub && <div className="mt-2 flex flex-wrap gap-2">
        <button className="btn-ball min-h-11" disabled={!primaryHasOpen} onClick={() => { if (!primary) return; assignPlayer(primary.id, primarySub); update({ substitutes: data.substitutes.filter(p => p.name !== primarySub.name), offered: null }); msg('sub', `${primarySub.name} ha aceptado en la simulación.`) }}>Simular aceptación</button>
        <button className="btn-ghost min-h-11" onClick={() => { update({ substitutes: data.substitutes.filter(p => p.name !== primarySub.name), offered: null }); msg('sub', `${primarySub.name} ha rechazado. Puedes avisar a la siguiente persona.`) }}>Simular rechazo</button>
      </div>}
      <button aria-label="Restablecer partido y cola de suplentes" className="mt-2 flex min-h-11 items-center gap-1 text-sm font-semibold text-court" onClick={() => { updateLab(p => ({ ...p, bookings: p.bookings.map(b => b.id === 'm1' ? { ...b, players: seedRoster } : b) })); update({ substitutes: seeds.substitutes, offered: null, invite: null }); msg('sub', 'Partido y cola de suplentes restablecidos.') }}><RotateCcw size={14}/> Restablecer prueba</button>
      {status('sub')}
    </Card>
    <Card num="09" title="Votación de horarios" lead="Prueba con distintos jugadores para encontrar el hueco que reúne a más gente.">
      <label className="block text-sm font-medium">Simular voto de <select className={formClass} value={voter} onChange={e => setVoter(e.target.value)}>{votePeople.map(p => <option key={p.name}>{p.name}</option>)}</select></label>
      <fieldset className="mt-3 space-y-2"><legend className="mb-2 text-sm font-semibold">¿Cuándo puedes jugar?</legend>
        {votes.map(o => <label key={o.id} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm ${winning.some(w => w.id === o.id) ? 'border-ball-dark bg-ball-soft' : 'border-line bg-paper'}`}>
          <input type="checkbox" className="h-4 w-4 accent-court" checked={data.votes[voter]?.includes(o.id) || false} onChange={e => { const before = data.votes[voter] || []; update({ votes: { ...data.votes, [voter]: e.target.checked ? [...before, o.id] : before.filter(x => x !== o.id) } }) }} />
          <span className="flex-1">{fmtDate(o.date)} · {o.time}</span> <span className="font-semibold">{o.count}/{votePeople.length}</span>
        </label>)}
      </fieldset>
      <p aria-live="polite" className="mt-3 rounded-xl bg-ink px-3 py-2 text-sm text-white">{!winning.length ? 'Sin votos todavía.' : winning.length > 1 ? `Empate entre ${winning.length} opciones con ${top} votos.` : `Mejor horario: ${fmtDate(winning[0].date)} a las ${winning[0].time} (${top} votos).`}</p>
      <div className="mt-3">
        {!ballotURL ? <button className="btn-ghost min-h-11" onClick={() => { update({ ballot: { ref: shortId(), dates: voteOptions.map(o => addDays(today(), o.offset)) } }); msg('vote', 'Enlace listo para compartir. No se ha enviado nada.') }}>Preparar enlace de votación</button> : <div className="space-y-2">
          <div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm font-medium">Enlace de votación<input className={formClass} value={ballotURL} readOnly /></label><button className="btn-ghost min-h-11" onClick={() => void clipboard(ballotURL, x => msg('vote', x), 'Enlace de votación copiado.')}>Copiar enlace</button></div>
          <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
            e.preventDefault()
            const [mark, ref, id, options, extra] = voteEntry.trim().split('-')
            const person = votePeople.find(p => p.id === id)
            if (extra || mark !== 'VOTO' || ref !== data.ballot?.ref || !person || !/^[abc]{1,3}$/.test(options || '')) return msg('vote', 'No es un código de esta votación.')
            update({ votes: { ...data.votes, [person.name]: [...new Set(options.split(''))] } }); setVoteEntry(''); msg('vote', `Voto de ${person.name} contado. Si ya había votado, sustituye al anterior.`)
          }}><label className="min-w-0 flex-1 text-sm font-medium">Código de voto recibido<input className={formClass} placeholder="VOTO-…" maxLength={30} value={voteEntry} onChange={e => setVoteEntry(e.target.value)} required /></label><button className="btn-primary min-h-11" type="submit">Añadir voto</button></form>
        </div>}
      </div>
      {status('vote')}
    </Card>
    <Card num="10" title="Partidos abiertos por nivel" lead="Encuentra por deporte, horario y distancia un partido que puedas jugar.">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-medium">Deporte<select value={sport} onChange={e => setSport(e.target.value)} className={formClass}><option value="all">Todos</option><option>Pádel</option><option>Tenis</option></select></label>
        <label className="text-sm font-medium">Nivel<select value={level} onChange={e => setLevel(e.target.value)} className={formClass}><option value="all">Cualquiera</option>{['2', '2.5', '3.2', '3.8', '4', '4.5', '5', '6'].map(x => <option key={x} value={x}>{labelLevel(Number(x))}</option>)}</select></label>
        <label className="text-sm font-medium">Horario<select value={daypart} onChange={e => setDaypart(e.target.value)} className={formClass}><option value="all">Todo el día</option><option value="morning">Mañana</option><option value="afternoon">Tarde</option></select></label>
        <label className="text-sm font-medium">Distancia de ejemplo<select value={radius} onChange={e => setRadius(e.target.value)} className={formClass}><option value="5">Hasta 5 km</option><option value="10">Hasta 10 km</option><option value="15">Hasta 15 km</option></select></label>
      </div>
      <ul className="mt-3 space-y-2" aria-label="Partidos que encajan">{filters.map(m => {
        const joined = m.roster.some(p => p.id === ME)
        return <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm"><div><strong>{m.court}</strong><p className="text-xs text-mute">{asDate(m)} · {m.sport} · {labelLevel(m.min)}–{labelLevel(m.max)} · {m.km.toLocaleString('es-ES')} km</p></div>
          <button className="btn-ghost" onClick={() => {
            setSelectedMatch(m.id)
            if (joined) { updateLab(previous => ({ ...previous, bookings: previous.bookings.map(b => b.id === m.id ? { ...b, players: b.players.filter(id => id !== ME), mine: false } : b) })); msg('open', 'Has salido del partido de prueba.'); return }
            if (m.id === trialTennis?.id) { updateLab(previous => available(previous.bookings, trialTennis.clubId, trialTennis.courtId, trialTennis.date, trialTennis.start, trialTennis.duration) ? ({ ...previous, selectedId: m.id, bookings: [...previous.bookings, { ...trialTennis, players: [...trialTennis.players, ME], mine: true, createdAt: Date.now() }] }) : previous); }
            else assignPlayer(m.id, people[0])
            msg('open', 'Plaza de prueba confirmada en este navegador. Aparece en «Hoy juego».')
          }}>{joined ? 'Dejar prueba' : 'Unirme (prueba)'}</button></li>
      })}</ul>
      {!filters.length && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-mute">Ningún partido con estos filtros. Prueba otro nivel, horario o distancia.</p>}
      {active && <div className="mt-3 rounded-xl bg-court-soft p-3"><p className="mb-2 text-sm font-semibold">{active.court} · {active.capacity - liveRoster.length} plazas disponibles</p><People items={liveRoster} /></div>}
      {status('open')}
    </Card>
    <Card num="11" title="Tu grupo habitual" lead="Guarda tu gente habitual y prepara otro partido con el mismo grupo.">
      <ul className="space-y-2">{data.groups.map(g => <li key={g.id} className="rounded-xl border border-line p-3"><strong className="text-sm">{g.name}</strong><div className="my-2"><People items={g.people} /></div><div className="flex flex-wrap gap-2">
        <button className="btn-ball" onClick={() => { setRebuiltGroup(g); setPairingGroup(g.id); setPairChoice(0); updateLab(p => ({ ...p, rematch: { sport: 'padel', clubId: primary?.clubId || 'bandeja', players: g.people.map(q => q.id) } })); navigate('reservas'); notify('Borrador preparado con el mismo grupo, sin reservar pista.') }}><CalendarPlus size={16}/>Repetir grupo</button>
        <button className="btn-ghost" onClick={() => editGroup(g)}>Editar</button>
        <button className="btn-ghost" onClick={() => { update({ groups: data.groups.filter(x => x.id !== g.id) }); if (pairingGroup === g.id) setPairingGroup(''); if (editing === g.id) editGroup(); if (rebuiltGroup?.id === g.id) setRebuiltGroup(null); msg('group', 'Grupo eliminado de este navegador.') }}>Quitar</button>
      </div></li>)}</ul>
      {rebuiltGroup && <div className="mt-3 rounded-xl bg-ball-soft p-3 text-sm"><strong>Borrador: {rebuiltGroup.name}</strong><p className="mb-2">Siguiente encuentro con {rebuiltGroup.people.length} jugadores; no ocupa pista.</p><People items={rebuiltGroup.people} /></div>}
      <form className="mt-4" onSubmit={saveGroup}>
        <label className="block text-sm font-medium">{editing ? 'Editar nombre' : 'Nombre del nuevo grupo'}<input className={formClass} maxLength={35} value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Ej. Los del viernes" required /></label>
        <fieldset className="my-3 flex flex-wrap gap-2"><legend className="mb-2 text-sm font-medium">Personas ({groupPeople.length}/4)</legend>{people.map(p => <label className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-paper px-2 text-sm" key={p.name}><input type="checkbox" className="accent-court" checked={groupPeople.includes(p.name)} disabled={p.id === ME || (groupPeople.length === 4 && !groupPeople.includes(p.name))} onChange={e => setGroupPeople(e.target.checked ? [...groupPeople, p.name] : groupPeople.filter(n => n !== p.name))} />{p.name}</label>)}</fieldset>
        <button className="btn-primary min-h-11" type="submit">{editing ? 'Guardar cambios' : 'Guardar grupo'}</button> {editing && <button className="btn-ghost min-h-11" type="button" onClick={() => editGroup()}>Cancelar edición</button>}
      </form>
      {status('group')}
    </Card>
    <Card num="12" title="Parejas equilibradas" lead="Compara los tres cruces posibles: cuanto menor sea la diferencia de nivel, más igualado sobre el papel.">
      <label className="text-sm font-medium">Equipo de cuatro<select className={formClass} value={pairingGroup} onChange={e => { setPairingGroup(e.target.value); setPairChoice(0) }}><option value="">Partido de prueba · {primaryRoster.length}/4</option>{data.groups.map(g => <option key={g.id} value={g.id}>{g.name} · {g.people.length}/4</option>)}</select></label>
      {!pair && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-mute">Hace falta confirmar a cuatro jugadores. Prueba con «Los de la tarde» o completa la invitación.</p>}
      {pair && <div className="mt-3">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-ink p-3 text-white">
          {[pair.a, pair.b].map((team, idx) => <div key={idx} className="min-w-0"><p className="font-semibold text-ball">Pareja {idx + 1}</p>{team.map(p => <p key={p.name} className="break-words text-sm">{p.name} · {labelLevel(p.level)}</p>)}</div>)}
        </div>
        <p className="mt-2 text-sm font-semibold">Diferencia entre las sumas de nivel: {labelLevel(pair.delta)} {pairChoice === 0 ? '· sugerida' : ''}</p>
        <div className="mt-2 flex flex-wrap gap-2" aria-label="Cruces de parejas">{rankedPairs.map((p, i) => <button key={i} className={`chip min-h-11 ${pairChoice === i ? 'chip-on' : ''}`} aria-pressed={pairChoice === i} onClick={() => setPairChoice(i)}>{i === 0 ? <Check size={14}/> : <Users size={14}/>} {i === 0 ? 'Sugerida' : 'Alternativa'} · {labelLevel(p.delta)}</button>)}</div>
      </div>}
      <p className="mt-3 flex items-center gap-2 text-xs text-mute"><CalendarClock size={14}/> Es una sugerencia. No modifica la reserva, los niveles ni la pista.</p>
    </Card>
  </div>
}
export default GroupsLab
