import { createContext } from 'react'
import type { NoteVersionItem } from '../notes/notesApi'

export type ReadingSource =
  { kind: 'note'; id: string; title: string } | { kind: 'version'; id: string; title: string }

const dateTimeFormat = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'shortOffset',
})

export function readingVersionTitle({ noteTitle, savedAt }: NoteVersionItem) {
  // The API preserves microseconds, which Date drops. Keep them in the label.
  const fraction = /\.(\d+)Z$/.exec(savedAt)?.[1].replace(/0+$/, '')
  const dateTime = dateTimeFormat
    .formatToParts(new Date(savedAt))
    .map(({ type, value }) => (type === 'second' && fraction ? `${value},${fraction}` : value))
    .join('')
  return `${noteTitle} · ${dateTime}`
}

export const SideReadingContext = createContext<{
  source: ReadingSource | null
  setSource: (source: ReadingSource | null) => void
} | null>(null)
