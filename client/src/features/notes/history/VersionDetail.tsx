import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { alpha } from '@mui/material/styles'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useMemo, useRef, useState } from 'react'
import { ApiError } from '../../../services/http'
import { CopyButton } from '../../../shared/ui/CopyButton'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert'
import { useFreeNoteDetail } from '../../free-notes/useFreeNoteQueries'
import type { useFreeNotesScope } from '../../free-notes/useFreeNotesScope'
import { NoteEditor } from '../editor/NoteEditor'
import { restoreNoteVersion, versionQuery, type NoteVersion } from '../notesApi'
import { useNotesContext } from '../notesContext'
import { lineDiff } from './lineDiff'
import { noteDocumentLines, noteDocumentText } from './noteDocumentText'
import { versionDate } from './versionDates'

type Scope = ReturnType<typeof useFreeNotesScope>

export function VersionDetail({
  id,
  scope,
  openTab,
}: {
  id: string
  scope: Scope
  openTab?: () => void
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
  return <LoadedVersion key={id} version={query.data} scope={scope} openTab={openTab} />
}

function LoadedVersion({
  version,
  scope,
  openTab,
}: {
  version: NoteVersion
  scope: Scope
  openTab?: () => void
}) {
  const notes = useNotesContext()
  const queryClient = useQueryClient()
  const current = useFreeNoteDetail(scope, version.noteId, true)
  const [mode, setMode] = useState(openTab ? 'changes' : 'version')
  const [confirmedRevision, setConfirmedRevision] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [reloading, setReloading] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [restored, setRestored] = useState(false)
  const request = useRef(false)
  const dialogTitle = useId()
  const dialogDescription = useId()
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

  const currentDocument = current.data?.document
  const lines = useMemo(() => {
    if (!currentDocument || mode !== 'changes') return []
    return lineDiff(noteDocumentLines(version.document), noteDocumentLines(currentDocument))
  }, [version.document, currentDocument, mode])

  const restore = async () => {
    if (!scope.canWrite || confirmedRevision === undefined || request.current) return
    request.current = true
    setBusy(true)
    setError(null)
    setRestored(false)
    try {
      const saved = await notes?.flushNote(version.noteId)
      const updated = await scope.mutate((options) =>
        restoreNoteVersion(scope.space, version.id, saved?.revision ?? confirmedRevision, options),
      )
      scope.invalidate(updated.id)
      void queryClient.invalidateQueries({ queryKey: [...scope.key, 'note-versions'] })
      void queryClient.invalidateQueries({ queryKey: [...scope.key, 'versions', updated.id] })
      if (scope.isCurrent()) {
        setRestored(true)
        void current.refetch()
      }
    } catch (failure) {
      if (scope.isCurrent()) setError(failure)
    } finally {
      request.current = false
      setConfirmedRevision(undefined)
      setBusy(false)
    }
  }

  const reload = async () => {
    setReloading(true)
    const result = await current.refetch()
    if (scope.isCurrent() && result.isSuccess) setError(null)
    setReloading(false)
  }
  const copy = (
    <CopyButton text={() => noteDocumentText(version.document)} aria-label="Copiar texto">
      Copiar texto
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
      {conflict ? (
        <Alert severity="warning">
          La nota cambió en otro dispositivo
          <Button disabled={reloading} onClick={() => void reload()}>
            Recargar
          </Button>
          <CopyButton
            text={() => noteDocumentText(version.document)}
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
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', py: 1.5 }}>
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
          current.data && (
            <>
              {lines.every(({ kind }) => kind === 'equal') && (
                <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 1 }}>
                  Sin cambios en el texto
                </Typography>
              )}
              <Box sx={{ fontFamily: '"Roboto Mono", monospace', fontSize: '0.875rem' }}>
                {lines.map(({ kind, text }, index) => (
                  <Box
                    key={index}
                    sx={(theme) => ({
                      display: 'grid',
                      gridTemplateColumns: '3ch 2ch minmax(0, 1fr)',
                      gap: 1,
                      px: 2,
                      minHeight: '1.6em',
                      color:
                        kind === 'added'
                          ? 'success.light'
                          : kind === 'removed'
                            ? 'error.light'
                            : 'text.primary',
                      bgcolor:
                        kind === 'equal'
                          ? undefined
                          : alpha(theme.palette[kind === 'added' ? 'success' : 'error'].main, 0.12),
                    })}
                  >
                    <Box
                      component="span"
                      aria-hidden
                      color="text.secondary"
                      sx={{ textAlign: 'right' }}
                    >
                      {index + 1}
                    </Box>
                    <Box
                      component="span"
                      aria-label={
                        kind === 'added' ? 'Agregada' : kind === 'removed' ? 'Quitada' : undefined
                      }
                    >
                      {kind === 'added' ? '+' : kind === 'removed' ? '−' : ''}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        textDecoration: kind === 'removed' ? 'line-through' : undefined,
                      }}
                    >
                      {text}
                    </Box>
                  </Box>
                ))}
              </Box>
            </>
          )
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
        }}
      >
        <Button
          variant="contained"
          disabled={!canRestore}
          onClick={() => setConfirmedRevision(current.data?.revision)}
        >
          Restaurar como actual
        </Button>
        {openTab && (
          <Button variant="outlined" onClick={openTab}>
            Abrir en pestaña
          </Button>
        )}
        {copy}
      </Stack>
      {confirmedRevision !== undefined && (
        <Dialog
          open
          onClose={() => {
            if (!busy) setConfirmedRevision(undefined)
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
            <Button autoFocus disabled={busy} onClick={() => setConfirmedRevision(undefined)}>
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
