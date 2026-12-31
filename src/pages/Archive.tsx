import { useEffect, useState } from 'react'
import { ArrowLeft, Camera, ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { activities, Activity, exNames } from '../config/activities'
import { fetchEntries, Row } from '../lib/api'
import { Thumb, Viewer, driveUrl, photoIds } from '../components/Photos'

// Column that holds the date for each activity (the field label in the Sheet)
const DATE_COL: Record<string, string> = {
  daily: 'Date', run: 'Date', strength: 'Date', book: 'Date finished', trip: 'Start date',
  ent: 'Logged at', // no date field; use the timestamp the script adds
}

const pad = (n: number) => String(n).padStart(2, '0')
const dateOf = (a: Activity, r: Row) => String(r[DATE_COL[a.id]] || '').slice(0, 10)
const fmtDate = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const monthName = (m: string) =>
  new Date(m + '-01T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

function useRows(a: Activity) {
  const key = `archive:${a.tab}`
  const [rows, setRows] = useState<Row[]>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(key) || '[]')
      return Array.isArray(c) ? c : []
    } catch { return [] }
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    setLoading(true)
    fetchEntries(a.tab, localStorage.getItem('passphrase') || '')
      .then((r) => { setRows(r); localStorage.setItem(key, JSON.stringify(r)); setError('') })
      .catch((e) => setError((e as Error).message)) // offline: keep the cached copy
      .finally(() => setLoading(false))
  }, [a.tab, key])
  const valid = rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(dateOf(a, r)))
  valid.sort((x, y) => dateOf(a, y).localeCompare(dateOf(a, x)) ||
    String(y['Logged at'] || '').localeCompare(String(x['Logged at'] || '')))
  return { rows: valid, loading, error }
}

function Status({ loading, error, empty }: { loading: boolean; error: string; empty: boolean }) {
  return (
    <>
      {loading && <div className="muted">Loading…</div>}
      {error && <div className="muted">Showing saved copy. {error}</div>}
      {!loading && !error && empty && <div className="muted">No entries yet.</div>}
    </>
  )
}

function CalendarView({ a }: { a: Activity }) {
  const { rows, loading, error } = useRows(a)
  const today = new Date().toLocaleDateString('en-CA')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [sel, setSel] = useState(today)

  const by: Record<string, Row[]> = {}
  rows.forEach((r) => { (by[dateOf(a, r)] ||= []).push(r) })

  const [y, m] = month.split('-').map(Number)
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7 // Monday first
  const days = new Date(y, m, 0).getDate()
  const step = (d: number) => {
    const n = new Date(y, m - 1 + d, 1)
    setMonth(`${n.getFullYear()}-${pad(n.getMonth() + 1)}`)
  }
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const selRows = by[sel] || []
  const selPhotos = selRows.flatMap((r) => photoIds(r['Photos']))
  const [view, setView] = useState<{ ids: string[]; i: number } | null>(null)

  return (
    <>
      <div className="cal-head">
        <button className="ghost" aria-label="Previous month" onClick={() => step(-1)}><ChevronLeft size={20} /></button>
        <strong>{monthName(month)}</strong>
        <button className="ghost" aria-label="Next month" onClick={() => step(1)}><ChevronRight size={20} /></button>
      </div>
      <div className="cal">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} className="cal-dow">{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />
          const iso = `${month}-${pad(d)}`
          return (
            <button key={i} className={`cal-day${iso === sel ? ' sel' : ''}${iso === today ? ' today' : ''}`} onClick={() => setSel(iso)}>
              {d}
              <span className={`cal-dot${by[iso] ? ' on' : ''}`} />
              {by[iso]?.some((r) => photoIds(r['Photos']).length) && <Camera size={10} className="cal-cam" />}
            </button>
          )
        })}
      </div>
      <Status loading={loading} error={error} empty={false} />
      <section>
        <h2>{fmtDate(sel)}</h2>
        {selRows.length === 0 && <div className="muted">No entry for this day.</div>}
        {selRows.map((r, i) => <div className="card pre" key={i}>{String(r['Notes'] || '')}</div>)}
      </section>
      {selPhotos.length > 0 && (
        <section>
          <h2>Pictures</h2>
          <div className="thumbs">
            {selPhotos.map((id, i) => (
              <Thumb key={id} src={driveUrl(id, 400)} onClick={() => setView({ ids: selPhotos, i })} />
            ))}
          </div>
        </section>
      )}
      {view && <Viewer ids={view.ids} start={view.i} onClose={() => setView(null)} />}
    </>
  )
}

