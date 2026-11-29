import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { useId } from 'react'
import { ErrorAlert } from '../../shared/ui/ErrorAlert'

export function DeleteNoteDialog({
  title,
  busy,
  error,
  cancel,
  remove,
}: {
  title: string
  busy: boolean
  error: unknown
  cancel: () => void
  remove: () => void
}) {
  const heading = useId()
  const description = useId()
  return (
    <Dialog
      open
      slotProps={{ paper: { role: 'alertdialog' } }}
      aria-labelledby={heading}
      aria-describedby={description}
      onClose={busy ? undefined : cancel}
    >
      <DialogTitle id={heading}>¿Eliminar «{title}»?</DialogTitle>
      <DialogContent>
        <p id={description}>
          Se borran la nota y sus versiones del historial. No se puede deshacer.
        </p>
        {error != null && <ErrorAlert error={error} />}
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={cancel} disabled={busy}>
          Cancelar
        </Button>
        <Button color="error" onClick={remove} disabled={busy}>
          Eliminar
        </Button>
      </DialogActions>
    </Dialog>
  )
}
