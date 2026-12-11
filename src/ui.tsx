import coverUrl from './assets/cover.jpg'
import iconUrl from './assets/icon.jpg'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import QRCode from 'qrcode'
import { Maximize2, Minimize2, X } from 'lucide-react'
import { addDays, fromIso, initials, player, today } from './data'
import { useT } from './i18n'
import { useStore } from './store'

// ---------- router por hash ----------
export function useRoute() {
  const get = () => window.location.hash.replace(/^#/, '') || '/'
  const [route, setRoute] = useState(get)
  useEffect(() => {
    const on = () => { setRoute(get()); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
export const go = (path: string) => { window.location.hash = path }

// ---------- logo ----------
export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-extrabold italic tracking-tight ${dark ? 'text-white' : 'text-ink'}`}>
      <img src={iconUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
      Smash
    </span>
  )
}

// ---------- avatar ----------
export function Avatar({ id, size = 32, ring = false }: { id: string; size?: number; ring?: boolean }) {
  const p = player(id)
  return (
    <span
      title={p.name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${ring ? 'ring-2 ring-white' : ''}`}
      style={{ width: size, height: size, background: p.color, fontSize: size * 0.38 }}
    >
      {initials(p.name)}
    </span>
  )
}
export function EmptySeat({ size = 32 }: { size?: number }) {
  return <span className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-mute/40 bg-white text-mute ring-2 ring-white" style={{ width: size, height: size, fontSize: size * 0.45 }}>+</span>
}

// ---------- fechas ----------
export function useDateLabel() {
  const t = useT()
  return (d: string, long = false) => {
    if (d === today()) return t.todayW
    if (d === addDays(today(), 1)) return t.tomorrow
    const x = fromIso(d)
    return long ? `${t.days[x.getDay()]} ${x.getDate()} ${t.months[x.getMonth()]}` : `${t.days[x.getDay()]} ${x.getDate()}`
  }
}

export function DateStrip({ value, onChange, days = 7 }: { value: string; onChange: (d: string) => void; days?: number }) {
  const t = useT()
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {Array.from({ length: days }, (_, i) => addDays(today(), i)).map((d, i) => {
        const x = fromIso(d)
        const on = d === value
        return (
          <button key={d} onClick={() => onChange(d)} aria-pressed={on}
            className={`flex min-w-[56px] flex-col items-center rounded-xl border px-2 py-2 transition ${on ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/30'}`}>
            <span className={`text-[11px] font-semibold uppercase ${on ? 'text-ball' : 'text-mute'}`}>{i === 0 ? t.todayW : t.days[x.getDay()]}</span>
            <span className="font-display text-lg font-bold leading-tight">{x.getDate()}</span>
          </button>
        )
      })}
    </div>
  )
}

// ---------- hoja / modal ----------
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    setTimeout(() => ref.current?.focus(), 30)
    const o = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = o; prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade bg-ink/50 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className="relative max-h-[92vh] w-full animate-up overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-pop outline-none sm:max-w-md sm:rounded-3xl sm:pb-5">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        {title && (
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="text-xl font-bold">{title}</h2>
            <button onClick={onClose} aria-label="Cerrar" className="-mr-1 rounded-full p-1.5 text-mute hover:bg-paper hover:text-ink"><X size={20} /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

// ---------- avisos ----------
interface Toast { id: number; text: string; tone?: 'ok' | 'info' }
const useToasts = create<{ list: Toast[]; push: (t: Omit<Toast, 'id'>) => void }>((set) => ({
  list: [],
  push: (t) => {
    const id = Date.now() + Math.random()
    set((s) => ({ list: [...s.list, { ...t, id }].slice(-3) }))
    setTimeout(() => set((s) => ({ list: s.list.filter((x) => x.id !== id) })), 3200)
  },
}))
export const toast = (text: string, tone: 'ok' | 'info' = 'ok') => useToasts.getState().push({ text, tone })
export function Toasts() {
  const list = useToasts((s) => s.list)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-up items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-pop">
          <span className={`h-2 w-2 rounded-full ${t.tone === 'info' ? 'bg-court' : 'bg-ball'}`} />
          {t.text}
        </div>
      ))}
    </div>
  )
}

