export const SCRIPT_URL: string = import.meta.env.VITE_SCRIPT_URL || ''

export interface Entry {
  id: string
  tab: string
  data: Record<string, string | number>
  summary: string
  createdAt: string
  activityId?: string // kept so a recent entry can be reopened for editing
  values?: Record<string, any> // raw form values
  photos?: string[]            // new photos as shrunk JPEG data URLs, waiting to upload
}

// Both return the entry's final list of Drive photo IDs
export async function updateEntry(
  id: string, tab: string, data: Record<string, string | number>, pass: string, photos: string[] = []
): Promise<string[]> {
  if (!SCRIPT_URL) throw new Error('VITE_SCRIPT_URL is not set')
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ pass, action: 'update', id, tab, data, photos }),
  })
  const json = await res.json()
  if (!json.ok) throw new Error(json.error || 'Update failed')
  return json.photoIds || []
}

export async function postEntry(e: Entry, pass: string): Promise<string[]> {
  if (!SCRIPT_URL) throw new Error('VITE_SCRIPT_URL is not set')
  // text/plain avoids a CORS preflight, which Apps Script cannot answer
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ pass, id: e.id, tab: e.tab, data: e.data, photos: e.photos || [] }),
  })
  const json = await res.json()
  if (!json.ok) throw new Error(json.error || 'Save failed')
  return json.photoIds || []
}

export async function deleteEntry(id: string, tab: string, pass: string) {
  if (!SCRIPT_URL) throw new Error('VITE_SCRIPT_URL is not set')
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ pass, action: 'delete', id, tab }),
  })
  const json = await res.json()
  if (!json.ok) throw new Error(json.error || 'Delete failed')
}

export interface MonthTotal { month: string; runs: number; km: number }

export async function fetchRunTotals(pass: string): Promise<MonthTotal[]> {
  if (!SCRIPT_URL) throw new Error('VITE_SCRIPT_URL is not set')
  const res = await fetch(`${SCRIPT_URL}?action=runTotals&pass=${encodeURIComponent(pass)}`)
  const json = await res.json()
  if (!json.ok) throw new Error(json.error || 'Could not load totals')
  return json.totals
}

export type Row = Record<string, any>

export async function fetchEntries(tab: string, pass: string): Promise<Row[]> {
  if (!SCRIPT_URL) throw new Error('VITE_SCRIPT_URL is not set')
  const res = await fetch(`${SCRIPT_URL}?action=entries&tab=${encodeURIComponent(tab)}&pass=${encodeURIComponent(pass)}`)
  const json = await res.json()
  if (!json.ok) throw new Error(json.error || 'Could not load entries')
  if (!Array.isArray(json.rows)) throw new Error('Script is out of date: redeploy Code.gs')
  return json.rows
}
