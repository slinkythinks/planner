import { LucideIcon, NotebookPen, Footprints, Dumbbell, BookOpen, Mountain, Clapperboard } from 'lucide-react'

export type FieldType =
  | 'date' | 'number' | 'text' | 'textarea' | 'select'
  | 'rating' | 'duration' | 'pace' | 'sets' | 'weekday' | 'paceInput' | 'toggle' | 'photos' | 'hint' | 'hoursMins'

export interface Field {
  key: string
  label: string            // also used as the column header in the Sheet
  type: FieldType
  unit?: string
  options?: string[]
  required?: boolean
  placeholder?: string
  rows?: number            // textarea height
  default?: string         // pre-filled value for text fields
  showIf?: string          // only show (and save) when this toggle field is on
  caption?: string         // date fields: replaces the "Day & date" caption
  captionOn?: string       // date fields: caption used while the captionWhen toggle is on
  captionWhen?: string
  of?: string              // pace: key of the distance field; end date: key of the start date
  per?: string             // pace: key of the duration field
  max?: number             // photos: most photos per entry
  px?: number              // photos: longest edge after shrinking
  lines?: string[]         // hint: read-only prompts shown in the form, never saved
}

export interface Activity {
  id: string
  label: string
  icon: LucideIcon
  color: string            // tile + form accent colour
  tab: string              // Sheet tab name
  fields: Field[]
  summary: (row: Record<string, string | number>) => string
}

export const USER_NAME = 'MH'

// ---- helpers ----
export const todayISO = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local time
const pad = (n: number) => String(n).padStart(2, '0')
export const durSeconds = (d: { h: string; m: string; s: string }) =>
  (+d.h || 0) * 3600 + (+d.m || 0) * 60 + (+d.s || 0)
export const fmtDur = (total: number) => {
  const t = Math.round(total)
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
export const dayName = (iso: string) =>
  iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' }) : ''
export const fmtPace = (secPerKm: number) => {
  const t = Math.round(secPerKm)
  return `${Math.floor(t / 60)}:${pad(t % 60)}`
}

// Exercise names from the saved "Name: 30 mins" lines, e.g. "Bench press, Squat"
export const exNames = (r: Record<string, string | number>) =>
  String(r['Exercises'] || '').split('\n').map((l) => l.split(':')[0].trim()).filter(Boolean).join(', ')

// ---- activity definitions: add swimming etc. here ----
export const activities: Activity[] = [
  {
    id: 'daily', label: 'Daily record', icon: NotebookPen, color: '#e11d48', tab: 'Daily record',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'prompts', label: 'Prompts', type: 'hint', lines: [
        'What was the best part of today?',
        'What did I learn or do that I want to remember?',
        'What would I do differently, or look forward to tomorrow?',
      ] },
      { key: 'notes', label: 'Notes', type: 'textarea', rows: 9, required: true, placeholder: 'How was your day?' },
      { key: 'photos', label: 'Photos', type: 'photos', max: 3, px: 1600 },
    ],
    summary: (r) => {
      const n = String(r['Notes'] || '').replace(/\s+/g, ' ')
      return n.length > 30 ? n.slice(0, 30) + '…' : n
    },
  },
  {
    id: 'run', label: 'Run', icon: Footprints, color: '#0d9488', tab: 'Runs',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'day', label: 'Day', type: 'weekday', of: 'date' },
      { key: 'distance', label: 'Distance (km)', type: 'number', unit: 'km', required: true },
      { key: 'pace', label: 'Pace (min/km)', type: 'paceInput' },
      { key: 'effort', label: 'Effort (1-5)', type: 'rating' },
      { key: 'route', label: 'Route', type: 'text', default: 'Sutton Loop' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
      { key: 'photos', label: 'Photos', type: 'photos', max: 1, px: 1200 },
    ],
    summary: (r) => `${r['Distance (km)']} km${r['Pace (min/km)'] ? ' @ ' + r['Pace (min/km)'] + '/km' : ''}`,
  },
  {
    id: 'strength', label: 'Exercise', icon: Dumbbell, color: '#ea580c', tab: 'Strength',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'goals', label: 'Goals', type: 'hint', lines: ['自律养成早睡早起', '1. 每天走路拉伸', '2. 每星期跑三次', '3. 每周3次力量训练'] },
      { key: 'exercises', label: 'Exercises', type: 'sets' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    summary: (r) => String(r['Session'] || exNames(r) || 'Exercise'),
  },
  {
    id: 'book', label: 'Book', icon: BookOpen, color: '#7c3aed', tab: 'Books',
    fields: [
      { key: 'date', label: 'Date finished', type: 'date' },
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'author', label: 'Author', type: 'text' },
      { key: 'rating', label: 'Rating (1-5)', type: 'rating' },
      { key: 'readTime', label: 'Time read', type: 'hoursMins' },
      {
        key: 'prompts', label: 'Prompts', type: 'hint',
        lines: ['1.这本书对我有什么帮助？', '2.为什么我会喜欢它？', '3.它改变了我的哪些想法？', '4.它将如何影响我的行动？'],
      },
      { key: 'notes', label: 'Notes', type: 'textarea', placeholder: 'What did you think?' },
      { key: 'photos', label: 'Photos', type: 'photos', max: 1, px: 1200 },
    ],
    summary: (r) => String(r['Title']),
  },
  {
    id: 'trip', label: 'Trips', icon: Mountain, color: '#2563eb', tab: 'Trips',
    fields: [
      { key: 'multi', label: 'Multi-day trip', type: 'toggle' },
      { key: 'date', label: 'Start date', type: 'date', caption: 'Day & date', captionOn: 'Start day', captionWhen: 'multi' },
      { key: 'end', label: 'End date', type: 'date', caption: 'End day', showIf: 'multi', of: 'date' },
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'notes', label: 'Notes', type: 'textarea', rows: 8, placeholder: 'Where, how far, who with…' },
      { key: 'photos', label: 'Photos', type: 'photos', max: 3, px: 1600 },
    ],
    summary: (r) => String(r['Title']),
  },
  {
    id: 'ent', label: 'Entertainment', icon: Clapperboard, color: '#ca8a04', tab: 'Entertainment',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'title', label: 'Title', type: 'text', required: true, placeholder: 'Show or film' },
      { key: 'notes', label: 'Notes', type: 'textarea', rows: 8, placeholder: 'What did you think?' },
      { key: 'photos', label: 'Photos', type: 'photos', max: 1, px: 1200 },
    ],
    summary: (r) => String(r['Title']),
  },
  // Example: swimming
  // {
  //   id: 'swim', label: 'Swim', icon: Waves, color: '#0891b2', tab: 'Swims',
  //   fields: [
  //     { key: 'date', label: 'Date', type: 'date' },
  //     { key: 'distance', label: 'Distance (m)', type: 'number', unit: 'm', required: true },
  //     { key: 'time', label: 'Duration', type: 'duration' },
  //     { key: 'stroke', label: 'Stroke', type: 'select', options: ['Freestyle', 'Breaststroke', 'Backstroke', 'Mixed'] },
  //     { key: 'notes', label: 'Notes', type: 'textarea' },
  //   ],
  //   summary: (r) => `${r['Distance (m)']} m`,
  // },
]
