import { Editor } from '@tiptap/core'
import { history, undo } from '@tiptap/pm/history'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { EditorState, NodeSelection, TextSelection } from '@tiptap/pm/state'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lineCut } from './lineCut'
import { noteExtensions } from './noteExtensions'

let editor: Editor

beforeEach(() => {
  editor = new Editor({ extensions: noteExtensions })
})

afterEach(() => editor.destroy())

function block(type: string, text: string) {
  const { schema } = editor
  return schema.node(type, null, text ? schema.text(text) : undefined)
}

function list(type: string, ...rows: string[]) {
  const itemType = type === 'taskList' ? 'taskItem' : 'listItem'
  return editor.schema.node(
    type,
    null,
    rows.map((text) => editor.schema.node(itemType, null, block('paragraph', text))),
  )
}

function stateAt(content: ProseMirrorNode[], row: number, offset = 0) {
  const doc = editor.schema.node('doc', null, content)
  const rows: number[] = []
  doc.descendants((node, pos) => {
    if (node.isTextblock) rows.push(pos + 1)
    return !node.isTextblock
  })
  return EditorState.create({
    doc,
    selection: TextSelection.create(doc, rows[row] + offset),
    plugins: [history()],
  })
}

function cutAt(state: EditorState) {
  const result = lineCut(state)
  if (!result) throw new Error('Expected a line cut')
  result.tr.doc.check()
  expect(result.tr.getMeta('uiEvent')).toBe('cut')
  expect(result.tr.scrolledIntoView).toBe(true)
  return result
}

function expectCursor(state: EditorState, rowText: string, offset = 0) {
  expect(state.selection).toBeInstanceOf(TextSelection)
  expect(state.selection.empty).toBe(true)
  expect(state.selection.$from.parent.textContent).toBe(rowText)
  expect(state.selection.$from.parentOffset).toBe(offset)
}

describe('lineCut', () => {
  it('removes an entire heading and puts the cursor at the start of the next row', () => {
    const first = block('paragraph', 'antes')
    const next = block('paragraph', 'después')
    const initial = stateAt([first, block('heading', 'título'), next], 1, 3)
    const { text, tr } = cutAt(initial)
    expect(text).toBe('título\n')
    expect(tr.doc.eq(editor.schema.node('doc', null, [first, next]))).toBe(true)
    expectCursor(initial.apply(tr), 'después')
  })

  it('cuts a legacy multiline paragraph as one row and omits inline references', () => {
    const { schema } = editor
    const row = schema.node('paragraph', null, [
      schema.text('uno\n'),
      schema.node('reference', { id: 'example' }),
      schema.text('dos'),
    ])
    const { text, tr } = cutAt(stateAt([row, block('paragraph', 'siguiente')], 0, 5))
    expect(text).toBe('uno\ndos\n')
    expect(tr.doc.childCount).toBe(1)
    expect(tr.doc.firstChild?.textContent).toBe('siguiente')
  })

  it.each(['bulletList', 'orderedList', 'taskList'])('removes an item from a %s', (type) => {
    const initial = stateAt([list(type, 'A', 'B', 'C')], 1, 1)
    const { text, tr } = cutAt(initial)
    expect(text).toBe('B\n')
    expect(tr.doc.firstChild?.eq(list(type, 'A', 'C'))).toBe(true)
    expectCursor(initial.apply(tr), 'C')
  })

  it('removes the entire list when cutting its only item', () => {
    const before = block('paragraph', 'antes')
    const initial = stateAt([before, list('orderedList', 'único')], 1, 2)
    const { text, tr } = cutAt(initial)
    expect(text).toBe('único\n')
    expect(tr.doc.eq(editor.schema.node('doc', null, [before]))).toBe(true)
    expectCursor(initial.apply(tr), 'antes')
  })

  it('moves into the next block when cutting the last item of a list in the middle', () => {
    const next = block('paragraph', 'después')
    const initial = stateAt([list('bulletList', 'A', 'B'), next], 1, 1)
    const { tr } = cutAt(initial)
    expect(tr.doc.firstChild?.eq(list('bulletList', 'A'))).toBe(true)
    expectCursor(initial.apply(tr), 'después')
  })

  it.each([
    { code: 'uno\ndos\ntres', offset: 5, cut: 'dos\n', remaining: 'uno\ntres', cursor: 4 },
    { code: 'uno\ndos\ntres', offset: 12, cut: 'tres\n', remaining: 'uno\ndos', cursor: 4 },
    { code: '\nuno', offset: 0, cut: '\n', remaining: 'uno', cursor: 0 },
    { code: 'uno\n', offset: 4, cut: '\n', remaining: 'uno', cursor: 0 },
    { code: 'uno\r\ndos\r\ntres', offset: 6, cut: 'dos\n', remaining: 'uno\r\ntres', cursor: 5 },
    { code: 'uno\r\ndos', offset: 8, cut: 'dos\n', remaining: 'uno', cursor: 0 },
    { code: 'uno\rdos', offset: 4, cut: 'dos\n', remaining: 'uno', cursor: 0 },
    {
      code: 'uno\rdos\n\ntres',
      offset: 5,
      cut: 'dos\n',
      remaining: 'uno\r\n\ntres',
      cursor: 5,
    },
  ])('cuts a code line at offset $offset in $code', ({ code, offset, cut, remaining, cursor }) => {
    const initial = stateAt([block('codeBlock', code)], 0, offset)
    const { text, tr } = cutAt(initial)
    expect(text).toBe(cut)
    expect(tr.doc.firstChild?.eq(block('codeBlock', remaining))).toBe(true)
    expectCursor(initial.apply(tr), remaining, cursor)
  })

  it('removes a single-line code block and moves to the preceding last code line', () => {
    const before = block('codeBlock', 'uno\ndos')
    const initial = stateAt([before, block('codeBlock', 'return 1')], 1, 2)
    const { text, tr } = cutAt(initial)
    expect(text).toBe('return 1\n')
    expect(tr.doc.childCount).toBe(1)
    expect(tr.doc.firstChild?.eq(before)).toBe(true)
    expectCursor(initial.apply(tr), 'uno\ndos', 4)
  })

  it('leaves one editable empty paragraph after cutting the sole row', () => {
    const initial = stateAt([block('paragraph', 'única')], 0, 2)
    const { text, tr } = cutAt(initial)
    expect(text).toBe('única\n')
    expect(tr.doc.eq(editor.schema.node('doc', null, [block('paragraph', '')]))).toBe(true)
    expectCursor(initial.apply(tr), '')
  })

  it('leaves text and node selections to the normal cut', () => {
    const initial = stateAt([block('paragraph', 'texto'), editor.schema.node('separator')], 0)
    const { doc, tr } = initial
    expect(lineCut(initial.apply(tr.setSelection(TextSelection.create(doc, 1, 4))))).toBeNull()
    expect(
      lineCut(
        initial.apply(initial.tr.setSelection(NodeSelection.create(doc, doc.child(0).nodeSize))),
      ),
    ).toBeNull()
  })

  it('undoes each cut separately and restores the original cursor', () => {
    const initial = stateAt(
      ['A', 'B', 'C'].map((text) => block('paragraph', text)),
      1,
      1,
    )
    let state = initial.apply(initial.tr.insertText('!'))
    const beforeCuts = state
    state = state.apply(cutAt(state).tr)
    const afterFirstCut = state
    state = state.apply(cutAt(state).tr)

    const dispatch = (tr: typeof state.tr) => {
      state = state.apply(tr)
    }
    expect(undo(state, dispatch)).toBe(true)
    expect(state.doc.eq(afterFirstCut.doc)).toBe(true)
    expectCursor(state, 'C')
    expect(undo(state, dispatch)).toBe(true)
    expect(state.doc.eq(beforeCuts.doc)).toBe(true)
    expectCursor(state, 'B!', 2)
    expect(undo(state, dispatch)).toBe(true)
    expect(state.doc.eq(initial.doc)).toBe(true)
  })
})

