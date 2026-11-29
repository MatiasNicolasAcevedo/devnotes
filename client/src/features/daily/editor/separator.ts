import { mergeAttributes, Node } from '@tiptap/core'
import type { EditorState, Transaction } from '@tiptap/pm/state'

/** Comandos de teclado que producen separadores y su ancho correspondiente. */
const SEPARATOR_COMMANDS = new Map<string, 25 | 50 | 75 | 100>([
  ['--25', 25],
  ['--50', 50],
  ['--75', 75],
  ['---', 100],
])

/**
 * Convierte un párrafo que contiene solo un comando exacto de texto sin marcas.
 * Retorna true si se realizó la conversión, false de lo contrario.
 */
export function tryConvertToSeparator(
  state: EditorState,
  dispatch: (tr: Transaction) => void,
  isEditable: boolean,
): boolean {
  const { selection } = state
  const { $from, empty } = selection

  if (!empty) return false
  if (!isEditable) return false

  const paragraph = $from.parent
  if ($from.depth !== 1 || paragraph.type.name !== 'paragraph') return false

  if ($from.parentOffset < paragraph.content.size) return false
  const command = paragraph.firstChild
  if (paragraph.childCount !== 1 || !command?.isText || command.marks.length > 0) return false
  const width = SEPARATOR_COMMANDS.get(command.textContent)
  if (width === undefined) return false

  const pos = $from.before()
  const sepNode = state.schema.nodes.separator.create({ width })
  dispatch(
    state.tr
      .replaceWith(pos, pos + paragraph.nodeSize, sepNode)
      .insert(pos + sepNode.nodeSize, state.schema.nodes.paragraph.create()),
  )
  return true
}

/**
 * Intenta borrar el separador anterior desde un paragraph vacío.
 */
export function tryDeletePreviousSeparator(
  state: EditorState,
  dispatch: (tr: Transaction) => void,
  isEditable: boolean,
): boolean {
  const { selection } = state
  const { $from } = selection

  if (!isEditable) return false

  const paragraph = $from.parent
  if ($from.depth !== 1 || paragraph.type.name !== 'paragraph') return false
  if (paragraph.content.size > 0) return false
  if ($from.parentOffset > 0) return false

  // Position of the start of the current paragraph
  const paraStart = $from.before()
  if (paraStart < 1) return false

  // The node immediately before this paragraph
  const prevPos = paraStart - 1
  const prevNode = state.doc.nodeAt(prevPos)
  if (!prevNode || prevNode.type.name !== 'separator') return false

  // Delete the separator (from prevPos to paraStart)
  // This removes the separator and leaves the empty paragraph
  dispatch(state.tr.delete(prevPos, paraStart))
  return true
}

export const Separator = Node.create({
  name: 'separator',

  addAttributes() {
    return {
      width: {
        default: 50,
        parseHTML: (el) => {
          const w = el.getAttribute('data-width')
          return w ? Number(w) : 50
        },
        renderHTML: (attrs) => ({ 'data-width': attrs.width }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'hr[data-type="separator"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['hr', mergeAttributes(HTMLAttributes, { 'data-type': 'separator' })]
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state, view } = this.editor
        return tryConvertToSeparator(state, view.dispatch.bind(view), this.editor.isEditable)
      },

      Backspace: () => {
        const { state, view } = this.editor
        return tryDeletePreviousSeparator(state, view.dispatch.bind(view), this.editor.isEditable)
      },
    }
  },
})
