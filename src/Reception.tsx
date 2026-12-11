import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Camera, CameraOff, CheckCircle2, Clock, ScanLine, XCircle } from 'lucide-react'
import { club as getClub, hhmm, nowMinutes, parseQr, player, qrValue, today, type Booking } from './data'
import { courtName, useT } from './i18n'
import { useStore } from './store'
import { Avatar, QR, useDateLabel } from './ui'

type Verdict = { tone: 'ok' | 'warn' | 'bad'; title: string; sub?: string; booking?: Booking; at: number }

export function Reception({ clubId }: { clubId: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const bookings = useStore((s) => s.bookings)
  const label = useDateLabel()
  const c = getClub(clubId)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [log, setLog] = useState<Verdict[]>([])
  const [cam, setCam] = useState<'off' | 'starting' | 'on' | 'denied'>('off')
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const last = useRef({ code: '', at: 0 })

  // comprueba un código QR y decide si la persona puede pasar
  const check = (code: string) => {
    const q = parseQr(code)
    let v: Verdict
    const now = nowMinutes()
    if (!q) v = { tone: 'bad', title: t.invalid, sub: t.invalidSub, at: Date.now() }
    else {
      const b = bookings.find((x) => x.id === q.id) ?? ({ ...q, players: [], price: 0, createdAt: 0 } as Booking)
      const otherClub = q.clubId !== clubId
      const court = otherClub ? undefined : c.courts.find((k) => k.id === q.courtId)
      if (otherClub) v = { tone: 'bad', title: t.otherClub(getClub(q.clubId)?.name ?? '—'), at: Date.now(), booking: b }
      else if (q.date !== today()) v = { tone: 'warn', title: t.otherDay(label(q.date, true)), sub: `${hhmm(q.start)}–${hhmm(q.start + q.duration)}`, at: Date.now(), booking: b }
      else if (now < q.start - 15) v = { tone: 'warn', title: t.early(hhmm(q.start)), sub: court ? courtName(court.name, lang) : undefined, at: Date.now(), booking: b }
      else if (now > q.start + q.duration) v = { tone: 'bad', title: t.over, sub: `${hhmm(q.start)}–${hhmm(q.start + q.duration)}`, at: Date.now(), booking: b }
      else v = { tone: 'ok', title: t.okGo(court ? courtName(court.name, lang) : '—'), sub: `${hhmm(q.start)}–${hhmm(q.start + q.duration)}`, at: Date.now(), booking: b }
    }
    setVerdict(v)
    setLog((l) => [v, ...l].slice(0, 6))
    beep(v.tone)
  }

  // ---------- cámara ----------
  const stop = () => {
    stream.current?.getTracks().forEach((tr) => tr.stop())
    stream.current = null
    setCam('off')
  }
  const start = async () => {
    setCam('starting')
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      stream.current = s
      if (video.current) { video.current.srcObject = s; await video.current.play() }
      setCam('on')
    } catch { setCam('denied') }
  }
  useEffect(() => () => stop(), []) // eslint-disable-line

  useEffect(() => {
    if (cam !== 'on') return
    let raf = 0
    let tick = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      if (++tick % 6 !== 0) return // ~10 lecturas por segundo
      const v = video.current, cv = canvas.current
      if (!v || !cv || v.readyState < 2) return
      const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w) || 360
      cv.width = w; cv.height = h
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.drawImage(v, 0, 0, w, h)
      const res = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
      if (res?.data) {
        const nowT = Date.now()
        if (res.data !== last.current.code || nowT - last.current.at > 3500) { last.current = { code: res.data, at: nowT }; check(res.data) }
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam]) // eslint-disable-line

  useEffect(() => { if (!verdict) return; const i = setTimeout(() => setVerdict(null), 3500); return () => clearTimeout(i) }, [verdict])

  // reservas de hoy para probar sin cámara: las que están en juego o empiezan pronto primero
  const now = nowMinutes()
  const todays = bookings.filter((b) => b.clubId === clubId && b.date === today() && !b.block && b.start + b.duration >= now)
    .sort((a, b) => a.start - b.start).slice(0, 5)
  const foreign = bookings.find((b) => b.clubId !== clubId && b.date === today() && !b.block)

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_380px]">
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="text-lg font-bold">{t.reception}</h2>
            <p className="text-sm text-mute">{t.recSub}</p>
          </div>
          {cam === 'on'
            ? <button className="btn-ghost" onClick={stop}><CameraOff size={16} />{t.stopCam}</button>
            : <button className="btn-primary" onClick={start} disabled={cam === 'starting'}><Camera size={16} />{t.startCam}</button>}
        </div>
        <div className="relative aspect-[4/3] bg-ink sm:aspect-video">
          <video ref={video} playsInline muted className={`h-full w-full object-cover ${cam === 'on' ? '' : 'hidden'}`} />
          <canvas ref={canvas} className="hidden" />
          {cam === 'on' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-56 w-56 max-w-[70%] rounded-3xl border-2 border-ball/80 shadow-[0_0_0_9999px_rgba(12,20,41,.45)]">
                <div className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse bg-ball shadow-[0_0_12px_#D7F34A]" />
              </div>
              <p className="absolute bottom-4 rounded-full bg-ink/70 px-3 py-1 text-xs font-semibold text-white">{t.pointCam}</p>
            </div>
          )}
          {cam !== 'on' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/70">
              <ScanLine size={48} className="text-ball" />
              <p className="max-w-sm text-sm">{cam === 'denied' ? t.camDenied : t.recSub}</p>
            </div>
          )}
          {verdict && <VerdictCard v={verdict} />}
        </div>
      </section>

      <div className="space-y-5">
        <section className="card p-5">
          <h3 className="font-bold">{t.tryNoCam}</h3>
          <p className="mb-3 text-sm text-mute">{t.tryNoCamSub}</p>
          <ul className="space-y-2">
            {todays.map((b) => {
              const k = c.courts.find((x) => x.id === b.courtId)!
              return (
                <li key={b.id} className="flex items-center gap-3 rounded-xl border border-line p-2">
                  <QR value={qrValue(b)} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{player(b.players[0] ?? 'u0').name}</p>
                    <p className="text-xs text-mute">{courtName(k.name, lang)} · {hhmm(b.start)}–{hhmm(b.start + b.duration)}</p>
                  </div>
                  <button className="btn-ghost !px-3 !py-1.5" onClick={() => check(qrValue(b))}>{t.scan}</button>
                </li>
              )
            })}
            {foreign && (
              <li className="flex items-center gap-3 rounded-xl border border-dashed border-line p-2">
                <QR value={qrValue(foreign)} size={44} />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-mute">{t.foreign}</p>
                <button className="btn-ghost !px-3 !py-1.5" onClick={() => check(qrValue(foreign))}>{t.scan}</button>
              </li>
            )}
          </ul>
        </section>
        {log.length > 0 && (
          <section className="card p-5">
            <h3 className="mb-3 font-bold">{t.lastScans}</h3>
            <ul className="space-y-2">
              {log.map((v) => (
                <li key={v.at} className="flex items-center gap-2 text-sm">
                  <ToneIcon tone={v.tone} size={18} />
                  <span className="min-w-0 flex-1 truncate font-medium">{v.title}</span>
                  <span className="text-xs tabular-nums text-mute">{new Date(v.at).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

function ToneIcon({ tone, size }: { tone: Verdict['tone']; size: number }) {
  if (tone === 'ok') return <CheckCircle2 size={size} className="shrink-0 text-[#16A34A]" />
  if (tone === 'warn') return <Clock size={size} className="shrink-0 text-[#D97706]" />
  return <XCircle size={size} className="shrink-0 text-clay" />
}

function VerdictCard({ v }: { v: Verdict }) {
  const bg = v.tone === 'ok' ? 'bg-[#16A34A]' : v.tone === 'warn' ? 'bg-[#D97706]' : 'bg-clay'
  return (
    <div className={`absolute inset-0 z-10 flex animate-fade flex-col items-center justify-center gap-2 p-6 text-center text-white ${bg}`}>
      <span className="animate-up">{v.tone === 'ok' ? <CheckCircle2 size={72} strokeWidth={2.2} /> : v.tone === 'warn' ? <Clock size={72} strokeWidth={2.2} /> : <XCircle size={72} strokeWidth={2.2} />}</span>
      <p className="font-display text-3xl font-extrabold sm:text-4xl">{v.title}</p>
      {v.sub && <p className="text-lg font-semibold text-white/85">{v.sub}</p>}
      {v.booking && v.booking.players.length > 0 && (
        <div className="mt-2 flex -space-x-2">{v.booking.players.map((p) => <Avatar key={p} id={p} size={34} ring />)}</div>
      )}
    </div>
  )
}

// pitido corto: agudo si puede pasar, grave si no
function beep(tone: Verdict['tone']) {
  try {
    const W = window as unknown as { webkitAudioContext?: typeof AudioContext }
    const ctx = new (window.AudioContext || W.webkitAudioContext!)()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = tone === 'ok' ? 1046 : tone === 'warn' ? 660 : 220
    g.gain.setValueAtTime(0.12, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25)
    o.connect(g).connect(ctx.destination)
    o.start(); o.stop(ctx.currentTime + 0.26)
    setTimeout(() => ctx.close(), 400)
  } catch { /* sin audio */ }
}