// ---------- QR ----------
export function QR({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('')
  useEffect(() => { QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#0E1726', light: '#FFFFFF' } }).then(setSrc) }, [value, size])
  return src ? <img src={src} width={size} height={size} alt="QR" className="rounded-xl" /> : <div style={{ width: size, height: size }} className="rounded-xl bg-paper" />
}

// ---------- selector de idioma ----------
export function LangSwitch({ dark = false }: { dark?: boolean }) {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  return (
    <div className={`inline-flex rounded-full p-0.5 text-xs font-bold ${dark ? 'bg-white/10' : 'bg-white border border-line'}`}>
      {(['es', 'ca', 'en'] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 uppercase transition ${lang === l ? (dark ? 'bg-white text-ink' : 'bg-ink text-white') : dark ? 'text-white/70 hover:text-white' : 'text-mute hover:text-ink'}`}>
          {l}
        </button>
      ))}
    </div>
  )
}

export function LevelPill({ min, max }: { min: number; max: number }) {
  const t = useT()
  return <span className="rounded-full bg-ball-soft px-2 py-0.5 text-xs font-semibold text-ink">{t.level} {min.toFixed(1)}–{max.toFixed(1)}</span>
}

export const euro = (n: number, lang: 'es' | 'ca' | 'en') => (lang === 'en' ? `€${n.toLocaleString('en-GB', { maximumFractionDigits: 2 })}` : `${n.toLocaleString(lang === 'ca' ? 'ca-ES' : 'es-ES', { maximumFractionDigits: 2 })} €`)

// ---------- pantalla completa ----------
const fsEl = () => document.fullscreenElement ?? (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement
export function enterFullscreen() {
  try {
    if (fsEl()) return
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }
    const r = el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.()
    if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {})
  } catch { /* el navegador no lo permite */ }
}
export function exitFullscreen() { try { if (fsEl()) document.exitFullscreen?.().catch(() => {}) } catch { /* nada */ } }
export const canFullscreen = () => { try { return !!(document.fullscreenEnabled || (document as unknown as { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled) } catch { return false } }

// El navegador solo deja entrar en pantalla completa tras un toque del usuario:
// la activamos con el primer toque en cualquier parte de la app.
export function useAutoFullscreen() {
  useEffect(() => {
    if (!canFullscreen()) return
    const on = () => { enterFullscreen(); window.removeEventListener('pointerdown', on, true) }
    window.addEventListener('pointerdown', on, true)
    return () => window.removeEventListener('pointerdown', on, true)
  }, [])
}

export function FullscreenButton({ dark = false }: { dark?: boolean }) {
  const [on, setOn] = useState(!!fsEl())
  useEffect(() => {
    const f = () => setOn(!!fsEl())
    document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f)
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f) }
  }, [])
  if (!canFullscreen()) return null
  const label = on ? 'Salir de pantalla completa' : 'Pantalla completa'
  return (
    <button onClick={(e) => { e.stopPropagation(); on ? exitFullscreen() : enterFullscreen() }} aria-label={label} title={label}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition ${dark ? 'bg-white/10 text-white/80 hover:text-white' : 'border border-line bg-white text-mute hover:text-ink'}`}>
      {on ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
    </button>
  )
}

// ---------- portada de entrada ----------
export function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  const finish = () => { if (done.current) return; done.current = true; setLeaving(true); setTimeout(onDone, 450) }
  useEffect(() => { const i = setTimeout(finish, 5000); return () => clearTimeout(i) }, []) // eslint-disable-line
  return (
    <div role="button" tabIndex={0} aria-label="Entrar en Smash" onClick={() => { enterFullscreen(); finish() }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') finish() }}
      className={`fixed inset-0 z-[100] cursor-pointer bg-ink transition-opacity duration-500 ${leaving ? 'opacity-0' : 'opacity-100'}`}>
      <img src={coverUrl} alt="Smash" className="h-full w-full origin-left animate-[splashzoom_5.5s_ease-out_both] object-cover object-[4%_center] sm:object-center" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-16">
        <div className="mx-auto h-1 max-w-xs overflow-hidden rounded-full bg-white/20">
          <div className="h-full animate-[splashbar_5s_linear_both] rounded-full bg-ball" />
        </div>
      </div>
    </div>
  )
}
