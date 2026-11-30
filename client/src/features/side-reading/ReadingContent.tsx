import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ApiError } from '../../services/http'
import { CopyButton } from '../../shared/ui/CopyButton'
import { NoteEditor } from '../notes/editor/NoteEditor'
import { noteDocumentText } from '../notes/history/noteDocumentText'
import { versionQuery, type FreeNoteDocument } from '../notes/notesApi'
import { useFreeNoteDetail } from '../notes/useFreeNoteQueries'
import { useFreeNotesScope } from '../notes/useFreeNotesScope'
import { readingVersionTitle } from './sideReadingContext'

function ReadingResult({
  pending,
  error,
  onChange,
  retry,
  children,
}: {
  pending: boolean
  error: Error | null
  onChange: () => void
  retry: () => void
  children: ReactNode
}) {
  if (pending)
    return (
      <Typography role="status" sx={{ p: 1.5 }}>
        Cargando consulta…
      </Typography>
    )
  if (error instanceof ApiError && error.status === 404)
    return (
      <Alert severity="info" action={<Button onClick={onChange}>Elegir otra nota</Button>}>
        La consulta ya no está disponible.
      </Alert>
    )
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={retry}>Reintentar</Button>}>
        No se pudo cargar la consulta.
      </Alert>
    )
  return children
}

type ReadingProps = {
  id: string
  onChange: () => void
  header: (title: string) => ReactNode
  fallbackTitle: string
}

export function VersionReading({ id, onChange, header, fallbackTitle }: ReadingProps) {
  const scope = useFreeNotesScope()
  const query = useQuery({ ...versionQuery(scope, id), refetchOnMount: 'always' })
  const version = query.data
  return (
    <>
      {header(version ? readingVersionTitle(version) : fallbackTitle)}
      <ReadingResult
        pending={query.isPending || (query.isFetching && !query.isFetchedAfterMount)}
        error={query.error}
        retry={() => void query.refetch()}
        onChange={onChange}
      >
        {version && <ReadingDocument document={version.document} label="Versión en consulta" />}
      </ReadingResult>
    </>
  )
}

function ReadingDocument({ document, label }: { document: FreeNoteDocument; label: string }) {
  return (
    <>
      <NoteEditor initialContent={document} readOnly fillHeight aria-label={label} />
      <Box sx={{ px: 1, pb: 0.5 }}>
        <CopyButton aria-label="Copiar texto" text={() => noteDocumentText(document)}>
          Copiar texto
        </CopyButton>
      </Box>
    </>
  )
}

export function NoteReading({ id, onChange, header, fallbackTitle }: ReadingProps) {
  const scope = useFreeNotesScope()
  const query = useFreeNoteDetail(scope, id, true)
  const note = query.data
  return (
    <>
      {header(note?.title ?? fallbackTitle)}
      <ReadingResult
        pending={query.isPending || (query.isFetching && !query.isFetchedAfterMount)}
        error={query.error}
        retry={() => void query.refetch()}
        onChange={onChange}
      >
        {note && (
          <ReadingDocument key={note.revision} document={note.document} label="Nota en consulta" />
        )}
      </ReadingResult>
    </>
  )
}
