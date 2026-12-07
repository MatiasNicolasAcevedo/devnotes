import { closeHistory } from '@tiptap/pm/history'
import { Fragment, type ResolvedPos } from '@tiptap/pm/model'
import { Selection, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import { noteClipboardText } from './noteEditorText'

type LineCut = { text: string; tr: Transaction }

function lineStart($cursor: ResolvedPos) {
  if (!$cursor.parent.type.spec.code) return $cursor.start()
  const preceding = $cursor.parent.textContent.slice(0, $cursor.parentOffset)
  return $cursor.start() + preceding.lastIndexOf('\n') + 1
}

function cutWithinCode(state: EditorState, $cursor: ResolvedPos): LineCut | null {
  const code = $cursor.parent.textContent
  const start = lineStart($cursor)
  const lineBreak = code.indexOf('\n', $cursor.parentOffset)
  if (start === $cursor.start() && lineBreak === -1) return null

  const end = lineBreak === -1 ? $cursor.end() : $cursor.start() + lineBreak
  const text = code.slice(start - $cursor.start(), end - $cursor.start())
  // Use the following break when there is one, otherwise remove the preceding break.
  const tr = lineBreak === -1 ? state.tr.delete(start - 1, end) : state.tr.delete(start, end + 1)
  const cursor = lineBreak === -1 ? lineStart(tr.doc.resolve(start - 1)) : start
  return { text, tr: tr.setSelection(TextSelection.create(tr.doc, cursor)) }
}

function cutWholeRow(state: EditorState, $cursor: ResolvedPos): LineCut | null {
  let depth = $cursor.depth
  if (depth === 3) {
    const item = $cursor.node(2).type
    if (item !== state.schema.nodes.listItem && item !== state.schema.nodes.taskItem) return null
    depth = $cursor.node(1).childCount === 1 ? 1 : 2
  } else if (depth !== 1 || !$cursor.parent.isTextblock) {
    return null
  }

  const from = $cursor.before(depth)
  const to = $cursor.after(depth)
  const text = noteClipboardText(Fragment.from($cursor.node(depth)))
  const tr =
    from === 0 && to === state.doc.content.size
      ? state.tr.replaceWith(from, to, state.schema.nodes.paragraph.create())
      : state.tr.delete(from, to)
  const $gap = tr.doc.resolve(from)
  const next = Selection.findFrom($gap, 1, true) ?? Selection.findFrom($gap, -1, true)
  const selection = next
    ? TextSelection.create(tr.doc, lineStart(next.$from))
    : Selection.near($gap)
  return { text, tr: tr.setSelection(selection) }
}

export function lineCut(state: EditorState): LineCut | null {
  if (!(state.selection instanceof TextSelection) || !state.selection.$cursor) return null
  const { $cursor } = state.selection
  const withinCode = $cursor.parent.type.spec.code ? cutWithinCode(state, $cursor) : null
  const cut = withinCode ?? cutWholeRow(state, $cursor)
  if (!cut) return null
  return {
    text: cut.text + '\n',
    tr: closeHistory(cut.tr.setMeta('uiEvent', 'cut').scrollIntoView()),
  }
}
