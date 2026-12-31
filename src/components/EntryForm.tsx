import { useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { Activity, Field, todayISO, durSeconds, fmtDur, fmtPace, dayName } from '../config/activities'
import { enqueue, flush, updateRecent } from '../lib/queue'

type Vals = Record<string, any>
type Ex = { name: string; sets: { reps: string; weight: string }[] }

const initial = (a: Activity): Vals =>
  Object.fromEntries(
    a.fields.map((f) => [
      f.key,
      f.type === 'toggle' ? false
        : f.type === 'date' ? todayISO()
        : f.type === 'duration' ? { h: '', m: '', s: '' }
        : f.type === 'paceInput' ? { m: '', s: '' }
        : f.type === 'sets' ? [{ name: '', sets: [{ reps: '', weight: '' }] }]
        : f.type === 'rating' ? 0
        : f.type === 'select' ? f.options![0]
        : f.default ?? '',
    ])
  )

// Turns form values into { "Column label": value } in field order
function serialize(a: Activity, v: Vals) {
  const out: Record<string, string | number> = {}
  for (const f of a.fields) {
    const x = v[f.key]
    if (f.type === 'toggle') out[f.label] = x ? 'Yes' : 'No'
    else if (f.showIf && !v[f.showIf]) out[f.label] = v[f.of!] // single day: end = start
    else if (f.type === 'duration') { const s = durSeconds(x); out[f.label] = s ? fmtDur(s) : '' }
    else if (f.type === 'pace') {
      const d = +v[f.of!], s = durSeconds(v[f.per!])
      out[f.label] = d > 0 && s > 0 ? fmtPace(s / d) : ''
    }
    else if (f.type === 'weekday') out[f.label] = dayName(v[f.of!])
    else if (f.type === 'paceInput')
      out[f.label] = x.m !== '' || x.s !== '' ? `${+x.m || 0}:${String(+x.s || 0).padStart(2, '0')}` : ''
    else if (f.type === 'number') out[f.label] = x === '' ? '' : +x
    else if (f.type === 'rating') out[f.label] = x || ''
    else if (f.type === 'sets')
      out[f.label] = (x as Ex[])
        .filter((e) => e.name.trim())
        .map((e) => `${e.name.trim()}: ${e.sets.filter((s) => s.reps !== '').map((s) => `${s.reps}×${s.weight || 0}`).join(', ')}`)
        .join('\n')
    else out[f.label] = typeof x === 'string' ? x.trim() : x
  }
  return out
}

function SetEditor({ value, onChange }: { value: Ex[]; onChange: (v: Ex[]) => void }) {
  const names: string[] = JSON.parse(localStorage.getItem('exerciseNames') || '[]')
  const upd = (i: number, ex: Ex) => onChange(value.map((e, j) => (j === i ? ex : e)))
  const setSet = (i: number, k: number, patch: object) =>
    upd(i, { ...value[i], sets: value[i].sets.map((s, n) => (n === k ? { ...s, ...patch } : s)) })
  return (
    <div>
      <datalist id="ex-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      {value.map((ex, i) => (
        <div className="card" key={i}>
          <input list="ex-names" placeholder="Exercise (e.g. Squat)" value={ex.name}
            onChange={(e) => upd(i, { ...ex, name: e.target.value })} />
          {ex.sets.map((s, k) => (
            <div className="setrow" key={k}>
              <span className="muted">{k + 1}</span>
              <input inputMode="numeric" placeholder="reps" value={s.reps}
                onChange={(e) => setSet(i, k, { reps: e.target.value })} />
              <span className="muted">×</span>
              <input inputMode="decimal" placeholder="kg" value={s.weight}
                onChange={(e) => setSet(i, k, { weight: e.target.value })} />
              <button type="button" className="ghost small" aria-label="Remove set"
                onClick={() => upd(i, { ...ex, sets: ex.sets.filter((_, n) => n !== k) })}><X size={16} /></button>
            </div>
          ))}
          <button type="button" className="ghost"
            onClick={() => {
              const last = ex.sets[ex.sets.length - 1] || { reps: '', weight: '' }
              upd(i, { ...ex, sets: [...ex.sets, { ...last }] })
            }}>+ Add set (copies last)</button>
        </div>
      ))}
      <button type="button" className="ghost"
        onClick={() => onChange([...value, { name: '', sets: [{ reps: '', weight: '' }] }])}>
        + Add exercise
      </button>
    </div>
  )
}

