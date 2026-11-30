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
  viewUpdatedNote,
}: {
  title: string
  busy: boolean
  error: unknown
  cancel: () => void
  remove: () => void
  viewUpdatedNote?: () => void
}) {
  const heading = useId()
  const description = useId()
  return (
    <Dialog
      open
      slotProps={{
        paper: {
          role: 'alertdialog',
          sx: {
            '@media (max-width: 599.95px)': {
              m: 2,
              '& .MuiButton-root': { minHeight: 44, minWidth: 44 },
            },
          },
        },
      }}
      aria-labelledby={heading}
      aria-describedby={description}
      onClose={busy ? undefined : cancel}
    >
      <DialogTitle id={heading}>¿Eliminar «{title}»?</DialogTitle>
      <DialogContent>
        <p id={description}>
          {viewUpdatedNote
            ? 'La nota cambió en otro dispositivo. Revisá la nota actualizada antes de volver a confirmar.'
            : 'Se borran la nota y sus versiones del historial. No se puede deshacer.'}
        </p>
        {error != null && <ErrorAlert error={error} />}
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={cancel} disabled={busy}>
          Cancelar
        </Button>
        {viewUpdatedNote ? (
          <Button onClick={viewUpdatedNote} disabled={busy}>
            Ver nota actualizada
          </Button>
        ) : (
          <Button color="error" onClick={remove} disabled={busy}>
            Eliminar
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
