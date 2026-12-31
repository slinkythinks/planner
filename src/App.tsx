import { useEffect, useState } from 'react'
import Home from './pages/Home'
import Settings from './pages/Settings'
import EntryForm from './components/EntryForm'
import { activities } from './config/activities'
import { flush } from './lib/queue'

export default function App() {
  const [view, setView] = useState('home')
  const [toast, setToast] = useState('')

  // Retry queued entries when back online or when the app returns to the foreground
  useEffect(() => {
    const run = () => { flush() }
    const onVis = () => document.visibilityState === 'visible' && run()
    window.addEventListener('online', run)
    document.addEventListener('visibilitychange', onVis)
    run()
    return () => {
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const activity = activities.find((a) => a.id === view)

  if (view === 'settings') return <Settings onBack={() => setView('home')} />
  if (activity)
    return (
      <EntryForm
        activity={activity}
        onBack={() => setView('home')}
        onSaved={(msg) => {
          setToast(msg)
          setView('home')
          setTimeout(() => setToast(''), 2500)
        }}
      />
    )
  return <Home onOpen={setView} toast={toast} />
}
