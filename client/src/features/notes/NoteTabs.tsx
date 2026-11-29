import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'

type Tab = { id: string; title: string }

export function NoteTabs({
  tabs,
  active,
  editing,
  select,
  close,
  move,
  rename,
  startRename,
  stopRename,
  create,
  openPanel,
  panelTrigger,
  count,
  busy,
}: {
  tabs: Tab[]
  active: string | null
  editing: string | null
  select: (id: string) => void
  close: (id: string) => void
  move: (id: string, to: number) => void
  rename: (id: string, title: string) => void
  startRename: (id: string) => void
  stopRename: () => void
  create: () => void
  openPanel: () => void
  panelTrigger: Ref<HTMLButtonElement>
  count?: number
  busy: boolean
}) {
  const controls = useRef(new Map<string, HTMLButtonElement>())
  const dragging = useRef<string | null>(null)
  const createControl = useRef<HTMLButtonElement>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const restoreFocus = useRef<string | null>(null)
  useLayoutEffect(() => {
    const id = restoreFocus.current
    if (id && editing !== id) {
      controls.current.get(id)?.focus()
      restoreFocus.current = null
    }
  }, [editing])
  const tabStop = tabs.some(({ id }) => id === focused) ? focused : (active ?? tabs[0]?.id)

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, id: string, index: number) {
    const last = tabs.length - 1
    const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (delta && event.altKey) move(id, index + delta)
    else if (delta || event.key === 'Home' || event.key === 'End') {
      const to =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? last
            : (index + delta + tabs.length) % tabs.length
      controls.current.get(tabs[to].id)?.focus()
    } else if (event.key === 'Delete') {
      const neighbor = tabs[index + 1] ?? tabs[index - 1]
      const next = neighbor ? controls.current.get(neighbor.id) : createControl.current
      next?.focus()
      close(id)
    } else if (event.key === 'F2') startRename(id)
    else return
    event.preventDefault()
  }

  return (
    <Box className="note-tabs-bar">
      <Box role="tablist" aria-label="Notas abiertas" className="note-tabs-list">
        {tabs.map(({ id, title }, index) => (
          <Box
            key={id}
            className="note-tab"
            data-active={active === id}
            draggable={editing !== id}
            onDragStart={(event) => {
              dragging.current = id
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', id)
            }}
            onDragEnd={() => {
              dragging.current = null
            }}
            onDragOver={(event) => {
              if (dragging.current) event.preventDefault()
            }}
            onDrop={(event) => {
              if (!dragging.current) return
              event.preventDefault()
              move(dragging.current, index)
              dragging.current = null
            }}
          >
            {editing === id ? (
              <input
                key={id}
                aria-label="Título"
                defaultValue={title}
                maxLength={160}
                ref={(input) => {
                  if (input) {
                    input.focus()
                    input.select()
                  }
                }}
                onBlur={(event) => rename(id, event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation()
                    restoreFocus.current = id
                    stopRename()
                  }
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    restoreFocus.current = id
                    event.currentTarget.blur()
                  }
                }}
              />
            ) : (
              <Tooltip title={title}>
                <button
                  ref={(button) => {
                    if (button) controls.current.set(id, button)
                    else controls.current.delete(id)
                  }}
                  type="button"
                  role="tab"
                  aria-label={title}
                  id={`note-tab-${id}`}
                  aria-selected={active === id}
                  aria-controls={active === id ? 'note-tab-panel' : undefined}
                  tabIndex={tabStop === id ? 0 : -1}
                  onFocus={() => setFocused(id)}
                  onClick={() => select(id)}
                  onDoubleClick={() => startRename(id)}
                  onKeyDown={(event) => keyboard(event, id, index)}
                >
                  {Array.from(title).length > 24
                    ? Array.from(title).slice(0, 24).join('') + '…'
                    : title}
                </button>
              </Tooltip>
            )}
            <IconButton
              size="small"
              aria-label={`Cerrar pestaña ${title}`}
              onClick={() => close(id)}
            >
              ×
            </IconButton>
          </Box>
        ))}
      </Box>
      <IconButton ref={createControl} aria-label="Nueva nota" disabled={busy} onClick={create}>
        +
      </IconButton>
      <Button
        ref={panelTrigger}
        size="small"
        variant="outlined"
        aria-haspopup="dialog"
        onClick={openPanel}
        sx={{ ml: 'auto', flexShrink: 0 }}
      >
        Todas las notas{count === undefined ? '' : ` · ${count}`}
      </Button>
    </Box>
  )
}