// Numbered circles. Hover preview only for mouse pointers, so touch screens don't get a stuck preview.
function Rating({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0)
  return (
    <div className="rating" onPointerLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n}
          className={'dot' + (n === value ? ' sel' : n < value ? ' on' : '') +
            (hover && n <= hover && n !== value ? ' preview' : '')}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(n)}
          onClick={() => onChange(value === n ? 0 : n)}>{n}</button>
      ))}
    </div>
  )
}

function Control({ f, v, set }: { f: Field; v: Vals; set: (k: string, x: any) => void }) {
  const x = v[f.key]
  switch (f.type) {
    case 'date':
      return <input type="date" value={x} onChange={(e) => set(f.key, e.target.value)} />
    case 'number':
      return (
        <div className="row">
          <input inputMode="decimal" value={x} required={f.required}
            onChange={(e) => set(f.key, e.target.value.replace(',', '.'))} />
          {f.unit && <span className="muted">{f.unit}</span>}
        </div>
      )
    case 'text':
      return <input value={x} required={f.required} placeholder={f.placeholder}
        onFocus={f.default ? (e) => e.target.select() : undefined}
        onChange={(e) => set(f.key, e.target.value)} />
    case 'textarea':
      return <textarea rows={f.rows ?? 4} value={x} required={f.required} placeholder={f.placeholder}
        onChange={(e) => set(f.key, e.target.value)} />
    case 'select':
      return (
        <select value={x} onChange={(e) => set(f.key, e.target.value)}>
          {f.options!.map((o) => <option key={o}>{o}</option>)}
        </select>
      )
    case 'rating':
      return <Rating value={x} onChange={(n) => set(f.key, n)} />
    case 'duration':
      return (
        <div className="row">
          {(['h', 'm', 's'] as const).map((u) => (
            <div className="row" key={u}>
              <input inputMode="numeric" className="dur" value={x[u]} placeholder="0"
                onChange={(e) => set(f.key, { ...x, [u]: e.target.value })} />
              <span className="muted">{u}</span>
            </div>
          ))}
        </div>
      )
    case 'weekday':
      return <div className="pace">{dayName(v[f.of!]) || '—'}</div>
    case 'paceInput':
      return (
        <div className="row">
          <input inputMode="numeric" className="dur" placeholder="5" value={x.m}
            onChange={(e) => set(f.key, { ...x, m: e.target.value })} />
          <span className="muted">min</span>
          <input inputMode="numeric" className="dur" placeholder="30" value={x.s}
            onChange={(e) => set(f.key, { ...x, s: e.target.value })} />
          <span className="muted">s /km</span>
        </div>
      )
    case 'pace': {
      const d = +v[f.of!], s = durSeconds(v[f.per!])
      return <div className="pace">{d > 0 && s > 0 ? `${fmtPace(s / d)} /km` : '—'}</div>
    }
    case 'sets':
      return <SetEditor value={x} onChange={(n) => set(f.key, n)} />
    case 'toggle':
      return (
        <button type="button" role="switch" aria-checked={!!x}
          className={'switch' + (x ? ' on' : '')} onClick={() => set(f.key, !x)}>
          <span className="knob" />
          <span>{x ? 'Yes' : 'No'}</span>
        </button>
      )
  }
}

