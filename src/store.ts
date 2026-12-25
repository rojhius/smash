import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import {
  CLUBS, ME, PLAYERS, addDays, bracket, club as getClub, nowMinutes, overlaps, player, priceFor, randomScore, seed, today,
  type BlockKind, type Booking, type Result, type Tournament,
} from './data'

const KEY = 'smash-demo-v3'

interface State {
  lang: 'es' | 'ca' | 'en'
  seededOn: string
  bookings: Booking[]
  results: Result[]
  tournaments: Tournament[]
  me: { level: number; wins: number; losses: number }
  playerStats?: Record<string,{level:number;wins:number;losses:number}>
  prices: Record<string, { off: number; peak: number }>
  setLang: (l: 'es' | 'ca' | 'en') => void
  book: (b: Omit<Booking, 'id' | 'createdAt' | 'price'>) => Booking | null
  join: (id: string) => void
  cancel: (id: string) => void
  block: (b: { clubId: string; courtId: string; date: string; start: number; duration: number; kind: BlockKind }) => void
  setPrices: (clubId: string, off: number, peak: number) => void
  simulateOne: (clubId: string) => Booking | null
  saveResult: (r: Omit<Result, 'id'>) => number
  registerPair: (tid: string, partner: string) => void
  setWinner: (tid: string, key: string, winner: 0 | 1) => void
  simulateRound: (tid: string) => void
  resetBracket: (tid: string) => void
  reset: () => void
}

const fresh = () => {
  const d = seed()
  const me = player('me')
  return {
    seededOn: today(), ...d,
    me: { level: me.level, wins: me.wins, losses: me.losses },
    prices: Object.fromEntries(CLUBS.map((c) => [c.id, { off: c.priceOff, peak: c.pricePeak }])),
  }
}

const uid = () => Math.random().toString(36).slice(2, 10)

const safeStorage = createJSONStorage(() => {
  try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage } catch {
    const mem: Record<string, string> = {}
    return { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v }, removeItem: (k) => { delete mem[k] } }
  }
})

export const clubPrice = (s: { prices: State['prices'] }, clubId: string, date: string, start: number, duration: number) => {
  const c = getClub(clubId)
  const p = s.prices[clubId] ?? { off: c.priceOff, peak: c.pricePeak }
  return priceFor({ ...c, priceOff: p.off, pricePeak: p.peak }, date, start, duration)
}

