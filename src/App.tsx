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

  // Every forward move pushes a browser history entry, so the phone's back button
  // (popstate) steps back one screen instead of closing the app.
  useEffect(() => {
    history.replaceState({ v: 'home' }, '')
    const onPop = (e: PopStateEvent) => { setEdit(null); setView(e.state?.v || 'home') }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const go = (v: string) => { history.pushState({ v }, ''); setView(v) }
  const back = () => history.back()

  const activity = activities.find((a) => a.id === view)

  if (view === 'archive' || view.startsWith('archive:'))
    return <Archive typeId={view.split(':')[1] || null} onPick={(id) => go('archive:' + id)} onBack={back} />
  if (view === 'settings') return <Settings onBack={back} />
  if (activity)
    return (
      <EntryForm
        key={edit?.id || 'new'}
        activity={activity}
        editing={edit ? { id: edit.id, tab: edit.tab!, values: edit.values! } : undefined}
        onBack={back}
        onSaved={(msg) => {
          setToast(msg)
          back()
          setTimeout(() => setToast(''), 2500)
        }}
      />
    )
  return (
    <Home
      onOpen={(id) => { setEdit(null); go(id) }}
      onEdit={(r) => { setEdit(r); go(r.activityId!) }}
      toast={toast}
    />
  )
}
