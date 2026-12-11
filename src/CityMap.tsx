import type { Club } from './data'

// Mapa ilustrado de una ciudad (sin servicios externos), con chinchetas de clubes
export function CityMap({ clubs, active, onPick, free }: { clubs: Club[]; active?: string; onPick: (id: string) => void; free: Record<string, number> }) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl bg-[#E9EEE3]">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        {/* parques */}
        <path d="M8 70 q9 -6 18 0 q4 9 -2 16 q-10 3 -15 -3 q-4 -7 -1 -13z" fill="#CFE0BF" />
        <path d="M0 0 H46 q-8 7 -20 8 q-14 1 -26 -3z" fill="#CFE0BF" />
        <path d="M80 6 q9 0 14 6 l-2 10 q-8 2 -13 -4z" fill="#D7E6C8" />
        {/* manzanas */}
        <g stroke="#FFFFFF" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M0 24 H100" /><path d="M0 46 H100" /><path d="M0 62 H62" />
          <path d="M30 0 V100" /><path d="M54 0 V100" /><path d="M82 0 V60" />
          <path d="M-5 95 L60 0" strokeWidth="2.4" stroke="#FFF8E6" /><path d="M40 100 L100 30" strokeWidth="2.4" stroke="#FFF8E6" />
        </g>
        <g stroke="#FFFFFF" strokeWidth=".6" opacity=".8">
          {Array.from({ length: 12 }, (_, i) => <path key={'h' + i} d={`M0 ${i * 8.5 + 4} H100`} />)}
          {Array.from({ length: 12 }, (_, i) => <path key={'v' + i} d={`M${i * 8.5 + 4} 0 V100`} />)}
        </g>
        {/* mar Mediterráneo */}
        <path d="M100 52 L100 102 L30 102 C 48 92, 66 84, 80 72 S 94 58, 100 52 Z" fill="#BCD6EA" />
        <path d="M100 55 C 94 62, 88 68, 80 75 S 52 94, 34 102" stroke="#F3E7C8" strokeWidth="1.8" fill="none" />
      </svg>
      {/* tú */}
      <span className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: '58%', top: '42%' }}>
        <span className="absolute inset-0 animate-ring rounded-full bg-court/40" />
        <span className="relative block h-4 w-4 rounded-full border-[3px] border-white bg-court shadow-card" />
      </span>
      {clubs.map((c) => {
        const on = active === c.id
        return (
          <button key={c.id} onClick={() => onPick(c.id)} aria-label={c.name}
            className={`absolute z-20 -translate-x-1/2 -translate-y-full transition ${on ? 'scale-110' : 'hover:scale-105'}`}
            style={{ left: `${c.x}%`, top: `${c.y}%` }}>
            <span className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold shadow-card ${on ? 'bg-ink text-ball' : 'bg-white text-ink'}`}>
              <span className={`h-2 w-2 rounded-full ${free[c.id] > 0 ? 'bg-[#16A34A]' : 'bg-mute'}`} />
              {c.area}
            </span>
            <span className={`mx-auto block h-2 w-2 -translate-y-1 rotate-45 ${on ? 'bg-ink' : 'bg-white'}`} />
          </button>
        )
      })}
    </div>
  )
}
