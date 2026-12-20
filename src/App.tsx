import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowRight, BarChart3, CalendarClock, FlaskConical, QrCode, Store, UserRound, Users } from 'lucide-react'
import { useT } from './i18n'
import { useStore } from './store'
import { PlayerApp } from './Player'
import { ClubApp } from './ClubAdmin'
import logoUrl from './assets/logo.jpg'
import { FullscreenButton, LangSwitch, Logo, Splash, Toasts, go, useAutoFullscreen, useRoute } from './ui'

const Studio = lazy(() => import('./estudio/Studio').then(m => ({ default: m.Studio })))

export default function App() {
  const route = useRoute()
  const lang = useStore((s) => s.lang)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const [splash, setSplash] = useState(() => !window.location.hash.startsWith('#/estudio'))
  useAutoFullscreen()
  return (
    <>
      {route.startsWith('/estudio') ? <Suspense fallback={<p role="status" className="p-5 font-semibold">Smash Estudio…</p>}><Studio route={route} /></Suspense> : route.startsWith('/jugador') ? <PlayerApp route={route} /> : route.startsWith('/club') ? <ClubApp route={route} /> : <Landing />}
      <Toasts />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </>
  )
}

function Landing() {
  const t = useT()
  const lang = useStore(s => s.lang)
  const studioText = lang === 'ca' ? 'Provar Smash Estudio' : lang === 'en' ? 'Try Smash Estudio' : 'Probar Smash Estudio'
  const icons = [CalendarClock, Users, QrCode, BarChart3]
  const features = t.features.map(([title, text], i) => ({ icon: icons[i], title, text }))
  return (
    <div className="min-h-screen bg-ink text-white">
      <div className="relative overflow-hidden">
        <img src={logoUrl} alt="Smash" width={720} height={720}
          className="pointer-events-none absolute right-[max(0px,calc((100vw-72rem)/2))] top-24 hidden w-[420px] lg:block xl:w-[480px]" />
        <div className="absolute -left-24 top-40 h-72 w-72 rounded-full bg-court/30 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-[max(24px,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <span className="lg:invisible"><Logo dark /></span>
            <div className="flex items-center gap-2"><LangSwitch dark /><FullscreenButton dark /></div>
          </div>
          <div className="mt-16 max-w-3xl animate-up sm:mt-24 lg:max-w-[560px] xl:max-w-[620px]">
            <h1 className="text-5xl font-extrabold leading-[1.02] sm:text-7xl">
              {t.heroA} <span className="text-ball">{t.heroB}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/70">{t.tagline}</p>
          </div>

          <div className="mt-12">
            <h2 className="font-display text-lg font-bold">{t.demoTitle}</h2>
            <p className="text-sm text-white/60">{t.demoSub}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-[560px] xl:max-w-[620px]">
              <button onClick={() => go('/jugador')} className="group flex items-center gap-4 rounded-2xl bg-ball p-5 text-left text-ink transition hover:-translate-y-0.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ink text-ball"><UserRound size={24} /></span>
                <span className="flex-1"><span className="block font-display text-xl font-bold">{t.asPlayer}</span><span className="text-sm text-ink/70">{t.asPlayerSub}</span></span>
                <ArrowRight className="transition group-hover:translate-x-1" />
              </button>
              <button onClick={() => go('/club')} className="group flex items-center gap-4 rounded-2xl border border-white/15 bg-white/5 p-5 text-left transition hover:-translate-y-0.5 hover:bg-white/10">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-ink"><Store size={24} /></span>
                <span className="flex-1"><span className="block font-display text-xl font-bold">{t.asClub}</span><span className="text-sm text-white/60">{t.asClubSub}</span></span>
                <ArrowRight className="transition group-hover:translate-x-1" />
              </button>
            </div>
            <p className="mt-3 text-sm text-white/50">💡 {t.tipTabs}</p>
            <a className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-ball/40 bg-ball/10 px-4 py-2 text-sm font-bold text-ball transition hover:bg-ball/20" href="#/estudio">
              <FlaskConical size={17} aria-hidden="true" />{studioText}<ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
      <section className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: I, title, text }) => (
            <div key={title} className="bg-ink p-6">
              <I className="text-ball" size={22} />
              <h3 className="mt-3 text-base font-bold">{title}</h3>
              <p className="mt-1 text-sm text-white/60">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
