import { Extension, type Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { Plugin, TextSelection } from '@tiptap/pm/state'
import { Link } from './link'
import { Reference } from './reference'
import { Separator } from './separator'
import { freeNoteExtensions } from './freeNoteContent'
import { applyFormat } from './freeNoteFormatting'
import { lineCut } from './lineCut'

const blockShortcuts = Extension.create({
  name: 'noteBlockShortcuts',
  addKeyboardShortcuts() {
    const format = (value: 'paragraph' | 1 | 2 | 3) => {
      if (!this.editor.isEditable) return false
      applyFormat(this.editor, value)
      return true
    }
    return {
      'Mod-Alt-0': () => format('paragraph'),
      'Mod-Alt-1': () => format(1),
      'Mod-Alt-2': () => format(2),
      'Mod-Alt-3': () => format(3),
    }
  },
})

const unmarkedReferences = Extension.create({
  name: 'unmarkedNoteReferences',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _previous, state) {
          if (!transactions.some((transaction) => transaction.docChanged)) return null
          const { doc, schema, tr } = state
          doc.descendants((node, position) => {
            if (node.type === schema.nodes.reference) {
              // El formato de una selección no agrega marcas al átomo persistido.
              for (const mark of node.marks) tr.removeNodeMark(position, mark)
            }
          })
          return tr.docChanged ? tr : null
        },
      }),
    ]
  },
})

const lineCutMeta = 'noteLineCut'

const lineCutExtension = Extension.create({
  name: lineCutMeta,
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _previous, state) {
          // Separa también la edición siguiente, sin otro cambio de documento.
          return transactions.some((transaction) => transaction.getMeta(lineCutMeta))
            ? closeHistory(state.tr)
            : null
        },
        props: {
          handleDOMEvents: {
            cut(view, event) {
              if (!view.editable || !event.clipboardData) return false
              const cut = lineCut(view.state)
              if (!cut) return false
              try {
                event.clipboardData.setData('text/plain', cut.text)
              } catch {
                return false
              }
              event.preventDefault()
              view.dispatch(cut.tr.setMeta(lineCutMeta, true))
              return true
            },
          },
        },
      }),
    ]
  },
})

export const noteExtensions = [
  ...freeNoteExtensions,
  Separator.extend({ group: 'block' }),
  Reference,
  Link,
  blockShortcuts,
  unmarkedReferences,
  lineCutExtension,
]

export function insertSeparator(editor: Editor) {
  const { selection, schema, tr } = editor.state
  const { $to } = selection
  const emptyParagraph =
    selection.empty &&
    $to.depth === 1 &&
    $to.parent.type === schema.nodes.paragraph &&
    $to.parent.content.size === 0
  const end = $to.depth > 0 ? $to.after(1) : $to.pos
  const start = emptyParagraph ? $to.before(1) : end
  tr.replaceWith(start, end, [
    schema.nodes.separator.create({ width: 100 }),
    schema.nodes.paragraph.create(),
  ])
  tr.setSelection(TextSelection.create(tr.doc, start + 2))
  editor.view.dispatch(tr.scrollIntoView())
  editor.commands.focus()
}
