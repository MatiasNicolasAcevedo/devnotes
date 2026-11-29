import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Pagination from '@mui/material/Pagination'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { alpha } from '@mui/material/styles'
import { useEffect, useRef, useState } from 'react'
import type { FreeNoteDocument } from '../notesApi'
import type { DiffLine } from './lineDiff'

const pageSize = 100

export function VersionChanges({
  before,
  after,
}: {
  before: FreeNoteDocument
  after: FreeNoteDocument
}) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{
    before: FreeNoteDocument
    after: FreeNoteDocument
    attempt: number
    lines: DiffLine[] | null
  }>()

  useEffect(() => {
    let worker: Worker | undefined
    const finish = (lines: DiffLine[] | null) => {
      worker?.terminate()
      setResult({ before, after, attempt, lines })
    }
    try {
      worker = new Worker(new URL('./lineDiff.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<DiffLine[]>) => finish(data)
      worker.onerror = () => finish(null)
      worker.onmessageerror = () => finish(null)
      worker.postMessage([before, after])
    } catch {
      finish(null)
    }
    return () => worker?.terminate()
  }, [before, after, attempt])

  if (result?.before !== before || result.after !== after || result.attempt !== attempt) {
    return (
      <Typography role="status" sx={{ px: 2 }}>
        Calculando cambios…
      </Typography>
    )
  }
  if (!result.lines) {
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => setAttempt(attempt + 1)}>Reintentar</Button>}
      >
        No se pudieron calcular los cambios.
      </Alert>
    )
  }
  return <ChangePages lines={result.lines} />
}

function ChangePages({ lines }: { lines: DiffLine[] }) {
  const [page, setPage] = useState(1)
  const scroll = useRef<HTMLDivElement>(null)
  const start = (page - 1) * pageSize
  const end = Math.min(start + pageSize, lines.length)
  const numberWidth = Math.max(3, String(lines.length).length)
  return (
    <Stack sx={{ flex: 1, minHeight: 0 }}>
      {lines.length > pageSize && (
        <Stack sx={{ px: 2, pb: 1, gap: 0.5 }}>
          <Typography role="status" variant="body2" color="text.secondary">
            Líneas {start + 1}–{end} de {lines.length}
          </Typography>
          <Pagination
            aria-label="Páginas de cambios"
            count={Math.ceil(lines.length / pageSize)}
            page={page}
            size="small"
            siblingCount={0}
            showFirstButton
            showLastButton
            getItemAriaLabel={(type, number, selected) => {
              switch (type) {
                case 'first':
                  return 'Primera página'
                case 'last':
                  return 'Última página'
                case 'next':
                  return 'Página siguiente'
                case 'previous':
                  return 'Página anterior'
                default:
                  return selected ? `Página ${number}, actual` : `Ir a la página ${number}`
              }
            }}
            onChange={(_, next) => {
              setPage(next)
              if (scroll.current) scroll.current.scrollTop = 0
            }}
          />
        </Stack>
      )}
      <Box
        ref={scroll}
        sx={{ overflow: 'auto', fontFamily: '"Roboto Mono", monospace', fontSize: '0.875rem' }}
      >
        {lines.every(({ kind }) => kind === 'equal') && (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 1 }}>
            Sin cambios en el texto
          </Typography>
        )}
        {lines.slice(start, end).map(({ kind, text }, index) => (
          <Box
            key={start + index}
            sx={(theme) => ({
              display: 'grid',
              gridTemplateColumns: `${numberWidth}ch 2ch minmax(0, 1fr)`,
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
            <Box component="span" aria-hidden color="text.secondary" sx={{ textAlign: 'right' }}>
              {start + index + 1}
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
    </Stack>
  )
}
