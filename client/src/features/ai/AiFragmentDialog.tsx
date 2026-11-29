import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../../services/http'
import { noteDocumentText } from '../notes/history/noteDocumentText'
import { fetchFreeNote, fetchFreeNotes } from '../notes/notesApi'
import { fetchReferenceItem } from '../reference/api'
import { useSpaceScope } from '../spaces/spaceContext'
import { countPoints, MAX_POINTS, type Excerpt } from './api'

export function AiFragmentDialog({
  close,
  attach,
}: {
  close: () => void
  attach: (value: Excerpt) => void
}) {
  const { owner, space } = useSpaceScope()
  const [id, setId] = useState('')
  const [range, setRange] = useState({ from: 0, to: 0 })
  const notes = useInfiniteQuery({
    queryKey: ['ai', owner, space, 'fragment-list'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchFreeNotes(space, pageParam, { signal }),
    getNextPageParam: (page) => page.next ?? undefined,
    retry: false,
    gcTime: 0,
  })
  const note = useQuery({
    queryKey: ['ai', owner, space, 'fragment-note', id],
    enabled: Boolean(id),
    async queryFn({ signal }) {
      const result = await fetchFreeNote(space, id, { signal })
      const referenceIds = new Set<string>()
      noteDocumentText(result.document, (id) => {
        referenceIds.add(id)
        return ''
      })
      const labels = new Map(
        await Promise.all(
          [...referenceIds].map(async (id) => {
            try {
              const reference = await fetchReferenceItem(space, id, { signal })
              return [id, '@' + reference.title] as const
            } catch (error) {
              if (error instanceof ApiError && error.status === 404)
                return [id, 'Referencia no disponible'] as const
              throw error
            }
          }),
        ),
      )
      return {
        revision: result.revision,
        text: noteDocumentText(
          result.document,
          (id) => labels.get(id) ?? 'Referencia no disponible',
        ),
      }
    },
    retry: false,
    gcTime: 0,
  })
  const selection = note.data?.text.slice(range.from, range.to) ?? ''
  function select() {
    if (note.data && selection.trim())
      attach({
        source: 'note',
        id,
        revision: note.data.revision,
        start: countPoints(note.data.text.slice(0, range.from)),
        text: selection,
      })
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={close} aria-labelledby="ai-fragment-title">
      <DialogTitle id="ai-fragment-title">Añadir fragmento</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <TextField
            autoFocus
            id="ai-fragment-note"
            label="Nota guardada"
            select
            value={id}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            onChange={(event) => {
              setId(event.target.value)
              setRange({ from: 0, to: 0 })
            }}
          >
            <option value="">Elegí una nota</option>
            {notes.data?.pages.flatMap((page) =>
              page.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              )),
            )}
          </TextField>
          {notes.hasNextPage && (
            <Button loading={notes.isFetchingNextPage} onClick={() => void notes.fetchNextPage()}>
              Cargar más notas
            </Button>
          )}
          {notes.isPending && <Typography role="status">Cargando notas…</Typography>}
          {notes.data && !notes.data.pages[0]?.items.length && (
            <Typography>No hay notas guardadas.</Typography>
          )}
          {(notes.isError || note.isError) && (
            <Alert severity="error">No se pudo leer la nota guardada.</Alert>
          )}
          {id && note.isPending && <Typography role="status">Abriendo nota…</Typography>}
          {note.data && (
            <TextField
              label="Texto guardado"
              value={note.data.text}
              multiline
              minRows={4}
              maxRows={10}
              helperText="Seleccioná el texto que querés compartir."
              slotProps={{ input: { readOnly: true } }}
              onSelect={(event) => {
                const field = event.target
                if (field instanceof HTMLTextAreaElement)
                  setRange({ from: field.selectionStart, to: field.selectionEnd })
              }}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cerrar</Button>
        <Button
          disabled={!selection.trim() || countPoints(selection) > MAX_POINTS}
          onClick={select}
        >
          Añadir la selección
        </Button>
      </DialogActions>
    </Dialog>
  )
}
