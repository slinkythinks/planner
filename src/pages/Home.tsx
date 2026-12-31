import { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Footprints, Clock, Check, CheckCircle2, Trash2, Pencil, Archive } from 'lucide-react'
import { activities, USER_NAME } from '../config/activities'
import { flush, pending, recent, deleteRecent, Recent } from '../lib/queue'
import { fetchRunTotals, MonthTotal } from '../lib/api'

export default function Home({ onOpen, onEdit, toast }: {
  onOpen: (id: string) => void; onEdit: (r: Recent) => void; toast: string
}) {
  const [waiting, setWaiting] = useState(0)
  const [, force] = useState(0)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [delError, setDelError] = useState('')
  const remove = async (id: string, tab: string) => {
    setDeleting(true)
    try { await deleteRecent(id, tab); setConfirmId(null) }
    catch (e) { setDelError((e as Error).message) }
    finally { setDeleting(false) }
  }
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
        <button className={'tile' + ((activities.length + 1) % 2 === 1 ? ' wide' : '')} style={{ '--c': '#64748b' } as React.CSSProperties} onClick={() => onOpen('archive')}>
          <span className="chip"><Archive size={28} /></span>
          Archive
        </button>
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
            <div className="recent" key={r.id || i}>
              <span className="iconline">{r.text} <Check size={16} color="#16a34a" strokeWidth={3} /></span>
              {r.id && r.tab && confirmId === r.id ? (
                <span className="confirm">
                  <button className="ghost" disabled={deleting} onClick={() => setConfirmId(null)}>Cancel</button>
                  <button className="danger" disabled={deleting} onClick={() => remove(r.id!, r.tab!)}>
                    {deleting ? 'Deleting…' : 'Delete'}
                  </button>
                </span>
              ) : (
                <span className="iconline">
                  <span className="muted">{new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  {r.id && r.tab && r.activityId && r.values && (
                    <button className="ghost" aria-label="Edit entry" onClick={() => onEdit(r)}>
                      <Pencil size={16} />
                    </button>
                  )}
                  {r.id && r.tab && (
                    <button className="ghost" aria-label="Delete entry" onClick={() => { setDelError(''); setConfirmId(r.id!) }}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </span>
              )}
            </div>
          ))}
          {delError && <div className="muted">Could not delete: {delError}</div>}
        </section>
      )}
    </div>
  )
}
