import { getPlayerAccount } from './playerAccounts'
export type Sport = 'padel' | 'tenis'

export interface Court { id: string; name: string; sport: Sport; indoor: boolean }

export interface Club {
  id: string
  name: string
  area: string
  x: number // posición en el mapa (0-100)
  y: number
  rating: number
  reviews: number
  distance: number // km
  priceOff: number // €/hora, valle
  pricePeak: number // €/hora, punta (desde 18:00 y fines de semana)
  services: string[]
  hue: [string, string]
  courts: Court[]
}

export interface Player {
  id: string
  name: string
  level: number
  color: string
  wins: number
  losses: number
}

export type BlockKind = 'clase' | 'torneo' | 'mantenimiento'

export interface Booking {
  id: string
  clubId: string
  courtId: string
  date: string // YYYY-MM-DD
  start: number // minutos desde 00:00
  duration: number // minutos
  players: string[]
  open?: { min: number; max: number } // partido abierto
  block?: BlockKind
  price: number
  createdAt: number
  mine?: boolean
}

export interface Result { owner?:string; id: string; date: string; clubId: string; partner: string; rivals: string[]; score: string; won: boolean }

export const OPEN_HOUR = 8
export const CLOSE_HOUR = 23
export const SLOT = 30

const padel = (n: number, indoor: boolean[]): Court[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Pista ${i + 1}`, sport: 'padel' as Sport, indoor: indoor[i] ?? false }))
const tenis = (n: number, indoor = false): Court[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i + 1}`, name: `Tenis ${i + 1}`, sport: 'tenis' as Sport, indoor }))

export const CLUBS: Club[] = [
  {
    id: 'bandeja', name: 'La Bandeja Sport', area: 'Gràcia', x: 47, y: 32, rating: 4.8, reviews: 412, distance: 1.2,
    priceOff: 24, pricePeak: 32, services: ['vestuarios', 'cafeteria', 'tienda', 'parking'], hue: ['#1F4FD1', '#0E1726'],
    courts: padel(5, [true, true, true, false, false]),
  },
  {
    id: 'sarria', name: 'Club de Tennis Sarrià', area: 'Sarrià', x: 22, y: 20, rating: 4.6, reviews: 238, distance: 2.8,
    priceOff: 18, pricePeak: 26, services: ['vestuarios', 'cafeteria', 'escuela'], hue: ['#E8703A', '#7A2E12'],
    courts: [...tenis(3), ...padel(2, [false, false])],
  },
  {
    id: 'poblenou', name: 'Pàdel Indoor Poblenou', area: 'Poblenou', x: 74, y: 60, rating: 4.7, reviews: 301, distance: 3.4,
    priceOff: 22, pricePeak: 30, services: ['vestuarios', 'parking', 'tienda'], hue: ['#0F8A6A', '#073D30'],
    courts: padel(6, [true, true, true, true, true, true]),
  },
  {
    id: 'lescorts', name: 'Les Corts Racket Club', area: 'Les Corts', x: 15, y: 48, rating: 4.4, reviews: 156, distance: 2.1,
    priceOff: 20, pricePeak: 28, services: ['vestuarios', 'escuela', 'cafeteria'], hue: ['#7B3FE4', '#2A1260'],
    courts: [...padel(3, [false, false, false]), ...tenis(2)],
  },
  {
    id: 'horta', name: 'Horta Pàdel Center', area: 'Horta', x: 70, y: 13, rating: 4.9, reviews: 527, distance: 4.0,
    priceOff: 26, pricePeak: 36, services: ['vestuarios', 'cafeteria', 'tienda', 'parking', 'fisio'], hue: ['#C2185B', '#4A0A24'],
    courts: padel(8, [true, true, true, true, false, false, false, false]),
  },
  {
    id: 'eixample', name: 'Urban Padel Eixample', area: 'Eixample', x: 44, y: 58, rating: 4.5, reviews: 189, distance: 2.4,
    priceOff: 25, pricePeak: 34, services: ['vestuarios', 'cafeteria'], hue: ['#1B2638', '#000000'],
    courts: padel(4, [true, true, false, false]),
  },
]

export let ME = 'me'
export const setActivePlayer = (id:string|null) => { ME=id||'me' }

const NAMES = [
  'Lucía Romero', 'Pau Ortega', 'Marta Puig', 'Javier Navarro', 'Carmen Ruiz', 'Jordi Serra', 'Elena Castro', 'Hugo Molina',
  'Sara Delgado', 'Marc Rovira', 'Irene Vidal', 'Sergio Marín', 'Núria Ferrer', 'Adrián Peña', 'Paula Fuentes', 'Oriol Casas',
  'Laura Prieto', 'Iván Lozano', 'Clàudia Soler', 'Marcos Vega', 'Andrea Ibáñez', 'Arnau Font', 'Alba Garrido', 'Laia Batlle',
]
const COLORS = ['#1F4FD1', '#E8703A', '#0F8A6A', '#7B3FE4', '#C2185B', '#0E1726', '#B7791F', '#2B8BB3']

