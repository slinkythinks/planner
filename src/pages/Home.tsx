import { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Footprints, Clock, Check, CheckCircle2 } from 'lucide-react'
import { activities, USER_NAME } from '../config/activities'
import { flush, pending, recent } from '../lib/queue'
import { fetchRunTotals, MonthTotal } from '../lib/api'

export default function Home({ onOpen, toast }: { onOpen: (id: string) => void; toast: string }) {
  const [waiting, setWaiting] = useState(0)
  const [, force] = useState(0)
  const [totals, setTotals] = useState<MonthTotal[]>(() => {
    try {
      const t = JSON.parse(localStorage.getItem('runTotals') || '[]')
      return Array.isArray(t) ? t : []
    } catch { return [] }
  })

  useEffect(() => {
    const refresh = () => {
      pending().then((p) => setWaiting(p.length)); force((n) => n + 1)
      fetchRunTotals(localStorage.getItem('passphrase') || '')
        .then((t) => { setTotals(t); localStorage.setItem('runTotals', JSON.stringify(t)) })
        .catch(() => {}) // offline: keep the cached totals
    }
    refresh()
    window.addEventListener('queue-changed', refresh)
    return () => window.removeEventListener('queue-changed', refresh)
  }, [])

  const h = new Date().getHours()
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  const error = localStorage.getItem('lastError')

  return (
    <div className="page">
      <header className="bar">
        <div>
          <div className="muted">
            {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
          </div>
          <h1>{greet}, {USER_NAME}</h1>
        </div>
        <button className="ghost" aria-label="Settings" onClick={() => onOpen('settings')}><SettingsIcon size={20} /></button>
      </header>

      <div className="grid">
        {activities.map((a) => (
          <button key={a.id} className="tile" style={{ '--c': a.color } as React.CSSProperties} onClick={() => onOpen(a.id)}>
            <span className="chip"><a.icon size={28} /></span>
            {a.label}
          </button>
        ))}
      </div>

      {(() => {
        const key = new Date().toLocaleDateString('en-CA').slice(0, 7)
        const cur = totals.find((t) => t.month === key) || { month: key, runs: 0, km: 0 }
        const earlier = totals.filter((t) => t.month !== key).slice(0, 3)
        const name = (m: string) => new Date(m + '-01T12:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
        return (
          <div className="card">
            <div className="muted iconline"><Footprints size={16} color="#0d9488" /> {name(key)}</div>
            <h1>{cur.runs} {cur.runs === 1 ? 'run' : 'runs'} · {cur.km} km</h1>
            {earlier.map((t) => (
              <div className="recent" key={t.month}>
                <span>{name(t.month)}</span>
                <span className="muted">{t.runs} runs · {t.km} km</span>
              </div>
            ))}
          </div>
        )
      })()}

      {toast && (
        <div className="toast" role="status" key={toast}>
          <CheckCircle2 size={22} className="tick" /> {toast}
        </div>
      )}

      {waiting > 0 && (
        <div className="card warn">
          <span className="iconline"><Clock size={16} /> {waiting} {waiting === 1 ? 'entry' : 'entries'} waiting to sync</span>
          {error && <div className="muted">Last error: {error}</div>}
          <button className="ghost" onClick={() => flush()}>Retry now</button>
        </div>
      )}

      {recent().length > 0 && (
        <section>
          <h2>Recent</h2>
          {recent().map((r, i) => (
            <div className="recent" key={i}>
              <span className="iconline">{r.text} <Check size={16} color="#16a34a" strokeWidth={3} /></span>
              <span className="muted">{new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
