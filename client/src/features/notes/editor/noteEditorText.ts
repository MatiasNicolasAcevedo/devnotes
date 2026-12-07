import type { Fragment } from '@tiptap/pm/model'
import type { Editor } from '@tiptap/react'

export function noteClipboardText(content: Fragment): string {
  const lines: string[] = []
  content.descendants((node) => {
    if (!node.isTextblock) return true
    lines.push(node.textContent)
    return false
  })
  return lines.join('\n')
}

export function noteEditorText(editor: Editor, referenceLabel: (id: string) => string): string {
  return editor.getText({
    blockSeparator: '\n',
    textSerializers: {
      reference: ({ node }) => {
        const id: unknown = node.attrs.id
        return typeof id === 'string' ? referenceLabel(id) : '[Referencia no disponible]'
      },
    },
  })
}
