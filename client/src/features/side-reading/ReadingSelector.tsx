import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { fetchNoteVersions } from '../notes/notesApi'
import { useFreeNoteList } from '../notes/useFreeNoteQueries'
import { useFreeNotesScope } from '../notes/useFreeNotesScope'
import { readingVersionTitle, type ReadingSource } from './sideReadingContext'

export function ReadingSelector({
  excludeNoteId,
  onSelect,
  onClose,
}: {
  excludeNoteId?: string
  onSelect: (source: ReadingSource) => void
  onClose: () => void
}) {
  const title = useId()
  const scope = useFreeNotesScope()
  const versions = useInfiniteQuery({
    queryKey: [...scope.key, 'note-versions', 'list', null],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      fetchNoteVersions(scope.space, null, pageParam, {
        signal,
        sessionIsCurrent: scope.isCurrent,
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchOnMount: 'always',
  })
  const versionRows = versions.data?.pages.flatMap((page) => page.items) ?? []
  const saved = [...new Map(versionRows.map((row) => [row.id, row])).values()]
  const free = useFreeNoteList(scope, true)
  const freeRows = free.data?.pages.flatMap((result) => result.items) ?? []
  const freeNotes = [...new Map(freeRows.map((row) => [row.id, row])).values()].filter(
    (row) => row.id !== excludeNoteId,
  )

  return (
    <Dialog
      open
      disableRestoreFocus
      onClose={onClose}
      aria-labelledby={title}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id={title}>Elegir una consulta</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <section aria-label="Notas">
            <Typography component="h3" variant="subtitle1">
              Notas
            </Typography>
            {free.isPending && <Typography role="status">Cargando notas…</Typography>}
            {free.isError && (
              <Alert
                severity="error"
                action={<Button onClick={() => void free.refetch()}>Reintentar</Button>}
              >
                No se pudieron cargar las notas.
              </Alert>
            )}
            {free.isSuccess && freeNotes.length === 0 && (
              <Typography color="text.secondary">No hay otras notas.</Typography>
            )}
            <List disablePadding>
              {freeNotes.map(({ id, title }) => (
                <ListItem disableGutters disablePadding key={id}>
                  <Button
                    fullWidth
                    sx={{
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      overflowWrap: 'anywhere',
                    }}
                    onClick={() => onSelect({ kind: 'note', id, title })}
                  >
                    {title}
                  </Button>
                </ListItem>
              ))}
            </List>
            {free.hasNextPage && (
              <Button disabled={free.isFetchingNextPage} onClick={() => void free.fetchNextPage()}>
                Cargar más notas
              </Button>
            )}
          </section>
          <section aria-label="Versiones guardadas">
            <Typography component="h3" variant="subtitle1">
              Versiones guardadas
            </Typography>
            {versions.isPending && <Typography role="status">Cargando versiones…</Typography>}
            {versions.isError && (
              <Alert
                severity="error"
                action={<Button onClick={() => void versions.refetch()}>Reintentar</Button>}
              >
                No se pudieron cargar las versiones.
              </Alert>
            )}
            {versions.isSuccess && saved.length === 0 && (
              <Typography color="text.secondary">No hay versiones guardadas.</Typography>
            )}
            <List disablePadding>
              {saved.map((version) => (
                <ListItem disableGutters disablePadding key={version.id}>
                  <Button
                    fullWidth
                    sx={{
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      overflowWrap: 'anywhere',
                    }}
                    onClick={() =>
                      onSelect({
                        kind: 'version',
                        id: version.id,
                        title: readingVersionTitle(version),
                      })
                    }
                  >
                    {readingVersionTitle(version)}
                  </Button>
                </ListItem>
              ))}
            </List>
            {versions.hasNextPage && (
              <Button
                disabled={versions.isFetchingNextPage}
                onClick={() => void versions.fetchNextPage()}
              >
                Cargar más versiones
              </Button>
            )}
          </section>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
      </DialogActions>
    </Dialog>
  )
}
