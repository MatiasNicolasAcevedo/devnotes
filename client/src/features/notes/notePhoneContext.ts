import { createContext } from 'react'

export const NotePhoneContext = createContext<{
  header: HTMLDivElement | null
  keyboardInset: number | null
}>({ header: null, keyboardInset: null })
