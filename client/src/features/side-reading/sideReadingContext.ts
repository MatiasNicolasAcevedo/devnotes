import { createContext } from 'react'
import type { NoteVersionItem } from '../notes/notesApi'

export type ReadingSource =
  { kind: 'note'; id: string; title: string } | { kind: 'version'; id: string; title: string }

const dateFormat = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export function readingVersionTitle({ noteTitle, savedAt }: NoteVersionItem) {
  return `${noteTitle} · ${dateFormat.format(new Date(savedAt))}`
}

export const SideReadingContext = createContext<{
  source: ReadingSource | null
  setSource: (source: ReadingSource | null) => void
} | null>(null)
