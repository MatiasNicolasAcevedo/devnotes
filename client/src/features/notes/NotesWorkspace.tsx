import './noteTabs.css'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import { createPortal } from 'react-dom'
import { MoreIcon } from '../../shared/ui/icons'
import { useCopyToClipboard } from '../../shared/ui/useCopyToClipboard'
import { useIsNarrow } from '../../shared/ui/useIsNarrow'
import { referenceKeys } from '../reference/useReferenceItems'
import type { ReferenceItem } from '../reference/api'
import { noteEditorText } from './editor/noteEditorText'
import { NotePhoneContext } from './notePhoneContext'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { ApiError } from '../../services/http'
import { CopyButton } from '../../shared/ui/CopyButton'
import { ErrorAlert } from '../../shared/ui/ErrorAlert'
import { visuallyHidden } from '../../shared/ui/visuallyHidden'
import { newUuidV7 } from '../../shared/uuidV7'
import { useSession } from '../auth/sessionContext'
import { freeNoteDetailKey, useFreeNoteList } from './useFreeNoteQueries'
import { useFreeNotesScope } from './useFreeNotesScope'
import { ReadingWorkspace } from '../side-reading/ReadingWorkspace'
import { useOptionalActiveSpace, useSpaceHref } from '../spaces/spaceContext'
import { AllNotesPanel } from './AllNotesPanel'
import { DeleteNoteDialog } from './DeleteNoteDialog'
import { NoteEditor } from './editor/NoteEditor'
import { VersionDetail } from './history/VersionDetail'
import { versionDate } from './history/versionDates'
import { NoteTabs } from './NoteTabs'
import { SaveVersionButton } from './SaveVersionButton'
import {
  createFreeNote,
  deleteFreeNote,
  fetchFreeNote,
  fetchLatestNoteVersion,
  freeNoteInput,
  saveNoteVersion,
  versionQuery,
  type FreeNote,
  type FreeNoteInput,
  type FreeNoteItem,
} from './notesApi'
import { useNotesContext } from './notesContext'
import { useNoteAutosave } from './useNoteAutosave'
import { evictedTabNotice, useNoteTabs, versionIdFromTab, versionTabId } from './useOpenTabs'
import type { Editor } from '@tiptap/react'
import MenuItem from '@mui/material/MenuItem'

const noActiveTab = 'notes-no-active-tab'
const noteIdSchema = z.uuidv7()
const emptyDocument: FreeNoteInput['document'] = { type: 'doc', content: [{ type: 'paragraph' }] }
const timeFormat = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' })

type DeleteSelection = {
  note: Pick<FreeNoteItem, 'id' | 'title' | 'revision'>
  acknowledgedRevision?: () => number | undefined
}

type ActiveNoteActions = {
  id: string
  rename: (title: string) => void
  captureDeletion: () => DeleteSelection
}

export function NotesWorkspace() {
  const { user } = useSession()
  const space = useOptionalActiveSpace()
  if (!user)
    return (
      <Stack spacing={1.5}>
        <Typography component="h1" variant="h5">
          Notas
        </Typography>
        <Alert severity="info">Inicia sesión para acceder a tus notas.</Alert>
      </Stack>
    )
  if (!space) return null
  return <PrivateNotesWorkspace key={`${user.id}/${space}`} />
}