export const PLAYERS: Player[] = [
  { id: ME, name: 'Álex Martín', level: 3.8, color: '#0E1726', wins: 31, losses: 19 },
  ...NAMES.map((name, i) => ({
    id: `u${i}`, name, level: Math.round((2 + ((i * 37) % 45) / 10) * 10) / 10, color: COLORS[i % COLORS.length],
    wins: 10 + ((i * 13) % 40), losses: 6 + ((i * 7) % 25),
  })),
]
export const FRIENDS = ['u0', 'u1', 'u3', 'u5', 'u8', 'u11']

export const player = (id: string):Player => {const predefined=PLAYERS.find(p=>p.id===id);if(predefined)return predefined; const a=getPlayerAccount(id);return {id,name:a?.name||'Jugador',level:a?.level??3,color:'#0E1726',wins:0,losses:0}}
export const club = (id: string) => CLUBS.find((c) => c.id === id)!
export const initials = (name: string) => name.split(' ').map((w) => w[0]).slice(0, 2).join('')

// ---------- utilidades de fecha ----------
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d) }
export const fromIso = (s: string) => new Date(s + 'T12:00:00')
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }

export const isPeak = (date: string, start: number) => { const wd = fromIso(date).getDay(); return wd === 0 || wd === 6 || start >= 18 * 60 }
export const priceFor = (c: Club, date: string, start: number, duration: number) =>
  Math.round(((isPeak(date, start) ? c.pricePeak : c.priceOff) * duration) / 60)

// ---------- generador de datos de ejemplo ----------
function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

export function seed(): Seed {
  const r = rng(20261211)
  const bookings: Booking[] = []
  const base = today()
  const others = PLAYERS.filter((p) => p.id !== 'me').map((p) => p.id)
  const pick = (n: number) => { const a = [...others].sort(() => r() - 0.5); return a.slice(0, n) }
  let n = 0
  for (let d = -1; d < 8; d++) {
    const date = addDays(base, d)
    for (const c of CLUBS) {
      for (const court of c.courts) {
        let t = OPEN_HOUR * 60 + (r() < 0.5 ? 0 : 30)
        while (t < CLOSE_HOUR * 60 - 60) {
          const peak = t >= 17 * 60 && t < 22 * 60
          const fill = (peak ? 0.72 : 0.38) - d * 0.04
          const duration = court.sport === 'padel' ? (r() < 0.7 ? 90 : 60) : 60
          if (t + duration > CLOSE_HOUR * 60) break
          if (r() < fill) {
            const isOpen = d >= 0 && r() < 0.13 && court.sport === 'padel'
            const lvl = Math.round((2.5 + r() * 2.5) * 2) / 2
            bookings.push({
              id: `s${n++}`, clubId: c.id, courtId: court.id, date, start: t, duration,
              players: pick(isOpen ? 1 + Math.floor(r() * 3) : court.sport === 'padel' ? 4 : 2),
              open: isOpen ? { min: lvl - 0.5, max: lvl + 0.5 } : undefined,
              price: priceFor(c, date, t, duration), createdAt: Date.now() - Math.floor(r() * 40 * 3600000),
            })
            t += duration
          } else t += 30
        }
      }
    }
  }
  // un par de reservas propias para que "Mis reservas" no esté vacío
  const mine: Booking[] = [
    { id: 'm1', clubId: 'bandeja', courtId: 'p2', date: addDays(base, 1), start: 19 * 60 + 30, duration: 90, players: ['me', 'u0', 'u1', 'u3'], price: 48, createdAt: Date.now(), mine: true },
    { id: 'm2', clubId: 'poblenou', courtId: 'p4', date: addDays(base, 3), start: 20 * 60, duration: 90, players: ['me', 'u5'], open: { min: 3.5, max: 4.5 }, price: 45, createdAt: Date.now(), mine: true },
  ]
  const clash = (b: Booking, m: Booking) => b.clubId === m.clubId && b.courtId === m.courtId && b.date === m.date && b.start < m.start + m.duration && m.start < b.start + b.duration
  const clean = bookings.filter((b) => !mine.some((m) => clash(b, m)))

  const results: Result[] = [
    { id: 'r1', date: addDays(base, -2), clubId: 'bandeja', partner: 'u0', rivals: ['u4', 'u9'], score: '6-4 6-3', won: true },
    { id: 'r2', date: addDays(base, -5), clubId: 'horta', partner: 'u3', rivals: ['u6', 'u12'], score: '4-6 7-5 6-2', won: true },
    { id: 'r3', date: addDays(base, -8), clubId: 'poblenou', partner: 'u1', rivals: ['u7', 'u14'], score: '3-6 4-6', won: false },
    { id: 'r4', date: addDays(base, -11), clubId: 'bandeja', partner: 'u0', rivals: ['u2', 'u10'], score: '6-2 6-4', won: true },
    { id: 'r5', date: addDays(base, -15), clubId: 'eixample', partner: 'u5', rivals: ['u8', 'u13'], score: '7-6 3-6 4-6', won: false },
  ]
  const all = [...clean, ...mine]

  // ---- torneos ----
  const pairs = (n: number) => { const a = [...others].sort(() => r() - 0.5); return Array.from({ length: n }, (_, i) => [a[(i * 2) % a.length], a[(i * 2 + 1) % a.length]]) }
  const tournaments: Tournament[] = [
    { id: 'navidad', name: 'Americana de Navidad', clubId: 'bandeja', date: addDays(base, 9), start: 17 * 60, format: 'americana', min: 3, max: 4.5, price: 25, spots: 16, status: 'open', pairs: pairs(11), results: {} },
    { id: 'open', name: 'Open Smash Barcelona', clubId: 'horta', date: base, start: 10 * 60, format: 'cuadro', min: 3.5, max: 5.5, price: 30, spots: 8, status: 'live', pairs: pairs(8), results: { r0m0: { winner: 0, score: '6-3 6-4' }, r0m1: { winner: 1, score: '4-6 6-2 10-7' } } },
  ]

  return { bookings: all, results, tournaments }
}

