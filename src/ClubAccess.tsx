import { useState, type FormEvent } from 'react'
import { ScanLine, ShieldCheck } from 'lucide-react'
import { FullscreenButton, LangSwitch, Logo, go } from './ui'
import { useStore } from './store'

export type ClubRole = 'reception' | 'admin'
const key = 'smash-club-access-v1'
export const clubAccounts = { reception: { user: 'recepcion@smash', pin: '57284' }, admin: { user: 'admin@smash', pin: '81936' } } as const
export function readClubRole(): ClubRole | null {
  try { const role = sessionStorage.getItem(key); return role === 'reception' || role === 'admin' ? role : null } catch { return null }
}
export function saveClubRole(role: ClubRole | null) { try { role ? sessionStorage.setItem(key, role) : sessionStorage.removeItem(key) } catch {} }
export function clubRouteAllowed(role: ClubRole, path: string) {
  if (role === 'admin') return /^\/club(?:\/|$)/.test(path)
  const [, , section, sub, feature] = path.split('/')
  return (section === 'agenda' && !sub) || (section === 'recepcion' && (!sub || (sub === 'llegadas' && (!feature || feature === '25' || feature === '27')))) || (section === 'bonos' && !sub)
}
const copy = {
 es: { kicker:'ACCESO DEL CLUB', title:'Gestiona tu club', intro:'Selecciona tu zona de trabajo para continuar.', reception:'Recepción', receptionSub:'Reservas, llegadas y bonos', admin:'Administración', adminSub:'Gestión completa del club', user:'Usuario', pin:'Clave de acceso', hint:'* Clave de acceso de ejemplo:', enter:'Entrar', back:'Volver al inicio', invalid:'Clave incorrecta. Comprueba las cinco cifras.', note:'Acceso de ejemplo. Datos locales, sin cobros reales ni protección de datos de producción.' },
 ca: { kicker:'ACCÉS DEL CLUB', title:'Gestiona el teu club', intro:'Selecciona la teva zona de treball per continuar.', reception:'Recepció', receptionSub:'Reserves, arribades i abonaments', admin:'Administració', adminSub:'Gestió completa del club', user:'Usuari', pin:'Clau d’accés', hint:'* Clau d’accés d’exemple:', enter:'Entrar', back:'Tornar a l’inici', invalid:'Clau incorrecta. Comprova els cinc dígits.', note:'Accés d’exemple. Dades locals, sense cobraments reals ni protecció de dades de producció.' },
 en: { kicker:'CLUB ACCESS', title:'Manage your club', intro:'Choose your work area to continue.', reception:'Reception', receptionSub:'Bookings, arrivals and passes', admin:'Administration', adminSub:'Complete club management', user:'Username', pin:'Access code', hint:'* Example access code:', enter:'Enter', back:'Back to home', invalid:'Incorrect code. Check the five digits.', note:'Example access. Local data only, no real payments or production data protection.' },
}
export function ClubAccess({ path, onLogin }: { path: string; onLogin:(role:ClubRole)=>void }) {
 const lang=useStore(s=>s.lang), t=copy[lang]; const [selected,setSelected]=useState<ClubRole>(path.includes('/resumen')||path.includes('/precios')||path.includes('/automatizaciones')||path.includes('/mantenimiento')?'admin':'reception');const [pin,setPin]=useState(''),[error,setError]=useState('');
 const choose=(role:ClubRole)=>{setSelected(role);setPin('');setError('')};
 const submit=(e:FormEvent)=>{e.preventDefault();if(pin!==clubAccounts[selected].pin){setError(t.invalid);return}onLogin(selected)};
 return <div className="min-h-screen bg-ink px-4 py-6 text-white"><div className="mx-auto flex max-w-3xl items-center justify-between gap-2"><Logo dark/><div className="flex gap-2"><LangSwitch dark/><FullscreenButton dark/></div></div><main className="mx-auto mt-8 max-w-lg rounded-3xl border border-white/15 bg-white/5 p-5 sm:mt-16 sm:p-8"><p className="text-xs font-bold tracking-widest text-ball">{t.kicker}</p><h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t.title}</h1><p className="mt-2 text-sm text-white/75">{t.intro}</p><div className="mt-6 grid grid-cols-2 gap-3">{(['reception','admin'] as const).map(role=>{const Icon=role==='admin'?ShieldCheck:ScanLine;return <button key={role} type="button" aria-pressed={selected===role} onClick={()=>choose(role)} className={'min-w-0 rounded-2xl border p-3 text-left transition '+(selected===role?'border-ball bg-ball text-ink':'border-white/20 bg-white/5 text-white hover:bg-white/10')}><Icon size={23}/><strong className="mt-2 block break-words text-sm sm:text-base">{t[role]}</strong><span className="mt-1 block text-xs opacity-80">{role==='admin'?t.adminSub:t.receptionSub}</span></button>})}</div><form className="mt-6 grid gap-3" onSubmit={submit}><label className="grid gap-1 text-sm font-bold">{t.user}<input readOnly value={clubAccounts[selected].user} className="min-w-0 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-white/70" autoComplete="username"/></label><label className="grid gap-1 text-sm font-bold">{t.pin}<input value={pin} onChange={e=>{setPin(e.target.value.replace(/[^0-9]/g,'').slice(0,5));setError('')}} required pattern="[0-9]{5}" maxLength={5} type="password" inputMode="numeric" autoComplete="current-password" className="min-w-0 rounded-xl border border-white/20 bg-white px-4 py-3 text-ink"/></label><button className="mt-2 rounded-xl bg-ball px-4 py-3 font-bold text-ink">{t.enter} · {t[selected]}</button>{error&&<p role="alert" className="text-sm font-bold text-ball">{error}</p>}</form><p className="mt-4 text-xs text-white/75">{t.hint} <strong>{clubAccounts[selected].pin}</strong></p><button className="mt-4 w-full rounded-xl border border-white/20 px-4 py-3 text-sm font-bold" onClick={()=>go('/')}>{t.back}</button><p className="mt-5 text-xs leading-relaxed text-white/65">{t.note}</p></main></div>
}
