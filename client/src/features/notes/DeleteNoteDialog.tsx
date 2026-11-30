import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Box from '@mui/material/Box'
import SvgIcon from '@mui/material/SvgIcon'
import { useIsNarrow } from '../../shared/ui/useIsNarrow'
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
  const narrow = useIsNarrow()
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
      <DialogTitle id={heading}>
        {narrow && (
          <Box
            sx={{
              display: 'grid',
              placeItems: 'center',
              width: 44,
              height: 44,
              borderRadius: '50%',
              mb: 1.5,
              backgroundColor: 'rgba(255, 107, 107, 0.12)',
              color: 'error.light',
            }}
          >
            <SvgIcon fontSize="small">
              <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zm13-15h-3.5l-1-1h-5l-1 1H5v2h14z" />
            </SvgIcon>
          </Box>
        )}
        ¿Eliminar «{title}»?
      </DialogTitle>
      <DialogContent>
        <p id={description}>
          {viewUpdatedNote
            ? 'La nota cambió en otro dispositivo. Revisá la nota actualizada antes de volver a confirmar.'
            : 'Se borran la nota y sus versiones del historial. No se puede deshacer.'}
        </p>
        {narrow && !viewUpdatedNote && (
          <Box component="p" sx={{ color: 'text.secondary', my: 0 }}>
            Para quitarla de la vista, cerrá la pestaña. La nota sigue guardada.
          </Box>
        )}
        {error != null && <ErrorAlert error={error} />}
      </DialogContent>
      <DialogActions sx={narrow ? { px: 3, pb: 2 } : undefined}>
        <Button variant={narrow ? 'outlined' : 'text'} autoFocus onClick={cancel} disabled={busy}>
          Cancelar
        </Button>
        {viewUpdatedNote ? (
          <Button onClick={viewUpdatedNote} disabled={busy}>
            Ver nota actualizada
          </Button>
        ) : (
          <Button
            variant={narrow ? 'contained' : 'text'}
            color="error"
            onClick={remove}
            disabled={busy}
          >
            Eliminar
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
