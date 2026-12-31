import { useState } from 'react'
import { ArrowLeft, X, Camera } from 'lucide-react'
import { Activity, Field, todayISO, durSeconds, fmtDur, fmtPace, dayName } from '../config/activities'
import { enqueue, flush, updateRecent } from '../lib/queue'
import { driveUrl } from '../components/Photos'

type Vals = Record<string, any>
type Ex = { name: string; duration: string }
// A photo is either already in Drive ({ id }) or new and waiting to upload ({ data })
type Photo = { id?: string; data?: string }

// Shrinks an image file to a JPEG data URL with the given longest edge
async function shrink(file: File, px: number): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, px / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.8)
}

function PhotoPicker({ f, value, onChange }: { f: Field; value: Photo[]; onChange: (v: Photo[]) => void }) {
  const [busy, setBusy] = useState(false)
  const max = f.max ?? 1
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []).slice(0, max - value.length)
    e.target.value = ''
    if (!files.length) return
    setBusy(true)
    try {
      const added = await Promise.all(files.map(async (file) => ({ data: await shrink(file, f.px ?? 1200) })))
      onChange([...value, ...added])
    } finally { setBusy(false) }
  }
  return (
    <div>
      <div className="thumbs">
        {value.map((p, i) => (
          <span className="ph form-ph" key={i}>
            <img src={p.data || driveUrl(p.id!, 300)} alt="" />
            <button type="button" className="ph-x" aria-label="Remove photo"
              onClick={() => onChange(value.filter((_, n) => n !== i))}><X size={14} /></button>
          </span>
        ))}
      </div>
      {value.length < max && (
        <label className="ghost photo-add">
          <Camera size={18} /> {busy ? 'Preparing…' : max > 1 ? `Add photos (up to ${max})` : 'Add photo'}
          <input type="file" accept="image/*" multiple={max > 1} hidden onChange={pick} />
        </label>
      )}
    </div>
  )
}

const initial = (a: Activity): Vals =>
  Object.fromEntries(
    a.fields.map((f) => [
      f.key,
      f.type === 'toggle' ? false
        : f.type === 'date' ? todayISO()
        : f.type === 'duration' ? { h: '', m: '', s: '' }
        : f.type === 'paceInput' ? { m: '', s: '' }
        : f.type === 'hoursMins' ? { h: '', m: '' }
        : f.type === 'sets' ? [{ name: '', duration: '' }]
        : f.type === 'photos' ? []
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
    if (f.type === 'hint') continue // display only, no Sheet column
    if (f.type === 'toggle') out[f.label] = x ? 'Yes' : 'No'
    else if (f.showIf && !v[f.showIf]) out[f.label] = v[f.of!] // single day: end = start
    else if (f.type === 'duration') { const s = durSeconds(x); out[f.label] = s ? fmtDur(s) : '' }
    else if (f.type === 'hoursMins') {
      const h = +x.h || 0, m = +x.m || 0
      out[f.label] = h || m ? `${h}h ${m}m` : ''
    }
    else if (f.type === 'pace') {
      const d = +v[f.of!], s = durSeconds(v[f.per!])
      out[f.label] = d > 0 && s > 0 ? fmtPace(s / d) : ''
    }
    else if (f.type === 'photos') // only photos already in Drive; the script appends new uploads
      out[f.label] = (x as Photo[]).filter((p) => p.id).map((p) => p.id).join(',')
    else if (f.type === 'weekday') out[f.label] = dayName(v[f.of!])
    else if (f.type === 'paceInput')
      out[f.label] = x.m !== '' || x.s !== '' ? `${+x.m || 0}:${String(+x.s || 0).padStart(2, '0')}` : ''
    else if (f.type === 'number') out[f.label] = x === '' ? '' : +x
    else if (f.type === 'rating') out[f.label] = x || ''
    else if (f.type === 'sets')
      out[f.label] = (x as Ex[])
        .filter((e) => e.name.trim())
        .map((e) => (e.duration?.trim() ? `${e.name.trim()}: ${e.duration.trim()} mins` : e.name.trim()))
        .join('\n')
    else out[f.label] = typeof x === 'string' ? x.trim() : x
  }
  return out
}

function SetEditor({ value, onChange }: { value: Ex[]; onChange: (v: Ex[]) => void }) {
  const names: string[] = JSON.parse(localStorage.getItem('exerciseNames') || '[]')
  const upd = (i: number, ex: Ex) => onChange(value.map((e, j) => (j === i ? ex : e)))
  return (
    <div>
      <datalist id="ex-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      {value.map((ex, i) => (
        <div className="card" key={i}>
          <input list="ex-names" placeholder="Exercise title" value={ex.name}
            onChange={(e) => upd(i, { ...ex, name: e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}>
            <input inputMode="decimal" className="dur" value={ex.duration ?? ''}
              onChange={(e) => upd(i, { ...ex, duration: e.target.value.replace(',', '.').replace(/[^0-9.]/g, '') })} />
            <span className="muted">mins</span>
            {value.length > 1 && (
              <button type="button" className="ghost small" aria-label="Remove exercise"
                onClick={() => onChange(value.filter((_, n) => n !== i))}><X size={16} /></button>
            )}
          </div>
        </div>
      ))}
      <button type="button" className="ghost"
        onClick={() => onChange([...value, { name: '', duration: '' }])}>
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
              <input inputMode="numeric" className="dur" value={x[u]}
                onChange={(e) => set(f.key, { ...x, [u]: e.target.value })} />
              <span className="muted">{u}</span>
            </div>
          ))}
        </div>
      )
    case 'hoursMins':
      return (
        <div className="row">
          {(['h', 'm'] as const).map((u) => (
            <div className="row" key={u}>
              <input inputMode="numeric" className="dur" value={x[u]}
                onChange={(e) => set(f.key, { ...x, [u]: e.target.value.replace(/\D/g, '') })} />
              <span className="muted">{u === 'h' ? 'hours' : 'mins'}</span>
            </div>
          ))}
        </div>
      )
    case 'weekday':
      return <div className="pace">{dayName(v[f.of!]) || '—'}</div>
    case 'paceInput':
      return (
        <div className="row">
          <input inputMode="numeric" className="dur" value={x.m}
            onChange={(e) => set(f.key, { ...x, m: e.target.value })} />
          <span className="muted">min</span>
          <input inputMode="numeric" className="dur" value={x.s}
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
    case 'hint':
      return null
    case 'photos':
      return <PhotoPicker f={f} value={x} onChange={(n) => set(f.key, n)} />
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
    const pf = activity.fields.find((f) => f.type === 'photos')
    const newPhotos: string[] = pf ? (v[pf.key] as Photo[]).filter((p) => p.data).map((p) => p.data!) : []
    if (editing) {
      try { await updateRecent(editing.id, editing.tab, data, summary, v, newPhotos) }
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
      photos: newPhotos,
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
        if (f.type === 'hint')
          return (
            <div className="field" key={f.key}>
              {f.lines!.map((l) => <div className="muted" key={l} style={{ lineHeight: 1.7 }}>{l}</div>)}
            </div>
          )
        // A <label> forwards stray clicks to its first button, which selected "1" on the rating
        const Wrap = ['rating', 'sets', 'toggle', 'photos', 'hoursMins'].includes(f.type) ? 'div' : 'label'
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