export default function EntryForm({ activity, editing, onBack, onSaved }: {
  activity: Activity; editing?: { id: string; tab: string; values: Vals }
  onBack: () => void; onSaved: (msg: string) => void
}) {
  const [v, setV] = useState<Vals>(() => ({ ...initial(activity), ...(editing?.values ?? {}) }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (k: string, x: any) => setV((p) => ({ ...p, [k]: x }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const data = serialize(activity, v)
    const summary = `${activity.label}: ${activity.summary(data)}`
    if (editing) {
      try { await updateRecent(editing.id, editing.tab, data, summary, v) }
      catch (err) { setError((err as Error).message); setSaving(false); return }
      onSaved(`${activity.label} updated`)
      return
    }
    // remember exercise names for autocomplete
    if (activity.id === 'strength') {
      const known = new Set<string>(JSON.parse(localStorage.getItem('exerciseNames') || '[]'))
      ;(v.exercises as Ex[]).forEach((x) => x.name.trim() && known.add(x.name.trim()))
      localStorage.setItem('exerciseNames', JSON.stringify([...known].sort()))
    }
    await enqueue({
      id: crypto.randomUUID(),
      tab: activity.tab,
      data,
      summary,
      createdAt: new Date().toISOString(),
      activityId: activity.id,
      values: v,
    })
    flush() // fire and forget; stays queued if offline
    onSaved(`${activity.label} saved`)
  }

  return (
    <form className="page form" style={{ '--accent': activity.color } as React.CSSProperties} onSubmit={submit}>
      <header className="bar">
        <button type="button" className="ghost" aria-label="Back" onClick={onBack}><ArrowLeft size={20} /></button>
        <h1>{editing ? 'Edit' : 'New'} {activity.label.toLowerCase()}</h1>
        <span className="chip sm"><activity.icon size={20} /></span>
      </header>
      {activity.fields.map((f, i) => {
        const next = activity.fields[i + 1]
        if (f.type === 'weekday') return null // rendered beside the date
        if (f.showIf && !v[f.showIf]) return null
        if (f.type === 'toggle' && activity.fields.some((g) => g.captionWhen === f.key)) return null // shown beside the date
        if (f.type === 'date') {
          const cap = f.captionWhen && v[f.captionWhen] ? f.captionOn
            : f.caption ?? `${next?.type === 'weekday' ? next.label : 'Day'} & ${f.label.toLowerCase()}`
          const isEnd = !!f.showIf
          const onDate = (val: string) => {
            set(f.key, val)
            // keep end date from falling before the start date
            activity.fields.forEach((g) => {
              if (g.showIf && g.of === f.key && v[g.key] < val) set(g.key, val)
            })
          }
          const tg = f.captionWhen ? activity.fields.find((g) => g.key === f.captionWhen) : undefined
          return (
            <div className="field" key={f.key}>
              <div className="lblrow">
                <span className="lbl">{cap}</span>
                {tg && (
                  <button type="button" role="switch" aria-checked={!!v[tg.key]}
                    className={'switch mini' + (v[tg.key] ? ' on' : '')} onClick={() => set(tg.key, !v[tg.key])}>
                    <span>{tg.label}</span>
                    <span className="knob" />
                  </button>
                )}
              </div>
              <div className="datebar">
                <div className="daybox">{dayName(v[f.key]) || '—'}</div>
                <input type="date" value={v[f.key]} min={isEnd ? v[f.of!] : undefined}
                  onChange={(e) => onDate(e.target.value)} />
              </div>
            </div>
          )
        }
        // A <label> forwards stray clicks to its first button, which selected "1" on the rating
        const Wrap = f.type === 'rating' || f.type === 'sets' || f.type === 'toggle' ? 'div' : 'label'
        return (
          <Wrap className="field" key={f.key}>
            <span className="lbl">{f.label}</span>
            <Control f={f} v={v} set={set} />
          </Wrap>
        )
      })}
      {error && <div className="muted">Could not save changes: {error}</div>}
      <button className="primary" disabled={saving}>
        {editing ? (saving ? 'Saving…' : 'Save changes') : `Save ${activity.label.toLowerCase()}`}
      </button>
    </form>
  )
}
