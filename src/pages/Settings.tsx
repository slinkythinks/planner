import { useState } from 'react'
import { SCRIPT_URL } from '../lib/api'
import { flush } from '../lib/queue'

export default function Settings({ onBack }: { onBack: () => void }) {
  const [pass, setPass] = useState(localStorage.getItem('passphrase') || '')
  const [saved, setSaved] = useState(false)

  return (
    <div className="page">
      <header className="bar">
        <button className="ghost" onClick={onBack}>←</button>
        <h1>Settings</h1>
      </header>

      <label className="field">
        <span className="lbl">Passphrase (must match the one in your Apps Script)</span>
        <input type="password" value={pass} onChange={(e) => { setPass(e.target.value); setSaved(false) }} />
      </label>
      <button className="primary" onClick={() => {
        localStorage.setItem('passphrase', pass.trim())
        setSaved(true)
        flush()
      }}>Save passphrase</button>
      {saved && <div className="toast">✓ Saved on this device</div>}

      <div className="card">
        Script URL: {SCRIPT_URL ? <span className="ok">configured ✓</span> : <span className="bad">missing — set VITE_SCRIPT_URL</span>}
      </div>
    </div>
  )
}