function PrivateNotesWorkspace() {
  const scope = useFreeNotesScope()
  const narrow = useIsNarrow()
  const { keyboardInset } = useContext(NotePhoneContext)
  const notes = useNotesContext()
  const queryClient = useQueryClient()
  const tabs = useNoteTabs()
  const href = useSpaceHref()
  const navigate = useNavigate()
  const { state, key: locationKey } = useLocation()
  const { id: requestedId } = useParams()
  const list = useFreeNoteList(scope, true)
  const items = [
    ...new Map(
      list.data?.pages.flatMap((page) => page.items.map((item) => [item.id, item] as const)),
    ).values(),
  ]
  const requestedValid =
    !requestedId ||
    noteIdSchema.safeParse(requestedId).success ||
    (!!versionIdFromTab(requestedId) && tabs.ids.includes(requestedId))
  const id =
    requestedValid && state !== noActiveTab
      ? (requestedId ?? tabs.active ?? items[0]?.id ?? null)
      : null
  const [panel, setPanel] = useState<HTMLButtonElement | null>(null)
  const panelTrigger = useRef<HTMLButtonElement>(null)
  const [readyId, setReadyId] = useState<string | null>(null)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [titles, setTitles] = useState<Record<string, string>>({})
  const [announcement, setAnnouncement] = useState('')
  const [selected, setSelected] = useState<DeleteSelection | null>(null)
  const [deleteError, setDeleteError] = useState<unknown>(null)
  const [deleteConflict, setDeleteConflict] = useState(false)
  const [createError, setCreateError] = useState<unknown>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const creatingRef = useRef(false)
  const [removed, setRemoved] = useState<{ id: string; locationKey: string } | null>(null)
  const [redirect, setRedirect] = useState<{ locationKey: string; next: string | null } | null>(
    null,
  )
  const [lastMissing, setLastMissing] = useState<string | null>(null)
  const attempt = useRef<{ input: FreeNoteInput; id: string } | null>(null)
  const activeNote = useRef<ActiveNoteActions | null>(null)
  const registerActiveNote = useCallback((actions: ActiveNoteActions | null) => {
    activeNote.current = actions
  }, [])
  const versionId = id ? versionIdFromTab(id) : null
  const ids = [...new Set([...tabs.ids, ...(id ? [id] : [])])].filter(
    (tabId) => !versionIdFromTab(tabId),
  )
  const versionIds = tabs.ids.flatMap((tabId) => {
    const versionId = versionIdFromTab(tabId)
    return versionId ? [versionId] : []
  })
  const versions = useQueries({
    queries: versionIds.map((versionId) => versionQuery(scope, versionId)),
  })
  const details = useQueries({
    queries: ids.map((tabId) => ({
      queryKey: freeNoteDetailKey(scope.key, tabId),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchFreeNote(scope.space, tabId, { signal, sessionIsCurrent: scope.isCurrent }),
    })),
  })
  const current = id ? details[ids.indexOf(id)] : undefined
  const expired = versionIds.find(
    (_, index) => versions[index].error instanceof ApiError && versions[index].error.status === 404,
  )
  const missing =
    ids.find(
      (_, index) => details[index].error instanceof ApiError && details[index].error.status === 404,
    ) ?? (expired ? versionTabId(expired) : undefined)
  const [loaded, setLoaded] = useState<{ id: string; note: FreeNote } | null>(null)
  if (
    loaded?.id !== id &&
    current?.data &&
    !current.isFetching &&
    !current.isError &&
    !queryClient.getQueryState(freeNoteDetailKey(scope.key, current.data.id))?.isInvalidated
  ) {
    setLoaded({ id: current.data.id, note: current.data })
  } else if (loaded && loaded.id !== id) setLoaded(null)

  const go = useCallback(
    (next: string | null, replace = false) => {
      void navigate(href(next ? `/notes/${next}` : '/notes'), {
        replace,
        state: next ? null : noActiveTab,
      })
    },
    [href, navigate],
  )
  const forget = (target: string) => {
    const next = tabs.close(target)
    if (target === id) {
      setRemoved({ id: target, locationKey })
      go(next, true)
    }
  }

  // Reconciliar la URL y las preferencias del dispositivo con las respuestas de esta cuenta.
  const missingKey = missing ? `${locationKey}/${missing}` : null
  const dismissed = removed?.id === (requestedId ?? id) && removed.locationKey === locationKey
  const tabToOpen =
    !dismissed &&
    !missing &&
    id &&
    (versionId || (current?.data && !current.isError)) &&
    tabs.active !== id
      ? id
      : null
  const evicted = tabToOpen ? tabs.evictionFor(tabToOpen) : undefined
  if (!requestedValid && !dismissed && redirect?.locationKey !== locationKey) {
    setAnnouncement(
      requestedId && versionIdFromTab(requestedId)
        ? 'La pestaña de versión ya no está abierta'
        : 'La nota ya no existe',
    )
    setRedirect({ locationKey, next: tabs.active })
  } else if (missing && missingKey !== lastMissing) {
    setLastMissing(missingKey)
    setAnnouncement(
      versionIdFromTab(missing) ? 'Esta versión ya no está disponible' : 'La nota ya no existe',
    )
    if (missing === id) {
      const next =
        tabs.active === missing
          ? (tabs.recent.find((tabId) => tabId !== missing) ?? null)
          : tabs.active
      setRedirect({ locationKey, next })
    }
  } else if (evicted) {
    const title = titles[evicted] ?? details[ids.indexOf(evicted)]?.data?.title
    const notice = title ? `Se cerró la pestaña ${title}` : evictedTabNotice
    if (announcement !== notice) setAnnouncement(notice)
  }
  const missingOpenTab = missing && tabs.ids.includes(missing) ? missing : null
  useLayoutEffect(() => {
    if (missingOpenTab) tabs.close(missingOpenTab)
    else if (tabToOpen) tabs.open(tabToOpen)
  }, [missingOpenTab, tabToOpen, tabs])

  useEffect(() => {
    if (redirect?.locationKey === locationKey) go(redirect.next, true)
  }, [redirect, locationKey, go])
  useEffect(() => {
    if (
      id &&
      current?.data &&
      !current.isFetching &&
      !current.isError &&
      loaded?.id !== id &&
      queryClient.getQueryState(freeNoteDetailKey(scope.key, id))?.isInvalidated
    ) {
      void current.refetch()
    }
  }, [id, current, queryClient, scope.key, loaded?.id])

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        setPanel(panelTrigger.current)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])

  const select = (target: string) => {
    setPanel(null)
    if (target !== id || requestedId !== target) go(target)
  }
  const close = (target: string) => {
    if (target === id && notes) notes.leave(() => forget(target))
    else forget(target)
  }
  const rememberTitle = (target: string, title: string) =>
    setTitles((previous) => ({ ...previous, [target]: title }))

  const create = async (title: string, rename = false) => {
    if (!scope.canWrite || creatingRef.current) return
    const input = freeNoteInput.safeParse({ title, document: emptyDocument })
    if (!input.success) {
      setCreateError(input.error)
      return
    }
    creatingRef.current = true
    setCreating(true)
    setCreateError(null)
    const request = attempt.current ?? { input: input.data, id: newUuidV7() }
    attempt.current = request
    try {
      const note = await scope.mutate((options) =>
        createFreeNote(scope.space, request.input, request.id, options),
      )
      attempt.current = null
      if (!scope.isCurrent()) return
      scope.invalidate(note.id)
      rememberTitle(note.id, note.title)
      if (rename && request.input.title === title) setRenameId(note.id)
      select(note.id)
    } catch (error) {
      if (error instanceof ApiError && [400, 409].includes(error.status)) attempt.current = null
      if (scope.isCurrent()) setCreateError(error)
    } finally {
      creatingRef.current = false
      setCreating(false)
    }
  }

  const remove = async () => {
    if (!selected || deleting || !scope.canWrite) return
    const { note, acknowledgedRevision } = selected
    const revision = acknowledgedRevision ? acknowledgedRevision() : note.revision
    if (revision === undefined) {
      setDeleteConflict(true)
      return
    }
    setDeleting(true)
    setDeleteError(null)
    try {
      await scope.mutate((options) =>
        deleteFreeNote(scope.space, { id: note.id, revision }, options),
      )
      if (!scope.isCurrent()) return
      forget(note.id)
      scope.invalidate(note.id, true)
      void queryClient.invalidateQueries({ queryKey: [...scope.key, 'note-versions'] })
      setSelected(null)
    } catch (error) {
      if (!scope.isCurrent()) return
      if (error instanceof ApiError && error.status === 409) setDeleteConflict(true)
      else setDeleteError(error)
    } finally {
      setDeleting(false)
    }
  }

  const viewUpdatedNote = async () => {
    if (!selected || deleting) return
    const target = selected.note.id
    scope.invalidate(target)
    if (target !== id) {
      setSelected(null)
      select(target)
      return
    }
    setDeleting(true)
    setDeleteError(null)
    try {
      const note = (await current?.refetch({ throwOnError: true }))?.data
      if (!note || !scope.isCurrent()) return
      rememberTitle(note.id, note.title)
      setLoaded({ id: note.id, note })
      setSelected(null)
      setPanel(null)
    } catch (error) {
      if (scope.isCurrent()) setDeleteError(error)
    } finally {
      setDeleting(false)
    }
  }

  const startRename = (target: string) => {
    if (versionIdFromTab(target)) return
    setRenameId(target)
    select(target)
  }

  const requestDeletion = (note: DeleteSelection['note']) => {
    setDeleteError(null)
    setDeleteConflict(false)
    setSelected(
      activeNote.current?.id === note.id ? activeNote.current.captureDeletion() : { note },
    )
  }

  return (
    <Stack sx={{ minWidth: 0, ...(narrow && { flex: 1, minHeight: 0 }) }}>
      <Typography component="h1" sx={visuallyHidden}>
        Notas
      </Typography>
      <NoteTabs
        tabs={tabs.ids.map((tabId) => {
          const versionId = versionIdFromTab(tabId)
          if (versionId) {
            const version = versions[versionIds.indexOf(versionId)]?.data
            return {
              id: tabId,
              title: version
                ? `${version.noteTitle} · versión del ${versionDate(version.savedAt)}`
                : 'Versión',
            }
          }
          return {
            id: tabId,
            title:
              titles[tabId] ??
              details[ids.indexOf(tabId)]?.data?.title ??
              items.find((item) => item.id === tabId)?.title ??
              'Nota',
          }
        })}
        active={id}
        keyboardOpen={keyboardInset !== null}
        canSaveVersion={scope.canWrite && loaded?.id === id && !versionId}
        editing={readyId === renameId && id === renameId ? renameId : null}
        select={select}
        close={close}
        move={tabs.move}
        startRename={startRename}
        stopRename={() => setRenameId(null)}
        rename={(target, title) => {
          if (activeNote.current?.id === target) activeNote.current.rename(title)
          setRenameId(null)
        }}
        busy={creating || !scope.canWrite}
        create={() => void create('Sin título', true)}
        openPanel={() => setPanel(panelTrigger.current)}
        panelTrigger={panelTrigger}
        count={list.isSuccess && !list.hasNextPage ? items.length : undefined}
      />
      <Box aria-live="polite">
        {(announcement || state === evictedTabNotice) && (
          <Typography variant="caption">{announcement || evictedTabNotice}</Typography>
        )}
      </Box>
      {createError != null && !panel && (
        <ErrorAlert
          error={createError}
          onRetry={() => void create(attempt.current?.input.title ?? 'Sin título', true)}
        />
      )}
      {id && versionId ? (
        <Box
          role="tabpanel"
          id="note-tab-panel"
          aria-labelledby={`note-tab-${id}`}
          sx={{
            display: 'flex',
            ...(narrow
              ? { flex: 1, minHeight: 0 }
              : { height: 'var(--notes-writing-height)', minHeight: 300 }),
          }}
        >
          <VersionDetail key={versionId} id={versionId} scope={scope} />
        </Box>
      ) : loaded && loaded.id === id && missing !== id ? (
        <Box
          role="tabpanel"
          id="note-tab-panel"
          aria-labelledby={`note-tab-${id}`}
          sx={narrow ? { display: 'flex', flex: 1, minHeight: 0 } : undefined}
        >
          <ActiveNote
            key={`${id}/${loaded.note.revision}`}
            initial={loaded.note}
            onRename={() => startRename(loaded.id)}
            onDelete={() => requestDeletion(loaded.note)}
            scope={scope}
            reload={async () => (await current?.refetch({ throwOnError: true }))?.data}
            onTitle={(title) => rememberTitle(loaded.id, title)}
            registerActiveNote={registerActiveNote}
            renameReady={setReadyId}
            onMissing={() => {
              setAnnouncement('La nota ya no existe')
              forget(loaded.id)
            }}
          />
        </Box>
      ) : current?.isError && !missing ? (
        <ErrorAlert error={current.error} onRetry={() => void current.refetch()} />
      ) : !id && list.isError ? (
        <ErrorAlert error={list.error} onRetry={() => void list.refetch()} />
      ) : id || list.isPending ? (
        <Box aria-label="Cargando nota">
          <Skeleton height={42} />
          <Skeleton variant="rounded" height={240} />
        </Box>
      ) : (
        <Stack sx={{ alignItems: 'flex-start', p: 2 }} spacing={1}>
          <Typography>
            {items.length ? 'No hay pestañas abiertas' : 'Todavía no hay notas'}
          </Typography>
          <Button
            disabled={creating || !scope.canWrite}
            onClick={() =>
              items.length ? setPanel(panelTrigger.current) : void create('Sin título', true)
            }
          >
            {items.length ? 'Abrir una nota' : 'Crear la primera nota'}
          </Button>
        </Stack>
      )}
      {panel && (
        <AllNotesPanel
          anchor={panel}
          notes={items}
          ids={tabs.ids}
          onClose={() => setPanel(null)}
          open={select}
          create={(title) => void create(title)}
          createUntitled={() => void create('Sin título', true)}
          rename={startRename}
          viewVersions={(noteId) => {
            setPanel(null)
            const url = new URL(href('/history'), window.location.origin)
            url.searchParams.set('noteId', noteId)
            void navigate(url.pathname + url.search)
          }}
          move={tabs.move}
          remove={requestDeletion}
          more={list.hasNextPage ? () => void list.fetchNextPage() : undefined}
          busy={creating || list.isFetchingNextPage}
          canWrite={scope.canWrite}
          error={createError ?? list.error}
          retry={() => {
            if (attempt.current) void create(attempt.current.input.title)
            else void list.refetch()
          }}
        />
      )}
      {selected && (
        <DeleteNoteDialog
          title={selected.note.title}
          busy={deleting}
          error={deleteError}
          cancel={() => setSelected(null)}
          viewUpdatedNote={deleteConflict ? () => void viewUpdatedNote() : undefined}
          remove={() => {
            if (selected.note.id === id && notes) notes.leave(() => void remove())
            else void remove()
          }}
        />
      )}
    </Stack>
  )
}

