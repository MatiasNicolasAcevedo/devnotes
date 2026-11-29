import { createContext, useContext } from 'react'
import type { FreeNote } from './notesApi'

export interface NoteGuard {
  id: string
  pending: () => boolean
  flush: () => Promise<FreeNote>
  discard: () => void
}

export const NotesContext = createContext<{
  pending: () => boolean
  attach: (note: NoteGuard) => () => void
  leave: (proceed: () => void, cancel?: () => void) => void
  flushNote: (id: string) => Promise<FreeNote> | undefined
} | null>(null)

export function useNotesContext() {
  return useContext(NotesContext)
}
