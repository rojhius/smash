import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, CircleCheck, Compass, FlaskConical, Store, Trophy, Users } from 'lucide-react'
import { FullscreenButton, Logo, go } from '../ui'
import { appointment, createLabState, fmtDate, resetLab, useLocal, type LabState, type Tab } from './model'
import { CLUBS, hhmm } from '../data'

const Booking = lazy(() => import('./BookingLab').then(m => ({ default: m.BookingLab })))
const Groups = lazy(() => import('./GroupsLab').then(m => ({ default: m.GroupsLab })))
const Day = lazy(() => import('./DayLab').then(m => ({ default: m.DayLab })))
const Scores = lazy(() => import('./ScoresLab').then(m => ({ default: m.ScoresLab })))
const Club = lazy(() => import('./ClubLab').then(m => ({ default: m.ClubLab })))

const tabs = [
  { id: 'reservas', label: 'Pistas y reservas', short: 'Pistas', icon: Compass, view: Booking, teaser: 'Encuentra pista, compara y reserva a tu ritmo.', points: ['Mejor hueco', 'Semana de un vistazo', 'Comparador de pistas', 'Lista de espera', 'Reserva rápida', 'Partido fijo semanal'] },
  { id: 'partidos', label: 'Montar el partido', short: 'Partidos', icon: Users, view: Groups, teaser: 'Reúne a tus compañeros y completa el partido.', points: ['Nos falta uno', 'Suplentes', 'Votación de horarios', 'Partidos abiertos por nivel', 'Grupo habitual', 'Parejas equilibradas'] },
  { id: 'hoy', label: 'Día de partido', short: 'Hoy', icon: CalendarDays, view: Day, teaser: 'Que ninguna lluvia, cambio u olvido te fastidie el partido.', points: ['Hoy juego', 'Recordatorios', 'Calendario personal', 'Plan B por lluvia', 'Cambiar o cancelar', 'Cuenta del partido'] },
  { id: 'resultados', label: 'Jugar y volver', short: 'Resultados', icon: Trophy, view: Scores, teaser: 'Deja un resultado, prepara una revancha o monta tu propia liga.', points: ['Marcador', 'Ficha compartible', 'Historial', 'Nivel orientativo', 'Revancha', 'Miniligas y torneos'] },
  { id: 'club', label: 'Gestión del club', short: 'Club', icon: Store, view: Club, teaser: 'Un mostrador de prueba, de las llegadas a la ocupación.', points: ['Recepción', 'Mantenimiento', 'Pase QR', 'Bonos de pista', 'Horas valle', 'Informe de ocupación'] },
] as const

const featureSlug = (label: string) => label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')

const featureId = (n: number) => n <= 6 ? 'smash-' + String(n).padStart(2, '0')
  : n <= 12 ? 'smash-f' + String(n).padStart(2, '0')
  : n <= 18 ? 'day-feature-' + n
  : n <= 24 ? 'smash-feature-' + (n === 23 ? 21 : n)
  : 'mejora-' + n

