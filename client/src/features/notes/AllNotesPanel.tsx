import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Popover from '@mui/material/Popover'
import SvgIcon from '@mui/material/SvgIcon'
import useMediaQuery from '@mui/material/useMediaQuery'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import TextField from '@mui/material/TextField'
import { useId, useState } from 'react'
import { ErrorAlert } from '../../shared/ui/ErrorAlert'
import type { FreeNoteItem } from './notesApi'

export function AllNotesPanel({
  anchor,
  notes,
  ids,
  onClose,
  open,
  create,
  remove,
  more,
  busy,
  error,
  retry,
}: {
  anchor: HTMLButtonElement | null
  notes: FreeNoteItem[]
  ids: string[]
  onClose: () => void
  open: (id: string) => void
  create: (title: string) => void
  remove: (note: FreeNoteItem) => void
  more?: () => void
  busy: boolean
  error: unknown
  retry: () => void
}) {
  const [search, setSearch] = useState('')
  const title = useId()
  const query = search.trim()
  const results = notes.filter((note) =>
    note.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  )
  const desktop = useMediaQuery('(min-width: 600px)', { noSsr: true })
  const content = (
    <>
      <DialogTitle id={title}>Todas las notas</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          label="Buscar o crear nota…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || busy) return
            event.preventDefault()
            if (results[0]) open(results[0].id)
            else if (query) create(query)
          }}
          slotProps={{ htmlInput: { maxLength: 160 } }}
        />
        {error != null && <ErrorAlert error={error} onRetry={retry} />}
        <List>
          {results.map((note) => (
            <ListItem
              key={note.id}
              disablePadding
              secondaryAction={
                <IconButton
                  aria-label={`Eliminar ${note.title}`}
                  color="error"
                  onClick={() => remove(note)}
                >
                  <SvgIcon fontSize="small">
                    <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zm13-15h-3.5l-1-1h-5l-1 1H5v2h14z" />
                  </SvgIcon>
                </IconButton>
              }
            >
              <ListItemButton onClick={() => open(note.id)}>
                <ListItemText
                  primary={note.title}
                  secondary={
                    new Date(note.updatedAt).toLocaleString('es-AR') +
                    (ids.includes(note.id) ? ' · abierta' : '')
                  }
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
        {more && (
          <Button onClick={more} disabled={busy}>
            Cargar más
          </Button>
        )}
      </DialogContent>
    </>
  )
  return desktop ? (
    <Popover
      open
      onClose={onClose}
      anchorEl={anchor}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': title,
          sx: { width: 360, mt: 0.5 },
        },
      }}
    >
      {content}
    </Popover>
  ) : (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby={title}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { m: 1, width: 'calc(100% - 16px)' } } }}
    >
      {content}
    </Dialog>
  )
}
