import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import { SaveIcon } from '../../shared/ui/icons'

export function SaveVersionButton({
  save,
  busy,
  emphasized = false,
}: {
  save: () => void
  busy: boolean
  emphasized?: boolean
}) {
  return (
    <Tooltip title="Guardar versión (Ctrl+S)">
      <Button
        aria-label="Guardar versión"
        aria-busy={busy}
        variant={emphasized ? 'contained' : 'text'}
        color={emphasized ? 'warning' : 'primary'}
        onClick={save}
        sx={{
          ...(emphasized ? { color: '#181a1b', boxShadow: 'none' } : { color: 'warning.light' }),
          minWidth: 32,
          minHeight: 32,
          '@media (max-width: 599.95px), (pointer: coarse)': {
            minWidth: 'var(--shell-control-size, 44px)',
            minHeight: 'var(--shell-control-size, 44px)',
          },
          '@media (max-width: 599.95px)': { px: 0 },
        }}
      >
        <SaveIcon fontSize="small" />
        <Box
          component="span"
          sx={{ ml: 1, display: 'none', '@media (min-width: 768px)': { display: 'inline' } }}
        >
          Guardar versión
        </Box>
      </Button>
    </Tooltip>
  )
}
