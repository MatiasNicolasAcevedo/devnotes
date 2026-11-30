import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import SvgIcon from '@mui/material/SvgIcon'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert'
import { useIsNarrow } from '../../../shared/ui/useIsNarrow'
import { visuallyHidden } from '../../../shared/ui/visuallyHidden'
import { useSession } from '../../auth/sessionContext'
import { useFreeNoteList } from '../useFreeNoteQueries'
import { useFreeNotesScope } from '../useFreeNotesScope'
import { useOptionalActiveSpace, useSpaceHref } from '../../spaces/spaceContext'
import { fetchNoteVersions } from '../notesApi'
import { evictedTabNotice, useNoteTabs, versionTabId } from '../useOpenTabs'
import { VersionDetail } from './VersionDetail'
import { VersionList } from './VersionList'

export function NoteHistoryPage() {
  const { user } = useSession()
  const space = useOptionalActiveSpace()
  const narrow = useIsNarrow()
  return (
    <Stack spacing={narrow ? 0 : 1.5} sx={narrow ? { flex: 1, minHeight: 0 } : undefined}>
      <Typography component="h1" variant="h5" sx={user ? visuallyHidden : undefined}>
        Historial de versiones
      </Typography>
      {!user ? (
        <Alert severity="info">Inicia sesión para acceder a tu historial.</Alert>
      ) : (
        space && <PrivateHistory key={`${user.id}/${space}`} />
      )}
    </Stack>
  )
}

