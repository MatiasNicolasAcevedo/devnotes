import { createContext, useContext } from 'react'

export interface NoteGuard {
  pending: () => boolean
  flush: () => Promise<unknown>
  discard: () => void
}

export const NotesContext = createContext<{
  pending: () => boolean
  attach: (note: NoteGuard) => () => void
  leave: (proceed: () => void, cancel?: () => void) => void
} | null>(null)

export function useNotesContext() {
  return useContext(NotesContext)
}