export function Studio({ route }: { route: string }) {
  const [state, update] = useLocal<LabState>('shared', createLabState)
  const [notice, noticeSet] = useState<string>('')
  const [reset, setReset] = useState(false)
  const nav = (tab: Tab) => { noticeSet(''); go('/estudio/' + tab) }
  const current = tabs.find(t => t.id === route.split('/')[2]) ?? (new URLSearchParams(location.search).has('smashInv') ? tabs[1] : undefined)
  useEffect(() => {
    if (!current) return
    const part = route.split('/')[3] ?? ''
    const index = current.points.findIndex(label => featureSlug(label) === part)
    const n = index === -1 ? Number(part) : tabs.indexOf(current) * 6 + index + 1
    if (!Number.isInteger(n) || n < 1 || n > 30) return
    const reveal = () => {
      const row = document.getElementById(featureId(n))
      if (!row) return false
      const heading = row.matches('h2,h3') ? row : row.querySelector<HTMLElement>('h2,h3') ?? row
      heading.setAttribute('tabindex', '-1')
      heading.focus({ preventScroll: true })
      const header = document.querySelector<HTMLElement>('header.sticky')
      window.scrollTo({ top: Math.max(0, window.scrollY + row.getBoundingClientRect().top - (header?.offsetHeight ?? 108) - 12) })
      return true
    }
    const observer = new MutationObserver(() => { if (reveal()) observer.disconnect() })
    const frame = requestAnimationFrame(() => { if (!reveal()) observer.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true }) })
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [route, current])
  const currentBooking = appointment(state)
  const currentClub = CLUBS.find(c => c.id === currentBooking?.clubId)
  const resetExample = () => {
    resetLab()
    const clean = new URL(location.href)
    clean.searchParams.delete('smashInv')
    clean.hash = '/estudio'
    window.history.replaceState(null, '', clean.toString())
    location.reload()
  }
  return <div className="min-h-screen bg-paper text-ink">
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <a href="#/estudio" className="flex items-center gap-2 rounded-lg py-1" aria-label="Inicio de Smash Estudio"><Logo /><span className="hidden rounded-full bg-ball px-2 py-1 text-[10px] font-bold uppercase tracking-wider min-[420px]:inline-block">Estudio</span></a>
        <div className="flex min-w-0 items-center gap-2"><FullscreenButton /><a href="#/" className="btn-ghost min-h-11 !px-3"><ArrowLeft size={15} aria-hidden="true" /><span>Smash original</span></a></div>
      </div>
      <nav aria-label="Módulos de Smash Estudio" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
        {tabs.map(({ id, label, short, icon: Icon }) => <button key={id} type="button" onClick={() => nav(id)} aria-current={current?.id === id ? 'page' : undefined}
          className={'chip min-h-11 shrink-0 whitespace-nowrap ' + (current?.id === id ? 'chip-on' : '')} aria-label={label}><Icon size={16} aria-hidden="true" /><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></button>)}
      </nav>
    </header>
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm text-mute">
        <FlaskConical size={17} className="text-court" aria-hidden="true" /><strong className="text-ink">Modo de prueba</strong><span>Datos ficticios, guardados en este navegador. No se hacen reservas, cobros ni avisos reales.</span>
      </div>
      <div aria-live="polite" aria-atomic="true" className={notice ? 'mb-4 flex items-center gap-2 rounded-xl border border-ball-dark bg-ball-soft px-4 py-3 text-sm font-semibold' : 'sr-only'}>{notice && <><CircleCheck size={18} aria-hidden="true" />{notice}<button type="button" className="ml-auto min-h-10 rounded-lg px-2" onClick={() => noticeSet('')} aria-label="Cerrar aviso">×</button></>}</div>
      {!current ? <>
        <div className="relative overflow-hidden rounded-3xl bg-ink px-5 py-7 text-white sm:px-9 sm:py-10">
          <div className="pointer-events-none absolute -right-28 -top-60 h-[28rem] w-[28rem] rounded-full border-[42px] border-court/35" aria-hidden="true" />
          <div className="relative max-w-2xl">
            <p className="label !text-ball">Pádel y tenis</p>
            <h1 className="mt-2 text-4xl font-extrabold sm:text-6xl">Smash <span className="text-ball">Estudio</span></h1>
            <p className="mt-3 text-base text-white/75 sm:text-lg">De encontrar pista a jugar la revancha. Explora las herramientas para jugadores y clubes.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" className="btn-ball min-h-11" onClick={() => { noticeSet(''); go('/estudio/partidos/nos-falta-uno') }}>Probar «Nos falta uno» <ArrowRight size={17} aria-hidden="true" /></button>
              {currentBooking && currentClub && <button type="button" className="min-h-11 rounded-xl border border-white/30 px-3 text-left text-sm text-white hover:bg-white/10" onClick={() => nav('hoy')}>Próximo partido de prueba<br/><span className="text-xs text-white/70">{currentClub.name} · {fmtDate(currentBooking.date)} · {hhmm(currentBooking.start)}</span></button>}</div>
          </div>
        </div>
        <section className="mt-7" aria-labelledby="estudio-indice">
          <h2 id="estudio-indice" className="flex items-center gap-2 text-2xl font-extrabold"><BookOpen size={23} className="text-court" aria-hidden="true" /> Explora Smash</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {tabs.map(({ label, id, teaser, points, icon: Icon }) => <article key={id} className="card flex flex-col gap-3 p-5">
              <div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-ball p-2.5"><Icon size={20} aria-hidden="true" /></span><h3 className="text-lg font-bold">{label}</h3></div>
              <p className="text-sm text-mute">{teaser}</p>
              <ul role="list" className="grid gap-1.5">{points.map(p => <li key={p}><a href={'#/estudio/' + id + '/' + featureSlug(p)} className="flex min-h-8 items-center gap-2 rounded-lg py-1 text-sm hover:bg-paper hover:text-court"><ArrowRight size={14} className="shrink-0 text-court" aria-hidden="true" />{p}</a></li>)}</ul>
              <button type="button" className="btn-ghost mt-auto min-h-11 justify-between" onClick={() => nav(id)}>Abrir {label.toLowerCase()} <ArrowRight size={16} aria-hidden="true" /></button>
            </article>)}
          </div>
        </section>
      </> : <>
        <div className="mb-5"><a href="#/estudio" className="mb-2 inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-court"><ArrowLeft size={16} aria-hidden="true" /> Ver todas las funciones</a><h1 className="text-3xl font-extrabold sm:text-4xl">{current.label}</h1><p className="mt-1 text-mute">{current.teaser}</p></div>
        <Suspense fallback={<p role="status" className="card px-5 py-6">Abriendo el módulo…</p>}>
          <current.view state={state} update={update} notify={noticeSet} navigate={nav} />
        </Suspense>
      </>}
      <footer className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 text-sm text-mute">
        <span>Smash Estudio · Solo ejemplos · No conectado a clubes.</span>
        {reset
          ? <div className="flex flex-wrap items-center gap-2"><span>Se borrará solo lo que has probado en el Estudio.</span><button type="button" className="btn-ball min-h-11" onClick={resetExample}>Reiniciar ejemplos</button><button type="button" className="btn-ghost min-h-11" onClick={() => setReset(false)}>Conservar</button></div>
          : <button type="button" className="btn-ghost min-h-11" onClick={() => setReset(true)}>Volver a los datos iniciales</button>}
      </footer>
    </main>
  </div>
}