describe('noteLineCut', () => {
  it('undoes immediate typing separately from a code line cut', () => {
    const code = 'uno\ndos\ntres'
    editor.commands.setContent({ type: 'doc', content: [block('codeBlock', code).toJSON()] })
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 6)))
    const event = new Event('cut', { bubbles: true, cancelable: true })
    const setData = vi.fn()
    Object.defineProperty(event, 'clipboardData', { value: { setData } })
    editor.view.dom.dispatchEvent(event)
    expect(setData).toHaveBeenCalledExactlyOnceWith('text/plain', 'dos\n')
    expectCursor(editor.state, 'uno\ntres', 4)
    editor.view.dispatch(editor.state.tr.insertText('X'))
    expectCursor(editor.state, 'uno\nXtres', 5)

    expect(editor.commands.undo()).toBe(true)
    expectCursor(editor.state, 'uno\ntres', 4)
    expect(editor.commands.undo()).toBe(true)
    expectCursor(editor.state, code, 5)
  })

  it.each(['missing clipboard', 'failed write', 'read only'])(
    'keeps the row with %s',
    (condition) => {
      editor.commands.setContent({ type: 'doc', content: [block('paragraph', 'texto').toJSON()] })
      editor.setEditable(condition !== 'read only')
      const doc = editor.state.doc
      const event = new Event('cut', { bubbles: true, cancelable: true })
      const setData = vi.fn(() => {
        throw new Error('Clipboard unavailable')
      })
      if (condition !== 'missing clipboard') {
        Object.defineProperty(event, 'clipboardData', { value: { setData } })
      }
      editor.view.dom.dispatchEvent(event)
      expect(editor.state.doc.eq(doc)).toBe(true)
      expect(event.defaultPrevented).toBe(false)
      expect(setData).toHaveBeenCalledTimes(condition === 'failed write' ? 1 : 0)
    },
  )
})