function ActiveNote({
  initial,
  onRename,
  onDelete,
  scope,
  reload,
  onTitle,
  registerActiveNote,
  renameReady,
  onMissing,
}: {
  initial: FreeNote
  onRename: () => void
  onDelete: () => void
  scope: ReturnType<typeof useFreeNotesScope>
  reload: () => Promise<FreeNote | undefined>
  onTitle: (title: string) => void
  registerActiveNote: (actions: ActiveNoteActions | null) => void
  renameReady: (id: string) => void
  onMissing: () => void
}) {
  const notes = useNotesContext()
  const queryClient = useQueryClient()
  const narrow = useIsNarrow()
  const { header, keyboardInset } = useContext(NotePhoneContext)
  const [menu, setMenu] = useState<HTMLButtonElement | null>(null)
  const renameAfterMenu = useRef(false)
  const clipboard = useCopyToClipboard()
  const [versionBusy, setVersionBusy] = useState(false)
  const autosave = useNoteAutosave(initial, scope, versionBusy)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [initialContent, setInitialContent] = useState(initial.document)
  const [editorGeneration, setEditorGeneration] = useState(0)
  const [version, setVersion] = useState<{ savedAt: string; created: boolean } | null>(null)
  const [versionError, setVersionError] = useState<unknown>(null)
  const [reloadError, setReloadError] = useState<unknown>(null)
  const savingVersion = useRef<Promise<void> | null>(null)
  const lastVersion = useQuery({
    queryKey: [...scope.key, 'versions', initial.id],
    queryFn: ({ signal }) =>
      fetchLatestNoteVersion(scope.space, initial.id, {
        signal,
        sessionIsCurrent: scope.isCurrent,
      }),
  })
  useEffect(() => {
    renameReady(initial.id)
  }, [initial.id, renameReady])
  useLayoutEffect(() => {
    registerActiveNote({
      id: initial.id,
      captureDeletion: autosave.captureDeletion,
      rename: (title: string) => {
        const parsed = freeNoteInput.shape.title.safeParse(title)
        if (!parsed.success || parsed.data === autosave.draft.title) return
        autosave.change({ title: parsed.data })
        onTitle(parsed.data)
      },
    })
    const detach = notes?.attach({
      id: initial.id,
      pending: () => autosave.pending() || savingVersion.current !== null,
      draftDocument: () => autosave.draft.document,
      flush: async () => {
        await autosave.flush()
        await savingVersion.current
        return autosave.flush()
      },
      discard: () => {
        autosave.discard()
        onTitle(autosave.saved.title)
        setInitialContent(autosave.saved.document)
        setEditorGeneration((value) => value + 1)
      },
    })
    return () => {
      registerActiveNote(null)
      detach?.()
    }
  }, [autosave, notes, initial.id, onTitle, registerActiveNote])

  const saveVersion = () => {
    if (savingVersion.current || !scope.canWrite) return
    setVersionError(null)
    setVersionBusy(true)
    savingVersion.current = (async () => {
      const note = await autosave.flush()
      const result = await scope.mutate((options) =>
        saveNoteVersion(scope.space, note.id, note.revision, options),
      )
      if (!scope.isCurrent()) return
      setVersion(result)
      void lastVersion.refetch()
      void queryClient.invalidateQueries({ queryKey: [...scope.key, 'note-versions'] })
    })()
      .catch((error: unknown) => {
        if (!scope.isCurrent()) return
        if (error instanceof ApiError && error.status === 404) {
          autosave.discard()
          onMissing()
        } else setVersionError(error)
      })
      .finally(() => {
        savingVersion.current = null
        if (scope.isCurrent()) setVersionBusy(false)
      })
  }
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        (!event.ctrlKey && !event.metaKey) ||
        event.key.toLowerCase() !== 's'
      )
        return
      event.preventDefault()
      saveVersion()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })

  const loadLatest = async () => {
    try {
      setReloadError(null)
      const note = await reload()
      if (!note || !scope.isCurrent()) return
      autosave.reset(note)
      onTitle(note.title)
      setInitialContent(note.document)
      setEditorGeneration((value) => value + 1)
      setVersionError(null)
    } catch (error) {
      if (scope.isCurrent()) setReloadError(error)
    }
  }

  const missing = autosave.error instanceof ApiError && autosave.error.status === 404
  useEffect(() => {
    if (missing) {
      autosave.discard()
      onMissing()
    }
  }, [missing, autosave, onMissing])
  const conflict =
    autosave.conflict || (versionError instanceof ApiError && versionError.status === 409)
  const savedAt = version?.savedAt ?? lastVersion.data?.savedAt
  const versionTool = (
    <SaveVersionButton save={saveVersion} busy={versionBusy} emphasized={!!header} />
  )
  const status = (
    <Typography
      className="note-save-status"
      variant="caption"
      role="status"
      aria-label="Estado de guardado"
      data-saved={autosave.status === 'Guardado'}
    >
      <Box component="span" className="note-save-status-text">
        {autosave.status}
      </Box>
      <Box component="span" className="note-save-dot" role="img" aria-label={autosave.status} />
    </Typography>
  )

  return (
    <ReadingWorkspace excludeNoteId={initial.id}>
      {(tools) => (
        <Stack
          spacing={0.75}
          sx={
            narrow
              ? { flex: 1, minHeight: 0 }
              : { height: 'var(--notes-writing-height)', minHeight: 300 }
          }
        >
          {header &&
            createPortal(
              <>
                <Box
                  sx={{
                    '& .note-save-status': {
                      width: 12,
                      minHeight: 'var(--shell-control-size, 44px)',
                    },
                  }}
                >
                  {status}
                </Box>
                {scope.canWrite && versionTool}
                <IconButton
                  aria-label="Acciones de la nota"
                  aria-haspopup="menu"
                  aria-expanded={!!menu}
                  onClick={(event) => setMenu(event.currentTarget)}
                  sx={{
                    width: 'var(--shell-control-size, 44px)',
                    height: 'var(--shell-control-size, 44px)',
                  }}
                >
                  <MoreIcon />
                </IconButton>
                <Menu
                  anchorEl={menu}
                  open={!!menu}
                  onClose={() => setMenu(null)}
                  slotProps={{
                    transition: {
                      onExited: () => {
                        if (renameAfterMenu.current) {
                          renameAfterMenu.current = false
                          onRename()
                        }
                      },
                    },
                  }}
                >
                  {scope.canWrite && (
                    <MenuItem
                      onClick={() => {
                        // Open the title field after the menu has restored focus to its trigger.
                        renameAfterMenu.current = true
                        setMenu(null)
                      }}
                    >
                      Renombrar
                    </MenuItem>
                  )}
                  <MenuItem
                    onClick={() => {
                      setMenu(null)
                      if (!editor) return
                      clipboard.clear()
                      const [, owner, space] = scope.key
                      void clipboard.copy(
                        noteEditorText(editor, (id) => {
                          const item = queryClient.getQueryState<ReferenceItem>(
                            referenceKeys.item(owner, space, id),
                          )
                          return item?.status === 'success' && item.data?.title
                            ? `@${item.data.title}`
                            : '[Referencia no disponible]'
                        }),
                      )
                    }}
                  >
                    Copiar nota
                  </MenuItem>
                  {scope.canWrite && (
                    <MenuItem
                      sx={{ color: 'error.light' }}
                      onClick={() => {
                        setMenu(null)
                        onDelete()
                      }}
                    >
                      Eliminar…
                    </MenuItem>
                  )}
                </Menu>
              </>,
              header,
            )}
          {header && version && (
            <Alert
              severity="success"
              onClose={() => setVersion(null)}
              sx={{ py: 0, fontSize: '0.8125rem' }}
            >
              {version.created
                ? `Versión guardada ${timeFormat.format(new Date(version.savedAt))}`
                : 'Sin cambios desde la última versión'}
            </Alert>
          )}
          {clipboard.result && (
            <Alert
              severity={clipboard.result.success ? 'success' : 'error'}
              onClose={clipboard.clear}
            >
              {clipboard.result.success ? 'Nota copiada' : clipboard.result.error}
            </Alert>
          )}
          {conflict ? (
            <Alert severity="warning">
              La nota cambió en otro dispositivo
              <Button onClick={() => void loadLatest()}>Recargar</Button>
              <CopyButton
                text={() => editor?.getText({ blockSeparator: '\n' }) ?? ''}
                aria-label="Copiar mi texto"
              />
            </Alert>
          ) : autosave.error != null && !missing ? (
            <ErrorAlert
              error={autosave.error}
              title="No se pudo guardar la nota"
              onRetry={() => void autosave.flush().catch(() => {})}
            />
          ) : null}
          {reloadError != null && (
            <ErrorAlert error={reloadError} onRetry={() => void loadLatest()} />
          )}
          {versionError != null && !conflict && !autosave.error && (
            <ErrorAlert error={versionError} onRetry={saveVersion} />
          )}
          <NoteEditor
            key={editorGeneration}
            fillHeight
            initialContent={initialContent}
            onChange={(document) => autosave.change({ document })}
            onEditorReady={setEditor}
            readOnly={!scope.canWrite}
            saveVersion={saveVersion}
            phoneToolbar={narrow}
            keyboardInset={keyboardInset}
            versionTool={header ? undefined : versionTool}
            status={header ? undefined : status}
            toolsTriggerRef={tools?.triggerRef}
            extraTools={
              tools
                ? (close) =>
                    tools.href ? (
                      <MenuItem component={Link} to={tools.href} onClick={close}>
                        {tools.label}
                      </MenuItem>
                    ) : (
                      <MenuItem
                        onClick={() => {
                          close()
                          tools.open()
                        }}
                      >
                        {tools.label}
                      </MenuItem>
                    )
                : undefined
            }
            saveAiSource={async () => {
              try {
                const { id, revision } = await autosave.flush()
                return { source: 'note', id, revision }
              } catch {
                return null
              }
            }}
          />
          {!header && (
            <Typography
              variant="caption"
              role="status"
              sx={{ display: version ? undefined : 'none' }}
            >
              {version &&
                (version.created
                  ? `Versión guardada ${timeFormat.format(new Date(version.savedAt))}`
                  : 'Sin cambios desde la última versión')}
            </Typography>
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: { xs: 'none', md: 'block' } }}
          >
            {savedAt
              ? `Última versión guardada: ${new Date(savedAt).toLocaleString('es-AR')} · `
              : ''}
            Ctrl+S guarda versión · Doble clic en la pestaña: renombrar
          </Typography>
        </Stack>
      )}
    </ReadingWorkspace>
  )
}
