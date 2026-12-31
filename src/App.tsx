import { useEffect, useState } from 'react'
import Home from './pages/Home'
import Settings from './pages/Settings'
import Archive from './pages/Archive'
import EntryForm from './components/EntryForm'
import { activities } from './config/activities'
import { flush, Recent } from './lib/queue'

export default function App() {
  const [view, setView] = useState('home')
  const [toast, setToast] = useState('')
  const [edit, setEdit] = useState<Recent | null>(null)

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

  if (view === 'archive') return <Archive onBack={() => setView('home')} />
  if (view === 'settings') return <Settings onBack={() => setView('home')} />
  if (activity)
    return (
      <EntryForm
        key={edit?.id || 'new'}
        activity={activity}
        editing={edit ? { id: edit.id, tab: edit.tab!, values: edit.values! } : undefined}
        onBack={() => { setEdit(null); setView('home') }}
        onSaved={(msg) => {
          setToast(msg)
          setEdit(null)
          setView('home')
          setTimeout(() => setToast(''), 2500)
        }}
      />
    )
  return (
    <Home
      onOpen={(id) => { setEdit(null); setView(id) }}
      onEdit={(r) => { setEdit(r); setView(r.activityId!) }}
      toast={toast}
    />
  )
}
