import { useState } from 'react'
import { X, ChevronLeft, ChevronRight, ImageOff } from 'lucide-react'

// Drive files are shared as "anyone with the link", so the thumbnail endpoint works without a login
export const driveUrl = (id: string, w: number) =>
  `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`

export const photoIds = (v: unknown): string[] =>
  String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean)

// A span, not a <button>, so it can sit inside the clickable Archive rows
export function Thumb({ src, onClick }: { src: string; onClick?: () => void }) {
  const [bad, setBad] = useState(false)
  if (bad) {
    return <span className="ph ph-missing"><ImageOff size={18} /><small>Photo unavailable</small></span>
  }
  const open = (e: React.SyntheticEvent) => { e.stopPropagation(); onClick?.() }
  return (
    <span className="ph" role="button" tabIndex={0} onClick={open}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && open(e)}>
      <img src={src} alt="" loading="lazy" onError={() => setBad(true)} />
    </span>
  )
}

export function Viewer({ ids, start, onClose }: { ids: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start)
  const [bad, setBad] = useState<Record<string, boolean>>({})
  const go = (d: number) => {
    for (let k = 1; k <= ids.length; k++) {
      const j = (i + d * k + ids.length * k) % ids.length
      if (!bad[ids[j]]) return setI(j)
    }
  }
  const id = ids[i]
  return (
    <div className="viewer" onClick={onClose}>
      <button className="viewer-x" aria-label="Close" onClick={onClose}><X size={24} /></button>
      {ids.length > 1 && (
        <>
          <button className="viewer-nav l" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); go(-1) }}><ChevronLeft size={28} /></button>
          <button className="viewer-nav r" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); go(1) }}><ChevronRight size={28} /></button>
        </>
      )}
      {bad[id]
        ? <div className="viewer-missing" onClick={(e) => e.stopPropagation()}>Photo no longer available</div>
        : <img key={id} src={driveUrl(id, 1600)} alt="" onClick={(e) => e.stopPropagation()}
            onError={() => setBad((b) => ({ ...b, [id]: true }))} />}
    </div>
  )
}
