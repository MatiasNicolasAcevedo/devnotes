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
import type { Space } from '../spaces/space'
import { NotesContext, type NoteGuard } from './notesContext'
import { clearOpenTabs, OpenTabsContext, useOpenTabs } from './useOpenTabs'

export function ScopedNoteTabs({
  owner,
  space,
  children,
}: {
  owner: string
  space: Space
  children: ReactNode
}) {
  const tabs = useOpenTabs(space, owner)
  return <OpenTabsContext.Provider value={tabs}>{children}</OpenTabsContext.Provider>
}

type LeaveAction = { proceed: () => void; cancel?: () => void }

export function NotesProvider({ children }: { children: ReactNode }) {
  const { user, status } = useSession()
  const owner = user?.id
  const previous = useRef(owner)
  const guard = useRef<NoteGuard | null>(null)
  const running = useRef<{ action: LeaveAction } | null>(null)
  const title = useId()
  const [failed, setFailed] = useState<{ action: LeaveAction; owner: string | undefined } | null>(
    null,
  )
  const confirm = failed?.owner === owner ? failed?.action : null

  useLayoutEffect(() => {
    if (status === 'loading' || status === 'error') return
    if (!owner || (previous.current && previous.current !== owner)) clearOpenTabs()
    if (previous.current !== owner) running.current = null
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
  const flushNote = useCallback((id: string) => {
    const note = guard.current
    if (note?.id !== id || !note.pending()) return
    return { draft: note.draftDocument(), saved: note.flush() }
  }, [])
  const attach = useCallback((note: NoteGuard) => {
    guard.current = note
    return () => {
      if (guard.current === note) guard.current = null
    }
  }, [])
  const leave = useCallback((proceed: () => void, cancel?: () => void) => {
    const action = { proceed, cancel }
    if (running.current) {
      // React Router reemplaza el destino bloqueado al recibir otra navegación.
      // Una acción local sustituye el destino anterior y cancela ese bloqueo.
      if (!cancel) running.current.action.cancel?.()
      running.current.action = action
      return
    }
    const note = guard.current
    if (!note?.pending()) {
      proceed()
      return
    }
    const transition = { action }
    running.current = transition
    const finish = (saved: boolean) => {
      if (running.current !== transition) return
      running.current = null
      if (saved) transition.action.proceed()
      else setFailed({ action: transition.action, owner: previous.current })
    }
    void note.flush().then(
      () => finish(true),
      () => finish(false),
    )
  }, [])

  const cancel = () => {
    confirm?.cancel?.()
    setFailed(null)
  }
  return (
    <NotesContext.Provider value={{ attach, pending, leave, flushNote }}>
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
              setFailed(null)
              confirm?.proceed()
            }}
          >
            Descartar
          </Button>
          <Button
            onClick={() => {
              setFailed(null)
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