function PrivateHistory() {
  const scope = useFreeNotesScope()
  const navigate = useNavigate()
  const href = useSpaceHref()
  const tabs = useNoteTabs()
  const narrow = useIsNarrow()
  const desktop = useMediaQuery('(min-width: 768px)', { noSsr: true })
  const [params, setParams] = useSearchParams()
  const parsed = z.uuidv7().safeParse(params.get('noteId'))
  const noteId = parsed.success ? parsed.data : null
  const directVersion = z.uuidv7().safeParse(params.get('versionId'))
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersId = useId()
  const [selection, setSelection] = useState<{ id: string; noteId: string | null } | null>(null)
  const back = useRef<HTMLButtonElement>(null)
  const listPanel = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<string | null>(null)
  const versions = useInfiniteQuery({
    queryKey: [...scope.key, 'note-versions', 'list', noteId],
    queryFn: ({ pageParam, signal }) =>
      fetchNoteVersions(scope.space, noteId, pageParam, {
        signal,
        sessionIsCurrent: scope.isCurrent,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
  const notes = useFreeNoteList(scope)
  const items = [
    ...new Map(
      versions.data?.pages.flatMap((page) => page.items.map((item) => [item.id, item] as const)),
    ).values(),
  ]
  const options = new Map(
    items.map(({ noteId, noteTitle }) => [noteId, { id: noteId, title: noteTitle }]),
  )
  for (const page of notes.data?.pages ?? []) {
    for (const note of page.items) options.set(note.id, note)
  }
  const term = search.trim().toLocaleLowerCase('es-AR')
  const visible = items.filter(
    ({ noteTitle, preview }) =>
      noteTitle.toLocaleLowerCase('es-AR').includes(term) ||
      preview.toLocaleLowerCase('es-AR').includes(term),
  )
  const selected =
    (selection?.noteId === noteId && visible.find(({ id }) => id === selection.id)) ||
    (desktop ? visible[0] : undefined)
  const selectedId = directVersion.success ? directVersion.data : selected?.id
  const closeDirectVersion = () => {
    if (directVersion.success)
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          updated.delete('versionId')
          return updated
        },
        { replace: true },
      )
  }

  useLayoutEffect(() => {
    if (desktop) return
    if (selectedId) back.current?.focus()
    else if (returnFocus.current) {
      listPanel.current
        ?.querySelector<HTMLButtonElement>(`[data-version-id="${returnFocus.current}"]`)
        ?.focus()
      returnFocus.current = null
    }
  }, [desktop, selectedId])

  const filter = (next: string) => {
    setSelection(null)
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        updated.delete('versionId')
        if (next) updated.set('noteId', next)
        else updated.delete('noteId')
        return updated
      },
      { replace: true },
    )
  }

  return (
    <>
      {narrow && !selectedId && (
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', pl: 2, pr: 0.5 }}
        >
          <Typography aria-hidden="true" variant="h6">
            Historial
          </Typography>
          <IconButton
            aria-label="Filtros del historial"
            aria-expanded={filtersOpen}
            aria-controls={filtersId}
            onClick={() => setFiltersOpen(!filtersOpen)}
            sx={{ width: 44, height: 44 }}
          >
            <SvgIcon>
              <path d="M3 4h18v2l-7 8v6l-4 1v-7L3 6zm3 2 6 7v5.4l.1-.1V13l6-7z" />
            </SvgIcon>
          </IconButton>
        </Stack>
      )}
      {(desktop || !selectedId) &&
        (narrow ? (
          <Alert severity="info" sx={{ borderRadius: 0, fontSize: '0.8125rem', py: 0.5 }}>
            Las versiones duran 15 días. La última de cada nota se conserva siempre.
          </Alert>
        ) : (
          <Alert severity="info">
            <strong>Las versiones se guardan 15 días y después se borran solas.</strong>
            <Typography variant="body2">
              La última versión de cada nota se conserva siempre. Exportar e importar llevan solo el
              contenido actual de cada nota.
            </Typography>
          </Alert>
        ))}
      <Paper
        className={narrow && selectedId ? 'note-history-phone-detail' : undefined}
        square={narrow}
        elevation={0}
        variant={narrow ? 'elevation' : 'outlined'}
        sx={{
          minWidth: 0,
          display: 'grid',
          gridTemplateColumns: desktop ? 'minmax(310px, 34%) minmax(0, 1fr)' : 'minmax(0, 1fr)',
          ...(desktop && { height: 'max(470px, calc(100dvh - 172px))' }),
          ...(!desktop && !narrow && selectedId && { minHeight: 'calc(100dvh - 128px)' }),
          ...(narrow && { flex: 1, minHeight: 0 }),
        }}
      >
        {(desktop || !selectedId) && (
          <Stack
            ref={listPanel}
            component="section"
            aria-label="Versiones guardadas"
            sx={{ minWidth: 0, minHeight: 0 }}
          >
            {notes.isError && (
              <ErrorAlert
                error={notes.error}
                title="No se pudieron cargar las notas del filtro"
                onRetry={() => void notes.refetch()}
              />
            )}
            {versions.isError && (
              <ErrorAlert
                error={versions.error}
                title="No se pudo cargar el historial"
                onRetry={() =>
                  void (versions.isFetchNextPageError
                    ? versions.fetchNextPage()
                    : versions.refetch())
                }
              />
            )}
            {versions.isPending && (
              <Typography role="status" sx={{ px: 1.5, pt: 1 }}>
                Cargando versiones…
              </Typography>
            )}
            <VersionList
              versions={visible}
              notes={[...options.values()].sort((a, b) => a.title.localeCompare(b.title, 'es-AR'))}
              noteId={noteId}
              filter={filter}
              filtersId={filtersId}
              showFilters={!narrow || filtersOpen}
              search={search}
              setSearch={setSearch}
              selected={selectedId}
              select={(id) => {
                returnFocus.current = id
                closeDirectVersion()
                setSelection({ id, noteId })
              }}
              more={versions.hasNextPage ? () => void versions.fetchNextPage() : undefined}
              moreNotes={notes.hasNextPage ? () => void notes.fetchNextPage() : undefined}
              busy={
                versions.isPending ||
                versions.isFetchingNextPage ||
                (versions.isError && !versions.data)
              }
            />
          </Stack>
        )}
        {(desktop || selectedId) && (
          <Box
            component="section"
            aria-label="Detalle de versión"
            sx={{
              minWidth: 0,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              borderLeft: desktop ? 1 : 0,
              borderColor: 'divider',
            }}
          >
            {!desktop && (
              <Button
                ref={back}
                onClick={() => {
                  closeDirectVersion()
                  setSelection(null)
                }}
                sx={{ alignSelf: 'flex-start', minHeight: 44 }}
              >
                Volver
              </Button>
            )}
            {selectedId ? (
              <VersionDetail
                key={selectedId}
                id={selectedId}
                scope={scope}
                initialMode={directVersion.success ? 'version' : 'changes'}
                phoneHistory={narrow}
                openTab={() => {
                  const id = versionTabId(selectedId)
                  const evicted = tabs.open(id)
                  void navigate(href(`/notes/${id}`), { state: evicted ? evictedTabNotice : null })
                }}
              />
            ) : (
              !versions.isPending && (
                <Typography color="text.secondary" sx={{ p: 2 }}>
                  Elegí una versión para ver su contenido.
                </Typography>
              )
            )}
          </Box>
        )}
      </Paper>
    </>
  )
}
