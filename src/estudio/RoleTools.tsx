import { createContext, lazy, Suspense, useContext, useEffect, type ReactNode } from 'react'
import { go, toast } from '../ui'
import { ME } from '../data'
import { createLabState, useLocal, type LabState, type Tab } from './model'

const Booking = lazy(() => import('./BookingLab').then(m => ({ default: m.BookingLab })))
const Groups = lazy(() => import('./GroupsLab').then(m => ({ default: m.GroupsLab })))
const Day = lazy(() => import('./DayLab').then(m => ({ default: m.DayLab })))
const Scores = lazy(() => import('./ScoresLab').then(m => ({ default: m.ScoresLab })))
const Club = lazy(() => import('./ClubLab').then(m => ({ default: m.ClubLab })))

export const rolePaths = {
  reservas: '/jugador/explorar/planificar',
  partidos: '/jugador/partidos/organizar',
  hoy: '/jugador/reservas/hoy',
  resultados: '/jugador/perfil/resultados',
  club: '/club/recepcion/llegadas',
} satisfies Record<Tab, string>

const featureLabels: Record<Tab, string[]> = {
  reservas: ['mejor-hueco', 'semana-de-un-vistazo', 'comparador-de-pistas', 'lista-de-espera', 'reserva-rapida', 'partido-fijo-semanal'],
  partidos: ['nos-falta-uno', 'suplentes', 'votacion-de-horarios', 'partidos-abiertos-por-nivel', 'grupo-habitual', 'parejas-equilibradas'],
  hoy: ['hoy-juego', 'recordatorios', 'calendario-personal', 'plan-b-por-lluvia', 'cambiar-o-cancelar', 'cuenta-del-partido'],
  resultados: ['marcador', 'ficha-compartible', 'historial', 'nivel-orientativo', 'revancha', 'miniligas-y-torneos'],
  club: ['recepcion', 'mantenimiento', 'pase-qr', 'bonos-de-pista', 'horas-valle', 'informe-de-ocupacion'],
}
const codes = Object.keys(rolePaths) as Tab[]
const byNumber = (n: number) => n <= 6 ? 'smash-' + String(n).padStart(2, '0')
  : n <= 12 ? 'smash-f' + String(n).padStart(2, '0')
  : n <= 18 ? 'day-feature-' + n
  : n <= 24 ? 'smash-feature-' + (n === 23 ? 21 : n) : 'mejora-' + n

export function oldStudioRoute(route: string, search: string) {
  if (!/^\/estudio(?:\/|$)/.test(route)) return null
  const p = new URLSearchParams(search)
  const [, , section, feature] = route.split('/')
  const tab = codes.find(t => t === section)
  if (!tab) return p.has('smashInv') || p.has('smashBallot') ? rolePaths.partidos : '/'
  const i = featureLabels[tab].indexOf(feature)
  const n = i < 0 ? Number(feature) : codes.indexOf(tab) * 6 + i + 1
  const clubPath = n===26 ? '/club/agenda/mantenimiento' : n===28 || n===29 ? '/club/precios/bonos' : n===30 ? '/club/resumen/ocupacion' : rolePaths.club
  return (tab === 'club' ? clubPath : rolePaths[tab]) + (Number.isInteger(n) && n>=1 && n<=30 ? '/' + n : '')
}

const Context = createContext<ReturnType<typeof useStateForTools> | null>(null)
function useStateForTools() { return useLocal<LabState>(location.hash.startsWith('#/jugador')&&ME!=='me'?'shared-'+ME:'shared', createLabState) }
export function RoleToolsProvider({children}: {children: ReactNode}) {
  return <Context.Provider value={useStateForTools()}>{children}</Context.Provider>
}
export function FocusTools({ number }: { number?: string }) {
  useEffect(() => {
    const n = Number(number)
    if (!Number.isInteger(n)||n<1||n>30) return
    const reveal = () => {
      const row = document.getElementById(byNumber(n))
      if (!row) return false
      const heading = row.matches('h2,h3') ? row : row.querySelector<HTMLElement>('h2,h3') ?? row
      heading.setAttribute('tabindex','-1')
      heading.focus({preventScroll:true})
      row.scrollIntoView({block:'start'})
      return true
    }
    const observer = new MutationObserver(() => { if(reveal()) observer.disconnect() })
    const frame = requestAnimationFrame(() => { if(!reveal()) observer.observe(document.querySelector('main') ?? document.body,{childList:true,subtree:true}) })
    return () => {cancelAnimationFrame(frame);observer.disconnect()}
  },[number])
  return null
}
export type ClubToolsSection = 'resumen' | 'agenda' | 'recepcion' | 'precios' | 'bonos'
export function RoleTools({tab, clubSection, clubId, feature}: {tab: Tab; clubSection?: ClubToolsSection; clubId?: string; feature?: string}) {
  const values = useContext(Context)
  if (!values) throw new Error('Smash: contexto de herramientas no disponible')
  const [state,setState] = values
  const props = {state,update:setState,notify:toast,navigate:(section: Tab)=>go(rolePaths[section])}
  const View = tab==='reservas'?Booking:tab==='partidos'?Groups:tab==='hoy'?Day:Scores
  return <Suspense fallback={<p role="status" className="card p-5">Cargando…</p>}>
    {tab==='club' ? <Club key={clubId} {...props} section={clubSection} selectedClubId={clubId} /> : <View {...props} />}
    <FocusTools number={feature} />
  </Suspense>
}
export function SectionTabs({label,basePath,baseLabel,extraPath,extraLabel,active}: {label:string;basePath:string;baseLabel:string;extraPath:string;extraLabel:string;active:boolean}) {
  return <nav aria-label={label} className="mb-5 flex flex-wrap gap-2">
    <a className={'chip min-h-11 '+(!active?'chip-on':'')} href={'#'+basePath} aria-current={!active?'page':undefined}>{baseLabel}</a>
    <a className={'chip min-h-11 '+(active?'chip-on':'')} href={'#'+extraPath} aria-current={active?'page':undefined}>{extraLabel}</a>
  </nav>
}
