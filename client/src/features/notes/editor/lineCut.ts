import { closeHistory } from '@tiptap/pm/history'
import { Fragment, type ResolvedPos } from '@tiptap/pm/model'
import { Selection, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import { noteClipboardText } from './noteEditorText'

type LineCut = { text: string; tr: Transaction }

function codeLineAt(code: string, offset: number) {
  let start = 0
  let precedingBreak = 0
  for (const lineBreak of code.matchAll(/\r\n|[\r\n]/g)) {
    const { index } = lineBreak
    const after = index + lineBreak[0].length
    if (offset < after) return { start, end: index, after, precedingBreak }
    precedingBreak = index
    start = after
  }
  return { start, end: code.length, after: code.length, precedingBreak }
}

function lineStart($cursor: ResolvedPos) {
  if (!$cursor.parent.type.spec.code) return $cursor.start()
  return $cursor.start() + codeLineAt($cursor.parent.textContent, $cursor.parentOffset).start
}

function cutWithinCode(state: EditorState, $cursor: ResolvedPos): LineCut | null {
  const code = $cursor.parent.textContent
  const { start, end, after, precedingBreak } = codeLineAt(code, $cursor.parentOffset)
  const hasFollowingBreak = end !== after
  if (start === 0 && !hasFollowingBreak) return null

  // Use the following break when there is one, otherwise remove the preceding break.
  const codeStart = $cursor.start()
  const from = codeStart + (hasFollowingBreak ? start : precedingBreak)
  const to = codeStart + after
  // Complete the preceding CR so the next row's LF still counts as a separate break.
  const extraLF = code[start - 1] === '\r' && code[after] === '\n' ? '\n' : ''
  const tr = extraLF ? state.tr.insertText(extraLF, from, to) : state.tr.delete(from, to)
  const cursor = lineStart(tr.doc.resolve(from + extraLF.length))
  return { text: code.slice(start, end), tr: tr.setSelection(TextSelection.create(tr.doc, cursor)) }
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
