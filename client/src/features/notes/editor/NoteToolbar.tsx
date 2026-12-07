import SvgIcon from '@mui/material/SvgIcon'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import { useQueryClient } from '@tanstack/react-query'
import { useEditorState, type Editor } from '@tiptap/react'
import { useId, useState, type ReactNode, type RefObject } from 'react'
import { CopyButton } from '../../../shared/ui/CopyButton'
import {
  BulletListIcon,
  CodeBlockIcon,
  MoreIcon,
  NoteLinkIcon,
  NumberedListIcon,
  ReferenceIcon,
  SeparatorIcon,
  TaskListIcon,
} from '../../../shared/ui/icons'
import { setCodeLanguage } from './freeNoteCodeBlock'
import { applyFormat } from './freeNoteFormatting'
import { changeList } from './freeNoteLists'
import type { ReferenceItem } from '../../reference/api'
import { referenceKeys } from '../../reference/useReferenceItems'
import { useSpaceScope } from '../../spaces/spaceContext'
import { insertSeparator } from './noteExtensions'
import { noteEditorText } from './noteEditorText'

const blockTools = [
  ['paragraph', 'Párrafo', 'P', 0],
  [1, 'Título 1', 'H1', 1],
  [2, 'Título 2', 'H2', 2],
  [3, 'Título 3', 'H3', 3],
] as const

const listTools = [
  ['bulletList', 'Viñetas', BulletListIcon],
  ['orderedList', 'Lista numerada', NumberedListIcon],
  ['taskList', 'Casillas', TaskListIcon],
] as const

function Tool({
  label,
  shortcut,
  pressed,
  disabled,
  action,
  children,
}: {
  label: string
  shortcut?: string
  pressed?: boolean
  disabled?: boolean
  action: () => void
  children: ReactNode
}) {
  return (
    <Tooltip title={shortcut ? `${label} (${shortcut})` : label} describeChild disableInteractive>
      <span className="note-tool">
        <IconButton
          aria-label={label}
          aria-keyshortcuts={shortcut}
          aria-pressed={pressed}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={action}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  )
}

