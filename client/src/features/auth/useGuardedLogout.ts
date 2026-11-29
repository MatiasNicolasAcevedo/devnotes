import { useNotesContext } from '../notes/notesContext'
import { useSession } from './sessionContext'

export function useGuardedLogout(confirm?: () => void) {
  const { logout } = useSession()
  const notes = useNotesContext()
  return () => {
    const proceed = confirm ?? logout
    if (notes) notes.leave(proceed)
    else proceed()
  }
}
