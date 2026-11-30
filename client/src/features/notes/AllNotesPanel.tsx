import Box from '@mui/material/Box'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { MoreIcon } from '../../shared/ui/icons'
import { useIsNarrow } from '../../shared/ui/useIsNarrow'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Popover from '@mui/material/Popover'
import SvgIcon from '@mui/material/SvgIcon'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import TextField from '@mui/material/TextField'
import { useId, useRef, useState } from 'react'
import { ErrorAlert } from '../../shared/ui/ErrorAlert'
import type { FreeNoteItem } from './notesApi'

export function AllNotesPanel({
  anchor,
  notes,
  ids,
  onClose,
  open,
  create,
  createUntitled,
  rename,
  viewVersions,
  move,
  remove,
  more,
  busy,
  canWrite,
  error,
  retry,
}: {
  anchor: HTMLButtonElement | null
  notes: FreeNoteItem[]
  ids: string[]
  onClose: () => void
  open: (id: string) => void
  create: (title: string) => void
  createUntitled: () => void
  rename: (id: string) => void
  viewVersions: (id: string) => void
  move: (id: string, to: number) => void
  remove: (note: FreeNoteItem) => void
  more?: () => void
  busy: boolean
  canWrite: boolean
  error: unknown
  retry: () => void
}) {
  const narrow = useIsNarrow()
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<{ anchor: HTMLButtonElement; note: FreeNoteItem } | null>(null)
  const [renameAfterClose, setRenameAfterClose] = useState<string | null>(null)
  const selectedIndex = menu ? ids.indexOf(menu.note.id) : -1
  const [search, setSearch] = useState('')
  const title = useId()
  const query = search.trim()
  const results = notes.filter((note) =>
    note.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  )
  const content = (
    <>
      {narrow ? (
        <Box
          onPointerDown={(event) => {
            if (
              event.pointerType !== 'touch' ||
              (event.target instanceof Element && event.target.closest('button'))
            )
              return
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
          onPointerUp={(event) => {
            const start = drag.current
            drag.current = null
            if (
              start?.id === event.pointerId &&
              event.clientY - start.y > 64 &&
              event.clientY - start.y > Math.abs(event.clientX - start.x)
            )
              onClose()
          }}
          sx={{ touchAction: 'none', flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
        >
          <Box
            aria-hidden
            sx={{
              mx: 'auto',
              mt: 1,
              width: 36,
              height: 4,
              borderRadius: 2,
              bgcolor: 'text.secondary',
            }}
          />
          <Box sx={{ display: 'flex', alignItems: 'center', pr: 1 }}>
            <DialogTitle id={title} sx={{ flex: 1, py: 1, px: 2 }}>
              Todas las notas
            </DialogTitle>
            <IconButton aria-label="Cerrar" onClick={onClose}>
              <span aria-hidden="true">×</span>
            </IconButton>
          </Box>
        </Box>
      ) : (
        <DialogTitle id={title}>Todas las notas</DialogTitle>
      )}
      <DialogContent
        sx={narrow ? { px: 2, pb: 'max(16px, env(safe-area-inset-bottom))' } : undefined}
      >
        <Box sx={narrow ? { display: 'flex', alignItems: 'center', gap: 1, pt: 0.5 } : undefined}>
          <TextField
            autoFocus={!narrow}
            size={narrow ? 'small' : 'medium'}
            fullWidth
            margin="dense"
            label="Buscar o crear nota…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || busy) return
              event.preventDefault()
              if (results[0]) open(results[0].id)
              else if (query && canWrite) create(query)
            }}
            slotProps={{ htmlInput: { maxLength: 160 } }}
            sx={narrow ? { minWidth: 0, '& .MuiInputBase-root': { minHeight: 44 } } : undefined}
          />
          {narrow && (
            <Button
              variant="contained"
              disabled={busy || !canWrite}
              onClick={createUntitled}
              sx={{ minWidth: 'max-content' }}
            >
              Nueva
            </Button>
          )}
        </Box>
        {error != null && <ErrorAlert error={error} onRetry={retry} />}
        <List>
          {results.map((note) => (
            <ListItem
              key={note.id}
              disablePadding
              sx={narrow ? { borderBottom: 1, borderColor: 'divider' } : undefined}
              secondaryAction={
                narrow ? (
                  <IconButton
                    aria-label={`Acciones de ${note.title}`}
                    aria-haspopup="menu"
                    aria-expanded={menu?.note.id === note.id}
                    onClick={(event) => setMenu({ anchor: event.currentTarget, note })}
                  >
                    <MoreIcon />
                  </IconButton>
                ) : (
                  <IconButton
                    aria-label={`Eliminar ${note.title}`}
                    color="error"
                    onClick={() => remove(note)}
                  >
                    <SvgIcon fontSize="small">
                      <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zm13-15h-3.5l-1-1h-5l-1 1H5v2h14z" />
                    </SvgIcon>
                  </IconButton>
                )
              }
            >
              <ListItemButton
                onClick={() => open(note.id)}
                sx={narrow ? { minHeight: 52, pl: 0.5 } : undefined}
              >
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
        {menu && (
          <Menu anchorEl={menu.anchor} open onClose={() => setMenu(null)}>
            <MenuItem
              onClick={() => {
                setMenu(null)
                open(menu.note.id)
              }}
            >
              Abrir
            </MenuItem>
            <MenuItem
              disabled={!canWrite}
              onClick={() => {
                setMenu(null)
                setRenameAfterClose(menu.note.id)
              }}
            >
              Renombrar
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenu(null)
                viewVersions(menu.note.id)
              }}
            >
              Ver versiones
            </MenuItem>
            {selectedIndex >= 0 && (
              <MenuItem
                disabled={selectedIndex === 0}
                onClick={() => {
                  move(menu.note.id, selectedIndex - 1)
                  setMenu(null)
                }}
              >
                Subir
              </MenuItem>
            )}
            {selectedIndex >= 0 && (
              <MenuItem
                disabled={selectedIndex === ids.length - 1}
                onClick={() => {
                  move(menu.note.id, selectedIndex + 1)
                  setMenu(null)
                }}
              >
                Bajar
              </MenuItem>
            )}
            <MenuItem
              disabled={!canWrite}
              sx={{ color: 'error.light' }}
              onClick={() => {
                setMenu(null)
                remove(menu.note)
              }}
            >
              Eliminar definitivamente
            </MenuItem>
          </Menu>
        )}
        {more && (
          <Button onClick={more} disabled={busy}>
            Cargar más
          </Button>
        )}
      </DialogContent>
    </>
  )
  return !narrow && renameAfterClose === null ? (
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
      open={renameAfterClose === null}
      onClose={onClose}
      aria-labelledby={title}
      fullWidth
      maxWidth="sm"
      slotProps={{
        transition: {
          onExited: () => {
            // Let the menu and panel finish restoring focus before opening the title field.
            if (renameAfterClose !== null) rename(renameAfterClose)
          },
        },
        container: { sx: { alignItems: 'flex-end' } },
        paper: {
          sx: {
            m: 0,
            width: '100%',
            height: '85dvh',
            maxHeight: '100%',
            borderTop: 1,
            borderColor: 'divider',
            borderRadius: '16px 16px 0 0',
            '& .MuiButton-root, & .MuiIconButton-root': { minWidth: 44, minHeight: 44 },
          },
        },
      }}
    >
      {content}
    </Dialog>
  )
}