export function NoteToolbar({
  editor,
  readOnly,
  openLink,
  openReference,
  extraTools,
  toolsTriggerRef,
  status,
  versionTool,
  aiTool,
  docked = false,
  keyboardInset = null,
}: {
  editor: Editor
  readOnly: boolean
  openLink: () => void
  openReference: () => void
  extraTools?: (close: () => void) => ReactNode
  toolsTriggerRef?: RefObject<HTMLButtonElement | null>
  status?: ReactNode
  versionTool?: ReactNode
  aiTool?: ReactNode
  docked?: boolean
  keyboardInset?: number | null
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const id = useId()
  const queryClient = useQueryClient()
  const { owner, space } = useSpaceScope()
  const active = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const { empty, $from, $to } = ed.state.selection
      const link = ed.isActive('link')
      return {
        blocks: blockTools.map(([type]) =>
          typeof type === 'number' ? ed.isActive('heading', { level: type }) : ed.isActive(type),
        ),
        lists: listTools.map(([type]) => ed.isActive(type)),
        bold: ed.isActive('bold'),
        code: ed.isActive('codeBlock'),
        link,
        canLink: link || (!$from.parent.type.spec.code && !empty && $from.sameParent($to)),
        canReference: $from.parent.type.name === 'paragraph' && $from.sameParent($to),
      }
    },
  })

  const close = () => setAnchor(null)
  const toolbar = (
    <div className="note-toolbar" role="toolbar" aria-label="Herramientas del editor">
      {!readOnly && (
        <>
          <div className="note-toolbar-blocks" role="group" aria-label="Formato de bloque">
            {blockTools.map(([type, label, glyph, key], index) => (
              <Tool
                key={label}
                label={label}
                shortcut={`Ctrl+Alt+${key}`}
                pressed={active.blocks[index]}
                action={() => applyFormat(editor, type)}
              >
                {glyph}
              </Tool>
            ))}
          </div>
          <span aria-hidden="true" className="note-toolbar-divider" />
          <Tool
            label="Negrita"
            shortcut="Ctrl+B"
            pressed={active.bold}
            disabled={active.code}
            action={() => applyFormat(editor, 'bold')}
          >
            <strong>B</strong>
          </Tool>
          <span aria-hidden="true" className="note-toolbar-divider" />
          {listTools.map(([type, label, Icon], index) => (
            <Tool
              key={type}
              label={label}
              pressed={active.lists[index]}
              disabled={active.code}
              action={() => changeList(editor, active.lists[index] ? 'paragraph' : type)}
            >
              <Icon />
            </Tool>
          ))}
          <span aria-hidden="true" className="note-toolbar-divider" />
          <Tool
            label="Bloque de código"
            pressed={active.code}
            action={() => {
              if (active.code) editor.commands.focus()
              else setCodeLanguage(editor, 'text')
            }}
          >
            <CodeBlockIcon />
          </Tool>
          <Tool
            label={active.link ? 'Editar enlace' : 'Enlace'}
            shortcut="Ctrl+K"
            pressed={active.link}
            disabled={!active.canLink}
            action={openLink}
          >
            <NoteLinkIcon />
          </Tool>
          <Tool label="Separador" action={() => insertSeparator(editor)}>
            <SeparatorIcon />
          </Tool>
          <Tool label="Insertar referencia" disabled={!active.canReference} action={openReference}>
            <ReferenceIcon />
          </Tool>
          {!docked && aiTool}
          <Tooltip title="Más herramientas" describeChild disableInteractive>
            <IconButton
              ref={toolsTriggerRef}
              aria-label="Más herramientas"
              aria-haspopup="menu"
              aria-expanded={anchor !== null}
              aria-controls={anchor ? id : undefined}
              onClick={(event) => setAnchor(event.currentTarget)}
            >
              <MoreIcon />
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={anchor}
            open={anchor !== null}
            disableRestoreFocus
            onClose={() => {
              close()
              requestAnimationFrame(() => anchor?.focus({ preventScroll: true }))
            }}
            slotProps={{ list: { id, 'aria-label': 'Más herramientas' } }}
          >
            {extraTools?.(close)}
            <MenuItem
              onClick={() => {
                close()
                applyFormat(editor, 'clear')
              }}
            >
              Quitar formato
            </MenuItem>
            <MenuItem
              onClick={() => {
                close()
                changeList(editor, 'paragraph')
              }}
            >
              Sin lista
            </MenuItem>
          </Menu>
        </>
      )}
      <div className="note-toolbar-actions">
        {status}
        {!docked && (
          <CopyButton
            aria-label="Copiar nota"
            iconOnly
            text={() =>
              noteEditorText(editor, (id) => {
                const cached = queryClient.getQueryState<ReferenceItem>(
                  referenceKeys.item(owner, space, id),
                )
                return cached?.status === 'success' && cached.data?.title
                  ? `@${cached.data.title}`
                  : '[Referencia no disponible]'
              })
            }
          />
        )}
        {!readOnly && versionTool}
      </div>
    </div>
  )

  if (!docked) return toolbar
  return (
    <div className="note-toolbar-slot">
      <div
        className="note-toolbar-dock"
        style={keyboardInset === null ? undefined : { bottom: keyboardInset }}
      >
        {toolbar}
        {!readOnly && aiTool}
        {keyboardInset !== null && (
          <IconButton
            aria-label="Ocultar teclado"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              editor.commands.blur()
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
            }}
          >
            <SvgIcon>
              <path d="M2 5h20v12H2zm2 2v8h16V7zm2 2h2v2H6zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h1v2h-1zM7 12h10v2H7zm1 7h8l-4 4z" />
            </SvgIcon>
          </IconButton>
        )}
      </div>
    </div>
  )
}
