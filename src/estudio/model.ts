import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { addDays, CLUBS, fromIso, ME, overlaps, priceFor, seed, today, type Booking, type Sport } from '../data'

export type Tab = 'reservas' | 'partidos' | 'hoy' | 'resultados' | 'club'
export interface LabBooking extends Booking {
  status?: 'confirmed' | 'cancelled' | 'checked-in' | 'no-show' | 'blocked'
  name?: string
}
export interface LabResult {
  id: string
  date: string
  sport: Sport
  clubId: string
  players: string[]
  score: string
  won: boolean
  confirmed: boolean
}
export interface LabState {
  bookings: LabBooking[]
  selectedId: string | null
  rematch: { sport: Sport; clubId: string; players: string[] } | null
  history: LabResult[]
}
export interface Props {
  state: LabState
  update: (fn: (s: LabState) => LabState) => void
  notify: (message: string) => void
  navigate: (tab: Tab) => void
}
export const STORAGE_PREFIX = 'smash.estudio.v1.'
export const uid = () => typeof globalThis.crypto?.randomUUID === 'function'
  ? globalThis.crypto.randomUUID()
  : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)
export const fmtDate = (d: string) => fromIso(d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
export const money = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(n)
export const active = (b: LabBooking) => b.status !== 'cancelled'
export const available = (bookings: LabBooking[], clubId: string, courtId: string, date: string, start: number, duration: number, ignoreId?: string) =>
  Number.isFinite(start) && Number.isFinite(duration) && duration > 0 && start >= 480 && start + duration <= 1380 &&
  !bookings.some(b => b.id !== ignoreId && active(b) && b.clubId === clubId && b.courtId === courtId && b.date === date && overlaps(b, { start, duration }))
export const appointment = (s: LabState) => s.bookings.find(b => b.id === s.selectedId && b.mine && !b.block && active(b))
  ?? s.bookings.find(b => b.mine && !b.block && active(b) && b.date >= today())

export function createLabState(): LabState {
  const snapshot = seed()
  const date = addDays(today(), 2)
  const club = CLUBS.find(c => c.id === 'bandeja')!
  const outdoor: LabBooking = { id: 'm3', clubId: club.id, courtId: 'p4', date, start: 1080, duration: 90, players: [ME, 'u0', 'u1', 'u3'], price: priceFor(club, date, 1080, 90), createdAt: Date.now(), mine: true, status: 'confirmed', name: 'Partido al aire libre' }
  const fixtures = snapshot.bookings
    .filter(b => !(b.clubId === outdoor.clubId && b.courtId === outdoor.courtId && b.date === outdoor.date && overlaps(b, outdoor)))
    .map(b => b.id === 'm1'
      ? { ...b, players: [ME, 'u0', 'u1'], status: 'confirmed' as const, name: 'Pádel con amigos' }
      : b)
  const past = fixtures.filter(b => b.date === addDays(today(), -1) && b.clubId === club.id).slice(0, 8)
  const statusById = new Map(past.map((b, i) => [b.id, i % 4 === 3 ? 'cancelled' : i % 4 === 2 ? 'no-show' : 'checked-in'] as const))
  return {
    bookings: [...fixtures.map(b => ({ ...b, status: statusById.get(b.id) ?? ('status' in b ? b.status : 'confirmed') })), outdoor],
    selectedId: 'm1',
    rematch: null,
    history: snapshot.results.map(r => ({ id: r.id, date: r.date, sport: 'padel', clubId: r.clubId, score: r.score, players: [ME, r.partner, ...r.rivals], won: r.won, confirmed: true })),
  }
}
export function useLocal<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const full = STORAGE_PREFIX + key
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(full)
      if (raw !== null) return JSON.parse(raw) as T
    } catch { /* el modo privado puede bloquear almacenamiento */ }
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  useEffect(() => { try { localStorage.setItem(full, JSON.stringify(value)) } catch { /* almacenamiento no disponible */ } }, [full, value])
  return [value, setValue]
}
export function resetLab() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key)
    }
  } catch { /* almacenamiento no disponible */ }
}