function describe(a: Activity, r: Row) {
  const s = (k: string) => String(r[k] ?? '').trim()
  const join = (...p: string[]) => p.filter(Boolean).join(' · ')
  switch (a.id) {
    case 'run':
      return {
        title: join(s('Distance (km)') && s('Distance (km)') + ' km', s('Pace (min/km)') && s('Pace (min/km)') + '/km'),
        sub: join(s('Route'), s('Effort (1-5)') && 'Effort ' + s('Effort (1-5)')),
        body: s('Notes'),
      }
    case 'strength':
      return { title: s('Session') || exNames(r) || 'Exercise', sub: '', body: [s('Exercises'), s('Notes')].filter(Boolean).join('\n\n') }
    case 'book':
      return { title: s('Title'), sub: join(s('Author'), s('Rating (1-5)') && '★ ' + s('Rating (1-5)') + '/5'), body: s('Notes') }
    default: {
      const end = s('End date').slice(0, 10), start = s('Start date').slice(0, 10)
      return { title: s('Title'), sub: end && end !== start ? `Until ${fmtDate(end)}` : '', body: s('Notes') }
    }
  }
}

function ListView({ a }: { a: Activity }) {
  const { rows, loading, error } = useRows(a)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const [view, setView] = useState<{ ids: string[]; i: number } | null>(null)

  const shown = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => !q || JSON.stringify(Object.values(r)).toLowerCase().includes(q.toLowerCase()))
  const groups: { month: string; items: typeof shown }[] = []
  shown.forEach((it) => {
    const m = dateOf(a, it.r).slice(0, 7)
    const g = groups[groups.length - 1]
    if (g && g.month === m) g.items.push(it); else groups.push({ month: m, items: [it] })
  })

  return (
    <>
      <div className="search">
        <Search size={16} />
        <input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Status loading={loading} error={error} empty={rows.length === 0} />
      {groups.map((g) => {
        const km = g.items.reduce((t, { r }) => t + (Number(r['Distance (km)']) || 0), 0)
        return (
          <section key={g.month}>
            <h2>
              {monthName(g.month)} · {g.items.length}
              {a.id === 'run' && ` · ${Math.round(km * 10) / 10} km`}
            </h2>
            {g.items.map(({ r, i }) => {
              const d = describe(a, r)
              const pics = photoIds(r['Photos'])
              const expandable = !!d.body || pics.length > 0
              const toggle = () => expandable && setOpen(open === i ? null : i)
              return (
                // a div, not a button, because the photo thumbnails inside are clickable too
                <div key={i} className="arow" role="button" tabIndex={0} aria-expanded={open === i}
                  onClick={toggle} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggle()}>
                  <div className="arow-top">
                    <strong>{d.title}</strong>
                    <span className="arow-right">
                      <span className="muted">{fmtDate(dateOf(a, r))}</span>
                      {pics.length > 0 && <Camera size={15} className="muted" />}
                      {expandable && <ChevronDown size={18} className={`chev${open === i ? ' open' : ''}`} />}
                    </span>
                  </div>
                  {d.sub && <div className="muted">{d.sub}</div>}
                  {open === i && d.body && <div className="pre arow-body">{d.body}</div>}
                  {open === i && pics.length > 0 && (
                    <div className="thumbs arow-body">
                      {pics.map((id, n) => (
                        <Thumb key={id} src={driveUrl(id, 400)} onClick={() => setView({ ids: pics, i: n })} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        )
      })}
      {view && <Viewer ids={view.ids} start={view.i} onClose={() => setView(null)} />}
    </>
  )
}

export default function Archive({ typeId, onPick, onBack }: {
  typeId: string | null; onPick: (id: string) => void; onBack: () => void
}) {
  const a = activities.find((x) => x.id === typeId) || null
  return (
    <div className="page" style={a ? ({ '--c': a.color } as React.CSSProperties) : undefined}>
      <header className="bar">
        <button className="ghost" aria-label="Back" onClick={onBack}><ArrowLeft size={20} /></button>
        <h1>{a ? a.label : 'Archive'}</h1>
        <span style={{ width: 36 }} />
      </header>
      {!a ? (
        <div className="grid">
          {activities.map((x) => (
            <button key={x.id} className="tile" style={{ '--c': x.color } as React.CSSProperties} onClick={() => onPick(x.id)}>
              <span className="chip"><x.icon size={28} /></span>
              {x.label}
            </button>
          ))}
        </div>
      ) : a.id === 'daily' ? <CalendarView a={a} /> : <ListView a={a} />}
    </div>
  )
}
