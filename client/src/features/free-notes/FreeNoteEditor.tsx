import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { Editor, JSONContent } from '@tiptap/react'
import { NoteEditor } from '../notes/editor/NoteEditor'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../services/http'
import { CopyButton } from '../../shared/ui/CopyButton'
import { newUuidV7 } from '../../shared/uuidV7'
import { ReadingWorkspace, type ReadingTools } from '../side-reading/ReadingWorkspace'

import {
  createFreeNote,
  fetchFreeNote,
  freeNoteInput,
  updateFreeNote,
  type FreeNote,
  type FreeNoteInput,
} from './api'
import {
  FREE_NOTE_CREATED_INTENT,
  useFreeNotesContext,
  useFreeNotesLinks,
} from './freeNotesContext'
import { useFreeNotesScope } from './useFreeNotesScope'

const emptyDocument: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] }
type Fields = { title: string; document: JSONContent }

export function FreeNoteEditor({
  note,
  reload,
}: {
  note?: FreeNote
  reload?: () => Promise<FreeNote | undefined>
}) {
  return (
    <ReadingWorkspace excludeFreeId={note?.id}>
      {(tools) => <FreeNoteForm note={note} reload={reload} readingTools={tools} />}
    </ReadingWorkspace>
  )
}

function FreeNoteForm({
  note,
  reload,
  readingTools,
}: {
  note?: FreeNote
  reload?: () => Promise<FreeNote | undefined>
  readingTools: ReadingTools | null
}) {
  const scope = useFreeNotesScope()
  const { noteHref } = useFreeNotesLinks()
  const navigate = useNavigate()
  const context = useFreeNotesContext()
  const setDraft = context?.setDraft
  const contentErrorId = useId()
  const reloadTitle = useId()
  const stored = useRef(note ? { id: note.id, revision: note.revision } : null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [destination, setDestination] = useState<string | null>(null)
  const [failure, setFailure] = useState<'conflict' | 'save' | 'reload' | null>(null)
  const [confirmReload, setConfirmReload] = useState(false)
  const inFlight = useRef(false)
  const attempt = useRef<{ id: string; input: FreeNoteInput; fingerprint: string } | null>(null)
  const {
    register,
    setValue,
    setError,
    clearErrors,
    reset,
    getValues,
    setFocus,
    formState: { isDirty, errors },
  } = useForm<Fields>({
    defaultValues: { title: note?.title ?? '', document: note?.document ?? emptyDocument },
  })

  const [editor, setEditor] = useState<Editor | null>(null)

  const save = async (openSaved = false) => {
    if (!scope.canWrite || inFlight.current || !editor) return false
    clearErrors()
    const parsed = freeNoteInput.safeParse(getValues())
    if (!parsed.success) {
      const titleError = parsed.error.issues.some((issue) => issue.path[0] === 'title')
      const documentError = parsed.error.issues.some((issue) => issue.path[0] === 'document')
      if (titleError)
        setError('title', { message: 'Escribí un título válido de 1 a 160 caracteres.' })
      if (documentError)
        setError('document', {
          message:
            'El formato o los caracteres del contenido son inválidos, o supera el tamaño permitido.',
        })
      if (titleError) setFocus('title')
      else editor.commands.focus()
      return false
    }
    inFlight.current = true
    setBusy(true)
    setFailure(null)
    try {
      const input = parsed.data
      let result: FreeNote
      if (stored.current) {
        const { id, revision } = stored.current
        result = await scope.mutate((options) =>
          updateFreeNote(scope.space, id, input, revision, options),
        )
      } else {
        const fingerprint = JSON.stringify(input)
        const creation = attempt.current ?? { id: newUuidV7(), input, fingerprint }
        attempt.current = creation
        result = await scope.mutate((options) =>
          createFreeNote(scope.space, creation.input, creation.id, options),
        )
        if (!scope.isCurrent()) return false
        // Resolve a possible lost POST response before persisting edits made since that attempt.
        if (creation.fingerprint !== fingerprint) {
          const { id, revision } = result
          stored.current = { id, revision }
          result = await scope.mutate((options) =>
            updateFreeNote(scope.space, id, input, revision, options),
          )
        }
      }
      if (!scope.isCurrent()) return false
      stored.current = { id: result.id, revision: result.revision }
      reset({ title: result.title, document: result.document })
      setSaved(true)
      scope.invalidate(result.id)
      if (!note && openSaved) setDestination(result.id)
      return true
    } catch (error) {
      if (scope.isCurrent()) {
        setFailure(
          error instanceof ApiError && error.status === 409 && stored.current ? 'conflict' : 'save',
        )
        if (!stored.current && error instanceof ApiError && [400, 409].includes(error.status))
          attempt.current = null
      }
      return false
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const saveRef = useRef(save)
  useLayoutEffect(() => {
    saveRef.current = save
  })
  const saveBeforeExit = useCallback(() => saveRef.current(), [])
  const pending = isDirty || busy
  useLayoutEffect(() => {
    if (!setDraft || !pending) return
    setDraft({ save: saveBeforeExit, busy })
    return () => setDraft(null)
  }, [setDraft, pending, saveBeforeExit, busy])

  useEffect(() => {
    if (destination && !context?.draft)
      void navigate(noteHref(`/free-notes/${destination}`), {
        replace: true,
        state: FREE_NOTE_CREATED_INTENT,
      })
  }, [context?.draft, destination, noteHref, navigate])

  useEffect(() => {
    if (!pending) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending])

  const loadLatest = async () => {
    setConfirmReload(false)
    const id = stored.current?.id
    if (!id || busy) return
    setBusy(true)
    try {
      const latest = reload
        ? await reload()
        : await fetchFreeNote(scope.space, id, { sessionIsCurrent: scope.isCurrent })
      if (!latest || !scope.isCurrent()) return
      stored.current = { id: latest.id, revision: latest.revision }
      reset({ title: latest.title, document: latest.document })
      editor?.commands.setContent(latest.document, { emitUpdate: false })
      setFailure(null)
      setSaved(false)
    } catch {
      if (scope.isCurrent()) setFailure('reload')
    } finally {
      setBusy(false)
    }
  }

  const { ref: titleRef, ...titleField } = register('title')
  const contentError =
    typeof errors.document?.message === 'string' ? errors.document.message : undefined
  return (
    <Stack
      component="form"
      noValidate
      spacing={1.5}
      sx={{
        maxHeight: 'var(--free-writing-height, none)',
        minHeight: 0,
        overflow: 'auto',
        px: 0.5,
      }}
      onSubmit={(event) => {
        event.preventDefault()
        if (event.target !== event.currentTarget) return
        void save(true)
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Button component={Link} to={noteHref('/free-notes')}>
          Libres
        </Button>
        <Typography component="h1" variant="h6" sx={{ flexGrow: 1 }}>
          {note ? 'Editar nota' : 'Nueva nota'}
        </Typography>
        <Button
          type="submit"
          variant="contained"
          disabled={!scope.canWrite || busy || (!!note && !isDirty)}
        >
          Guardar
        </Button>
      </Stack>
      {failure && (
        <Alert severity={failure === 'conflict' ? 'warning' : 'error'}>
          {failure === 'conflict'
            ? 'La nota cambió en otra sesión.'
            : failure === 'reload'
              ? 'No se pudo abrir la versión reciente.'
              : 'No se pudo guardar la nota libre.'}
          {(failure === 'conflict' || failure === 'reload') && (
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              <Button onClick={() => setConfirmReload(true)}>Abrir versión reciente</Button>
              <CopyButton
                text={() => editor?.getText({ blockSeparator: '\n' }) ?? ''}
                aria-label="Copiar texto local"
              />
            </Stack>
          )}
        </Alert>
      )}
      <TextField
        {...titleField}
        inputRef={titleRef}
        label="Título"
        autoFocus={!note}
        disabled={busy}
        error={!!errors.title}
        helperText={errors.title?.message}
        fullWidth
      />
      <Box aria-describedby={contentError ? contentErrorId : undefined}>
        <Typography component="div" variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          Contenido
        </Typography>
        <NoteEditor
          initialContent={note?.document ?? emptyDocument}
          onEditorReady={setEditor}
          onChange={(document) => setValue('document', document, { shouldDirty: true })}
          readOnly={busy || !scope.canWrite}
          toolsTriggerRef={readingTools?.triggerRef}
          extraTools={
            readingTools
              ? (close) =>
                  readingTools.href ? (
                    <MenuItem component={Link} to={readingTools.href} onClick={close}>
                      {readingTools.label}
                    </MenuItem>
                  ) : (
                    <MenuItem
                      onClick={() => {
                        close()
                        readingTools.open()
                      }}
                    >
                      {readingTools.label}
                    </MenuItem>
                  )
              : undefined
          }
          status={
            <Typography variant="caption" color="text.secondary" role="status">
              {busy
                ? 'Guardando…'
                : isDirty
                  ? 'Cambios sin guardar'
                  : saved || note
                    ? 'Guardada'
                    : ''}
            </Typography>
          }
          saveAiSource={async () => {
            if (isDirty || !stored.current) {
              if (!(await save())) return null
            }
            return stored.current ? { source: 'free', ...stored.current } : null
          }}
        />
        {contentError && (
          <Typography id={contentErrorId} role="alert" variant="caption" color="error">
            {contentError}
          </Typography>
        )}
      </Box>
      <Dialog
        open={confirmReload}
        aria-labelledby={reloadTitle}
        onClose={() => setConfirmReload(false)}
      >
        <DialogTitle id={reloadTitle}>
          ¿Descartar el borrador y abrir la versión reciente?
        </DialogTitle>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmReload(false)}>
            Seguir editando
          </Button>
          <Button color="warning" onClick={() => void loadLatest()}>
            Descartar y abrir
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
