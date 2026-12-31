import { useEffect, useState } from 'react'
import { activities, USER_NAME } from '../config/activities'
import { flush, pending, recent } from '../lib/queue'
import { fetchRunTotals, MonthTotal } from '../lib/api'

export default function Home({ onOpen, toast }: { onOpen: (id: string) => void; toast: string }) {
  const [waiting, setWaiting] = useState(0)
  const [, force] = useState(0)
  const [totals, setTotals] = useState<MonthTotal[]>(() => JSON.parse(localStorage.getItem('runTotals') || '[]'))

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
        <button className="ghost" onClick={() => onOpen('settings')}>⚙️</button>
      </header>

      <div className="grid">
        {activities.map((a) => (
          <button key={a.id} className="tile" onClick={() => onOpen(a.id)}>
            <span className="emoji">{a.emoji}</span>
            {a.label}
          </button>
        ))}
        <button className="tile dashed"
          onClick={() => alert('To add a new type (e.g. swimming), add an entry in src/config/activities.ts and redeploy.')}>
          <span className="emoji">＋</span>Add type
        </button>
      </div>

      {(() => {
        const key = new Date().toLocaleDateString('en-CA').slice(0, 7)
        const cur = totals.find((t) => t.month === key) || { month: key, runs: 0, km: 0 }
        const earlier = totals.filter((t) => t.month !== key).slice(0, 3)
        const name = (m: string) => new Date(m + '-01T12:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
        return (
          <div className="card">
            <div className="muted">🏃 {name(key)}</div>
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

      {toast && <div className="toast">✓ {toast}</div>}

      {waiting > 0 && (
        <div className="card warn">
          ⏳ {waiting} {waiting === 1 ? 'entry' : 'entries'} waiting to sync
          {error && <div className="muted">Last error: {error}</div>}
          <button className="ghost" onClick={() => flush()}>Retry now</button>
        </div>
      )}

      {recent().length > 0 && (
        <section>
          <h2>Recent</h2>
          {recent().map((r, i) => (
            <div className="recent" key={i}>
              <span>{r.text} ✓</span>
              <span className="muted">{new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