export const overlaps = (a: { start: number; duration: number }, b: { start: number; duration: number }) =>
  a.start < b.start + b.duration && b.start < a.start + a.duration

// ================== novedades ==================
export interface Tournament {
  id: string; name: string; clubId: string; date: string; start: number; format: 'americana' | 'cuadro'
  min: number; max: number; price: number; spots: number; status: 'open' | 'live' | 'done'
  pairs: string[][]; results: Record<string, { winner: 0 | 1; score: string }>
}

export interface Seed { bookings: Booking[]; results: Result[]; tournaments: Tournament[] }

// cuadro de eliminatorias: devuelve las parejas de cada partido por ronda
export function bracket(t: Tournament) {
  const rounds: { a?: string[]; b?: string[]; key: string; res?: { winner: 0 | 1; score: string } }[][] = []
  let prev: (string[] | undefined)[] = t.pairs.slice(0, t.spots)
  let r = 0
  while (prev.length > 1) {
    const round = []
    const next: (string[] | undefined)[] = []
    for (let m = 0; m < prev.length / 2; m++) {
      const key = `r${r}m${m}`
      const res = t.results[key]
      const a = prev[m * 2], b = prev[m * 2 + 1]
      round.push({ a, b, key, res })
      next.push(res && a && b ? (res.winner === 0 ? a : b) : undefined)
    }
    rounds.push(round)
    prev = next
    r++
  }
  const last = rounds[rounds.length - 1]?.[0]
  const champion = last?.res && last.a && last.b ? (last.res.winner === 0 ? last.a : last.b) : undefined
  return { rounds, champion }
}

export const randomScore = () => {
  const sets = [['6-3', '6-4', '6-2', '7-5', '6-1', '7-6'], ['3-6', '4-6', '5-7', '6-7']]
  const a = sets[0][Math.floor(Math.random() * 6)]
  if (Math.random() < 0.65) return `${a} ${sets[0][Math.floor(Math.random() * 6)]}`
  return `${a} ${sets[1][Math.floor(Math.random() * 4)]} ${['10-7', '10-8', '6-3', '6-4'][Math.floor(Math.random() * 4)]}`
}

// contenido del QR de una reserva: lleva los datos para poder validarlo en cualquier dispositivo
export const qrValue = (b: Pick<Booking, 'id' | 'clubId' | 'courtId' | 'date' | 'start' | 'duration'>) =>
  ['SMASH', b.id, b.clubId, b.courtId, b.date, b.start, b.duration].join('|')
export function parseQr(v: string) {
  const p = v.trim().split('|')
  if (p.length !== 7 || p[0] !== 'SMASH') return null
  const [, id, clubId, courtId, date, start, duration] = p
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(+start) || isNaN(+duration)) return null
  return { id, clubId, courtId, date, start: +start, duration: +duration }
}
