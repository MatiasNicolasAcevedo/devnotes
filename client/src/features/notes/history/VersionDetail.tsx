import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { JSONContent } from '@tiptap/react'
import { useId, useRef, useState } from 'react'
import { ApiError } from '../../../services/http'
import { CopyButton } from '../../../shared/ui/CopyButton'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert'
import { useFreeNoteDetail } from '../useFreeNoteQueries'
import type { useFreeNotesScope } from '../useFreeNotesScope'
import { NoteEditor } from '../editor/NoteEditor'
import {
  freeNoteInput,
  restoreNoteVersion,
  versionQuery,
  type FreeNote,
  type NoteVersion,
} from '../notesApi'
import { useNotesContext } from '../notesContext'
import { noteDocumentText } from './noteDocumentText'
import { VersionChanges } from './VersionChanges'
import { versionDate } from './versionDates'

type Scope = ReturnType<typeof useFreeNotesScope>

export function VersionDetail({
  id,
  scope,
  openTab,
  phoneHistory = false,
  initialMode = openTab ? 'changes' : 'version',
}: {
  id: string
  scope: Scope
  openTab?: () => void
  phoneHistory?: boolean
  initialMode?: 'changes' | 'version'
}) {
  const query = useQuery(versionQuery(scope, id))
  if (query.isError) {
    return query.error instanceof ApiError && query.error.status === 404 ? (
      <Alert severity="info">Esta versión ya no está disponible.</Alert>
    ) : (
      <ErrorAlert
        error={query.error}
        title="No se pudo cargar la versión"
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (!query.data)
    return (
      <Typography role="status" sx={{ p: 2 }}>
        Cargando versión…
      </Typography>
    )
  return (
    <LoadedVersion
      key={id}
      version={query.data}
      scope={scope}
      openTab={openTab}
      initialMode={initialMode}
      phoneHistory={phoneHistory}
    />
  )
}

function LoadedVersion({
  version,
  scope,
  openTab,
  initialMode,
  phoneHistory,
}: {
  version: NoteVersion
  scope: Scope
  openTab?: () => void
  phoneHistory: boolean
  initialMode: 'changes' | 'version'
}) {
  const notes = useNotesContext()
  const queryClient = useQueryClient()
  const current = useFreeNoteDetail(scope, version.noteId, true)
  const [mode, setMode] = useState(initialMode)
  const [confirmedNote, setConfirmedNote] = useState<FreeNote>()
  const [busy, setBusy] = useState(false)
  const [reloading, setReloading] = useState(false)
  const [failure, setFailure] = useState<{ error: unknown; document: FreeNote['document'] }>()
  const [restored, setRestored] = useState(false)
  const request = useRef(false)
  const dialogTitle = useId()
  const dialogDescription = useId()
  const error = failure?.error
  const conflict = error instanceof ApiError && error.status === 409
  const unavailable = error instanceof ApiError && error.status === 404
  const canRestore =
    scope.canWrite &&
    !!current.data &&
    !current.isError &&
    !current.isFetching &&
    !busy &&
    !reloading &&
    !conflict &&
    !unavailable

  const restore = async () => {
    if (!scope.canWrite || !confirmedNote || request.current) return
    request.current = true
    setBusy(true)
    setFailure(undefined)
    setRestored(false)
    let work = confirmedNote
    let unsavedDocument: JSONContent | undefined
    try {
      const pending = notes?.flushNote(version.noteId)
      unsavedDocument = pending?.draft
      work = (await pending?.saved) ?? work
      unsavedDocument = undefined
      const updated = await scope.mutate((options) =>
        restoreNoteVersion(scope.space, version.id, work.revision, options),
      )
      scope.invalidate(updated.id)
      void queryClient.invalidateQueries({ queryKey: [...scope.key, 'note-versions'] })
      void queryClient.invalidateQueries({ queryKey: [...scope.key, 'versions', updated.id] })
      if (scope.isCurrent()) {
        setRestored(true)
        void current.refetch()
      }
    } catch (error) {
      if (scope.isCurrent()) {
        const draft =
          unsavedDocument && error instanceof ApiError && error.status === 409
            ? freeNoteInput.shape.document.safeParse(unsavedDocument)
            : undefined
        setFailure({ error, document: draft?.success ? draft.data : work.document })
      }
    } finally {
      request.current = false
      setConfirmedNote(undefined)
      setBusy(false)
    }
  }

  const reload = async () => {
    setReloading(true)
    const result = await current.refetch()
    if (scope.isCurrent() && result.isSuccess) setFailure(undefined)
    setReloading(false)
  }
  const copy = (
    <CopyButton text={() => noteDocumentText(version.document)} aria-label="Copiar texto">
      {phoneHistory ? 'Copiar' : 'Copiar texto'}
    </CopyButton>
  )
  const showCurrentError = current.isError && (mode === 'changes' || conflict || !openTab)

  return (
    <Stack sx={{ flex: 1, minWidth: 0, minHeight: 0 }}>
      <Stack
        direction="row"
        useFlexGap
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          p: { xs: 1.5, sm: 2 },
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography component="h2" variant="h6">
            {version.noteTitle} · versión del {versionDate(version.savedAt)}
          </Typography>
          {openTab && mode === 'changes' && (
            <Typography variant="body2" color="text.secondary">
              Comparada con el contenido actual de la nota
            </Typography>
          )}
        </Box>
        {openTab && (
          <Box
            role="group"
            aria-label="Modo de vista"
            sx={{
              display: 'flex',
              gap: 0.5,
              p: 0.25,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              ...(phoneHistory && { '& button': { minHeight: 44 } }),
            }}
          >
            <Button
              size="small"
              aria-pressed={mode === 'changes'}
              variant={mode === 'changes' ? 'outlined' : 'text'}
              onClick={() => setMode('changes')}
            >
              Cambios
            </Button>
            <Button
              size="small"
              aria-pressed={mode === 'version'}
              variant={mode === 'version' ? 'outlined' : 'text'}
              onClick={() => setMode('version')}
            >
              Solo esta versión
            </Button>
          </Box>
        )}
      </Stack>
      {conflict && failure ? (
        <Alert severity="warning">
          La nota cambió en otro dispositivo
          <Button disabled={reloading} onClick={() => void reload()}>
            Recargar
          </Button>
          <CopyButton
            text={() => noteDocumentText(failure.document)}
            aria-label="Copiar mi texto"
          />
        </Alert>
      ) : unavailable ? (
        <Alert severity="info">Esta versión o su nota ya no está disponible.</Alert>
      ) : (
        error != null && <ErrorAlert error={error} title="No se pudo restaurar la versión" />
      )}
      {restored && (
        <Alert severity="success" role="status">
          Versión restaurada
        </Alert>
      )}
      {showCurrentError && (
        <ErrorAlert
          error={current.error}
          title="No se pudo cargar la nota actual"
          onRetry={() => void reload()}
        />
      )}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          py: 1.5,
        }}
      >
        {mode === 'version' ? (
          <NoteEditor
            initialContent={version.document}
            readOnly
            aria-label="Versión de solo lectura"
          />
        ) : !current.data && current.isPending ? (
          <Typography role="status" sx={{ px: 2 }}>
            Cargando la nota actual…
          </Typography>
        ) : (
          current.data && <VersionChanges before={version.document} after={current.data.document} />
        )}
      </Box>
      <Stack
        direction="row"
        useFlexGap
        sx={{
          alignItems: 'center',
          gap: 1,
          flexWrap: 'wrap',
          px: { xs: 1.5, sm: 2 },
          py: 1.5,
          borderTop: 1,
          borderColor: 'divider',
          ...(phoneHistory && { gap: 0.5, px: 1, '& button': { minHeight: 44 } }),
        }}
      >
        <Button
          variant="contained"
          disabled={!canRestore}
          onClick={() => setConfirmedNote(current.data)}
        >
          {phoneHistory ? 'Restaurar' : 'Restaurar como actual'}
        </Button>
        {openTab && (
          <Button variant="outlined" onClick={openTab}>
            Abrir en pestaña
          </Button>
        )}
        {copy}
      </Stack>
      {confirmedNote && (
        <Dialog
          open
          onClose={() => {
            if (!busy) setConfirmedNote(undefined)
          }}
          aria-labelledby={dialogTitle}
          aria-describedby={dialogDescription}
          slotProps={{ paper: { role: 'alertdialog' } }}
        >
          <DialogTitle id={dialogTitle}>¿Restaurar esta versión?</DialogTitle>
          <DialogContent id={dialogDescription}>
            El contenido actual se guarda antes como versión.
          </DialogContent>
          <DialogActions>
            <Button autoFocus disabled={busy} onClick={() => setConfirmedNote(undefined)}>
              Cancelar
            </Button>
            <Button disabled={busy || !scope.canWrite} onClick={() => void restore()}>
              {busy ? 'Restaurando…' : 'Restaurar'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Stack>
  )
}