export const isFree = (bookings: Booking[], clubId: string, courtId: string, date: string, start: number, duration: number) =>
  !bookings.some((b) => b.clubId === clubId && b.courtId === courtId && b.date === date && overlaps(b, { start, duration }))

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      lang: 'es',
      ...fresh(),
      setLang: (lang) => set({ lang }),
      book: (b) => {
        const s = get()
        if (!isFree(s.bookings, b.clubId, b.courtId, b.date, b.start, b.duration)) return null
        const nb: Booking = { ...b, id: uid(), createdAt: Date.now(), price: clubPrice(s, b.clubId, b.date, b.start, b.duration) }
        set({ bookings: [...s.bookings, nb] })
        return nb
      },
      join: (id) => set((s) => ({ bookings: s.bookings.map((b) => (b.id === id && !b.players.includes(ME) ? { ...b, players: [...b.players, ME], mine: true } : b)) })),
      cancel: (id) => set((s) => ({ bookings: s.bookings.filter((b) => b.id !== id) })),
      block: ({ kind, ...b }) => set((s) => isFree(s.bookings, b.clubId, b.courtId, b.date, b.start, b.duration)
        ? { bookings: [...s.bookings, { ...b, id: uid(), createdAt: Date.now(), players: [], block: kind, price: 0 }] }
        : {}),
      setPrices: (clubId, off, peak) => set((s) => ({ prices: { ...s.prices, [clubId]: { off, peak } } })),
      simulateOne: (clubId) => {
        const s = get()
        const c = getClub(clubId)
        const date = today()
        const from = Math.max(8 * 60, Math.ceil(nowMinutes() / 30) * 30)
        const others = PLAYERS.filter((p) => p.id !== ME)
        for (let tries = 0; tries < 60; tries++) {
          const court = c.courts[Math.floor(Math.random() * c.courts.length)]
          const d = Math.random() < 0.6 ? date : addDays(date, 1)
          const minStart = d === date ? from : 8 * 60
          const slots = Math.floor((23 * 60 - 90 - minStart) / 30)
          if (slots <= 0) continue
          const start = minStart + Math.floor(Math.random() * slots) * 30
          const duration = court.sport === 'padel' ? 90 : 60
          if (!isFree(s.bookings, clubId, court.id, d, start, duration)) continue
          const ps = [...others].sort(() => Math.random() - 0.5).slice(0, court.sport === 'padel' ? 4 : 2).map((p) => p.id)
          return get().book({ clubId, courtId: court.id, date: d, start, duration, players: ps })
        }
        return null
      },
      // guarda el resultado del marcador y ajusta el nivel del jugador
      saveResult: (r) => {
        const s = get()
        const delta = r.won ? 0.06 : -0.04
        const current=ME==='me'?s.me:s.playerStats?.[ME]||player(ME);const level = Math.min(7, Math.max(1, Math.round((current.level + delta) * 100) / 100));const stats={level,wins:current.wins+(r.won?1:0),losses:current.losses+(r.won?0:1)};set({results:[{...r,id:uid(),owner:ME},...s.results],...(ME==='me'?{me:stats}:{playerStats:{...s.playerStats,[ME]:stats}})})
        return delta
      },
      registerPair: (tid, partner) => set((s) => ({ tournaments: s.tournaments.map((t) => (t.id === tid && t.status==='open' && partner!==ME && t.pairs.length < t.spots && !t.pairs.some((p) => p.includes(ME)||p.includes(partner)) ? { ...t, pairs: [...t.pairs, [ME, partner]] } : t)) })),
      setWinner: (tid, key, winner) => set((s) => ({ tournaments: s.tournaments.map((t) => (t.id === tid ? { ...t, results: { ...t.results, [key]: { winner, score: randomScore() } } } : t)) })),
      simulateRound: (tid) => set((s) => ({
        tournaments: s.tournaments.map((t) => {
          if (t.id !== tid) return t
          const round = bracket(t).rounds.find((r) => r.some((m) => m.a && m.b && !m.res))
          if (!round) return t
          const results = { ...t.results }
          for (const m of round) if (m.a && m.b && !m.res) results[m.key] = { winner: Math.random() < 0.5 ? 0 : 1, score: randomScore() }
          return { ...t, results }
        }),
      })),
      resetBracket: (tid) => set((s) => ({ tournaments: s.tournaments.map((t) => (t.id === tid ? { ...t, results: {} } : t)) })),
      reset: () => set(fresh()),
    }),
    {
      name: KEY,
      storage: safeStorage,
      version: 3,
      onRehydrateStorage: () => (state) => {
        if (state && state.seededOn !== today()) {const fixed=fresh();const owned=state.bookings.filter(b=>b.players.some(id=>id.startsWith('acct-')));const kept=fixed.bookings.filter(b=>!owned.some(x=>x.clubId===b.clubId&&x.courtId===b.courtId&&x.date===b.date&&overlaps(x,b)));const registered=state.tournaments.filter(t=>t.pairs.some(pair=>pair.some(id=>id.startsWith('acct-'))));setTimeout(()=>useStore.setState({...fixed,bookings:[...kept,...owned],results:[...state.results.filter(r=>r.owner&&r.owner!=='me'),...fixed.results],tournaments:[...fixed.tournaments.filter(t=>!registered.some(x=>x.id===t.id)),...registered],playerStats:state.playerStats}),0)}
      },
    },
  ),
)

// sincroniza pestañas abiertas en el mismo navegador (vista jugador ↔ vista club)
if (typeof window !== 'undefined') {
  try {
    window.addEventListener('storage', (e) => { if (e.key === KEY) useStore.persist.rehydrate() })
  } catch { /* sin almacenamiento */ }
}

export const useMe = () => {
  const me = useStore((s) => ME==='me'?s.me:s.playerStats?.[ME])
  return { ...player(ME), ...me }
}
