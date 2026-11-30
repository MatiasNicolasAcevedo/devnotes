import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import ListItemButton from '@mui/material/ListItemButton'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useIsNarrow } from '../../../shared/ui/useIsNarrow'
import { alpha } from '@mui/material/styles'
import type { FreeNoteItem, NoteVersionItem } from '../notesApi'
import { dayLabel, timeLabel } from './versionDates'

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

function VersionRetention({
  version,
  now,
  tomorrow,
}: {
  version: NoteVersionItem
  now: Date
  tomorrow: string
}) {
  if (version.latest) return <Chip size="small" color="success" variant="outlined" label="Actual" />
  if (!version.expiresAt) return null
  const expires = new Date(version.expiresAt)
  return (
    <Chip
      size="small"
      variant="outlined"
      color={expires.getTime() - now.getTime() <= 86_400_000 ? 'warning' : 'default'}
      label={dayKey(expires) === tomorrow ? 'Se borra mañana' : `Se borra el ${dayLabel(expires)}`}
    />
  )
}

export function VersionList({
  versions,
  notes,
  noteId,
  filter,
  filtersId,
  showFilters,
  search,
  setSearch,
  selected,
  select,
  more,
  moreNotes,
  busy,
}: {
  versions: NoteVersionItem[]
  notes: Pick<FreeNoteItem, 'id' | 'title'>[]
  noteId: string | null
  filter: (next: string) => void
  filtersId: string
  showFilters: boolean
  search: string
  setSearch: (next: string) => void
  selected?: string
  select: (next: string) => void
  more?: () => void
  moreNotes?: () => void
  busy: boolean
}) {
  const narrow = useIsNarrow()
  const now = new Date()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const groups = new Map<string, { label: string; versions: NoteVersionItem[] }>()
  for (const version of versions) {
    const date = new Date(version.savedAt)
    const key = dayKey(date)
    const group = groups.get(key)
    if (group) group.versions.push(version)
    else {
      const label =
        key === dayKey(now) ? 'Hoy' : key === dayKey(yesterday) ? 'Ayer' : dayLabel(date)
      groups.set(key, { label, versions: [version] })
    }
  }

  return (
    <Stack spacing={narrow ? 0 : 1} sx={{ minWidth: 0, minHeight: 0, ...(narrow && { flex: 1 }) }}>
      <Stack
        id={filtersId}
        direction="row"
        useFlexGap
        sx={{
          display: showFilters ? 'flex' : 'none',
          p: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        <TextField
          size="small"
          label="Buscar versiones"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ flex: '2 1 140px', minWidth: 0 }}
        />
        <TextField
          select
          size="small"
          label="Filtrar por nota"
          value={noteId ?? ''}
          onChange={(event) => {
            if (event.target.value === 'more') moreNotes?.()
            else filter(event.target.value)
          }}
          sx={{ flex: '1 1 140px', minWidth: 0 }}
        >
          <MenuItem value="">Todas las notas</MenuItem>
          {noteId && !notes.some(({ id }) => id === noteId) && (
            <MenuItem value={noteId}>Nota seleccionada</MenuItem>
          )}
          {notes.map(({ id, title }) => (
            <MenuItem key={id} value={id}>
              {title}
            </MenuItem>
          ))}
          {moreNotes && <MenuItem value="more">Cargar más notas</MenuItem>}
        </TextField>
      </Stack>
      <Box sx={{ px: narrow ? 0 : 1, pb: 1, overflowY: 'auto', minHeight: 0 }}>
        {groups.size === 0 && !busy && (
          <Alert severity="info">
            {search.trim()
              ? 'No hay coincidencias entre las versiones cargadas.'
              : 'Todavía no hay versiones guardadas.'}
          </Alert>
        )}
        {[...groups].map(([key, group]) => (
          <Box key={key}>
            <Typography
              component="h2"
              variant="overline"
              color="text.secondary"
              sx={{ px: narrow ? 2 : 1, fontWeight: 700 }}
            >
              {group.label}
            </Typography>
            {group.versions.map((version) => (
              <ListItemButton
                key={version.id}
                component="button"
                type="button"
                data-version-id={version.id}
                selected={selected === version.id}
                aria-current={selected === version.id ? 'true' : undefined}
                onClick={() => select(version.id)}
                sx={(theme) => ({
                  display: 'grid',
                  gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                  textAlign: 'left',
                  width: '100%',
                  gap: { xs: 0.75, sm: 1.25 },
                  px: 1,
                  py: 1,
                  minHeight: 48,
                  borderRadius: narrow ? 0 : 1,
                  ...(narrow && { px: 2, borderBottom: 1, borderColor: 'divider' }),
                  '&.Mui-selected': {
                    boxShadow: `inset 3px 0 ${theme.palette.primary.main}`,
                    bgcolor: alpha(theme.palette.primary.main, 0.14),
                  },
                })}
              >
                <Typography
                  component="time"
                  dateTime={version.savedAt}
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {timeLabel(new Date(version.savedAt))}
                </Typography>
                <Stack component="span" sx={{ minWidth: 0 }}>
                  <Typography component="span" variant="body2" sx={{ fontWeight: 600 }} noWrap>
                    {version.noteTitle}
                  </Typography>
                  <Typography component="span" variant="caption" color="text.secondary" noWrap>
                    {version.preview}
                  </Typography>
                </Stack>
                <VersionRetention version={version} now={now} tomorrow={dayKey(tomorrow)} />
              </ListItemButton>
            ))}
          </Box>
        ))}
        {more && (
          <Button disabled={busy} onClick={more} sx={{ mt: 1 }}>
            Cargar más
          </Button>
        )}
      </Box>
    </Stack>
  )
}
