import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogTitle from '@mui/material/DialogTitle'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useSession } from '../auth/sessionContext'
import { NotesContext, type NoteGuard } from './notesContext'
import { clearOpenTabs } from './useOpenTabs'

export function NotesProvider({ children }: { children: ReactNode }) {
  const { user, status } = useSession()
  const owner = user?.id
  const previous = useRef(owner)
  const guard = useRef<NoteGuard | null>(null)
  const running = useRef(false)
  const title = useId()
  const [confirm, setConfirm] = useState<{ proceed: () => void; cancel?: () => void } | null>(null)

  useLayoutEffect(() => {
    if (status === 'loading' || status === 'error') return
    if (!owner || (previous.current && previous.current !== owner)) clearOpenTabs()
    previous.current = owner
  }, [owner, status])

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!guard.current?.pending()) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])

  const pending = useCallback(() => guard.current?.pending() ?? false, [])
  const attach = useCallback((note: NoteGuard) => {
    guard.current = note
    return () => {
      if (guard.current === note) guard.current = null
    }
  }, [])
  const leave = useCallback((proceed: () => void, cancel?: () => void) => {
    if (running.current) {
      cancel?.()
      return
    }
    const note = guard.current
    if (!note?.pending()) {
      proceed()
      return
    }
    running.current = true
    void note
      .flush()
      .then(proceed, () => setConfirm({ proceed, cancel }))
      .finally(() => {
        running.current = false
      })
  }, [])

  const cancel = () => {
    confirm?.cancel?.()
    setConfirm(null)
  }
  return (
    <NotesContext.Provider value={{ attach, pending, leave }}>
      {children}
      <Dialog
        open={!!confirm}
        onClose={cancel}
        aria-labelledby={title}
        slotProps={{ paper: { role: 'alertdialog' } }}
      >
        <DialogTitle id={title}>Hay cambios sin guardar</DialogTitle>
        <DialogActions>
          <Button autoFocus onClick={cancel}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              guard.current?.discard()
              setConfirm(null)
              confirm?.proceed()
            }}
          >
            Descartar
          </Button>
          <Button
            onClick={() => {
              setConfirm(null)
              if (confirm) leave(confirm.proceed, confirm.cancel)
            }}
          >
            Reintentar
          </Button>
        </DialogActions>
      </Dialog>
    </NotesContext.Provider>
  )
}
