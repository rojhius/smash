import { useEffect, useState } from 'react'
import { ArrowRight, BarChart3, CalendarClock, QrCode, Store, UserRound, Users } from 'lucide-react'
import { useT } from './i18n'
import { useStore } from './store'
import { PlayerApp } from './Player'
import { PlayerAccess } from './PlayerAccess'
import { readPlayerSession,setPlayerSession,type LocalPlayer } from './playerAccounts'
import { setActivePlayer } from './data'
import { ClubApp } from './ClubAdmin'
import { ClubAccess, clubRouteAllowed, readClubRole, saveClubRole, type ClubRole } from './ClubAccess'
import logoUrl from './assets/logo.jpg'
import { FullscreenButton, LangSwitch, Logo, Splash, Toasts, go, useAutoFullscreen, useRoute } from './ui'

import { oldStudioRoute, RoleToolsProvider } from './estudio/RoleTools'

export default function App() {
  const route = useRoute()
  const lang = useStore((s) => s.lang)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const path = oldStudioRoute(route, window.location.search) ?? route
  useEffect(() => { if (path !== route) window.location.replace('#'+path) },[route,path])
  const [splash, setSplash] = useState(() => !window.location.hash || window.location.hash === '#/')
  const [playerAccount,setPlayerAccount]=useState<LocalPlayer|null>(()=>{const a=readPlayerSession();setActivePlayer(a?.id||null);return a})
  const playerLogin=(a:LocalPlayer)=>{setPlayerSession(a.id);setActivePlayer(a.id);setPlayerAccount(a)}
  const playerLogout=()=>{setPlayerSession(null);setActivePlayer(null);setPlayerAccount(null)}
  const [clubRole,setClubRole]=useState<ClubRole | null>(readClubRole)
  const clubRoute=path.startsWith('/club')
  const clubPath=clubRole==='reception'&&!clubRouteAllowed(clubRole,path)?'/club/recepcion':path
  useEffect(()=>{ if(clubRoute&&clubRole&&clubPath!==path) go(clubPath) },[clubRoute,clubRole,clubPath,path])
  const login=(role:ClubRole)=>{saveClubRole(role);setClubRole(role);if(role==='reception'&&!clubRouteAllowed(role,path))go('/club/recepcion')}
  const logout=()=>{saveClubRole(null);setClubRole(null)}
  useEffect(()=>{const active=clubRoute&&clubRole==='admin';document.body.classList.toggle('smash-club-admin',active);if(!active){const d=document.querySelector('.rpw-portal')?.shadowRoot?.querySelector('dialog');if(d?.open)d.close()}if(active&&window.location.pathname.startsWith('/smash/')&&!document.querySelector('script[data-workplace="smash"]')){const el=document.createElement('script');el.type='module';el.src='../integraciones/repartus-workplace.js';el.dataset.workplace='smash';el.dataset.bridge='/repartus/bridge.html';document.body.append(el)}},[clubRoute,clubRole])
  useAutoFullscreen()
  return (
    <>
      <RoleToolsProvider key={path.startsWith('/jugador')?playerAccount?.id||'guest':'club'}>{path.startsWith('/jugador') ? (playerAccount?<PlayerApp route={path} onLogout={playerLogout}/>:<PlayerAccess onLogin={playerLogin}/>) : clubRoute ? (clubRole ? <ClubApp route={clubPath} role={clubRole} onLogout={logout} /> : <ClubAccess path={path} onLogin={login} />) : <Landing />}</RoleToolsProvider>
      <Toasts />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </>
  )
}

function Landing() {
  const t = useT()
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
            <h1 className="text-5xl font-extrabold leading-[1.02] text-white sm:text-7xl">
              {t.heroA} {t.heroB}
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
