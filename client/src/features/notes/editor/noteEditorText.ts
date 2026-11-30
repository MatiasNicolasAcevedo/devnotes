import type { Editor } from '@tiptap/react'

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
