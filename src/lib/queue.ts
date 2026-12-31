import { openDB } from 'idb'
import { Entry, postEntry } from './api'

const dbp = openDB('planner', 1, {
  upgrade(db) { db.createObjectStore('queue', { keyPath: 'id' }) },
})
const ping = () => window.dispatchEvent(new Event('queue-changed'))

export async function enqueue(e: Entry) {
  await (await dbp).put('queue', e)
  ping()
}
export async function pending(): Promise<Entry[]> {
  return (await dbp).getAll('queue')
}

export function recent(): { text: string; at: string }[] {
  return JSON.parse(localStorage.getItem('recent') || '[]')
}
function remember(e: Entry) {
  const list = [{ text: e.summary, at: e.createdAt }, ...recent()].slice(0, 5)
  localStorage.setItem('recent', JSON.stringify(list))
}

let busy = false
// Sends queued entries one by one; an entry is removed only after the script confirms it.
export async function flush(): Promise<void> {
  if (busy || !navigator.onLine) return
  busy = true
  try {
    const pass = localStorage.getItem('passphrase') || ''
    for (const e of await pending()) {
      await postEntry(e, pass)
      await (await dbp).delete('queue', e.id)
      remember(e)
      ping()
    }
    localStorage.removeItem('lastError')
  } catch (err) {
    localStorage.setItem('lastError', (err as Error).message)
  } finally {
    busy = false
    ping()
  }
}
