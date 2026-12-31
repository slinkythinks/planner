import { openDB } from 'idb'
import { Entry, postEntry, deleteEntry, updateEntry } from './api'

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

export interface Recent {
  text: string; at: string; id?: string; tab?: string
  activityId?: string; values?: Record<string, any>
}

export function recent(): Recent[] {
  try {
    const r = JSON.parse(localStorage.getItem('recent') || '[]')
    return Array.isArray(r) ? r : []
  } catch { return [] }
}
function remember(e: Entry, photoIds: string[]) {
  // keep only Drive IDs locally; the raw image data would overflow localStorage
  const values = e.values && 'photos' in e.values
    ? { ...e.values, photos: photoIds.map((id) => ({ id })) } : e.values
  const list = [
    { text: e.summary, at: e.createdAt, id: e.id, tab: e.tab, activityId: e.activityId, values },
    ...recent(),
  ].slice(0, 5)
  localStorage.setItem('recent', JSON.stringify(list))
}

// Updates the Sheet row first; only then updates the local copy
export async function updateRecent(
  id: string, tab: string, data: Record<string, string | number>, summary: string, values: Record<string, any>,
  newPhotos: string[] = []
): Promise<void> {
  const ids = await updateEntry(id, tab, data, localStorage.getItem('passphrase') || '', newPhotos)
  const v = 'photos' in values ? { ...values, photos: ids.map((x) => ({ id: x })) } : values
  localStorage.setItem('recent', JSON.stringify(recent().map((r) => (r.id === id ? { ...r, text: summary, values: v } : r))))
  ping()
}

// Deletes the row from the Sheet first; only then forgets it locally
export async function deleteRecent(id: string, tab: string): Promise<void> {
  await deleteEntry(id, tab, localStorage.getItem('passphrase') || '')
  localStorage.setItem('recent', JSON.stringify(recent().filter((r) => r.id !== id)))
  ping()
}

let busy = false
// Sends queued entries one by one; an entry is removed only after the script confirms it.
export async function flush(): Promise<void> {
  if (busy || !navigator.onLine) return
  busy = true
  try {
    const pass = localStorage.getItem('passphrase') || ''
    for (const e of await pending()) {
      const ids = await postEntry(e, pass)
      await (await dbp).delete('queue', e.id)
      remember(e, ids)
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
