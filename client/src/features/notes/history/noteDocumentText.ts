import type { FreeNoteDocument } from '../notesApi'

type Inline = Extract<FreeNoteDocument['content'][number], { type: 'paragraph' }>['content']

function inlineText(content: Inline, label: (id: string) => string) {
  return (content ?? [])
    .map((node) => (node.type === 'text' ? node.text : label(node.attrs.id)))
    .join('')
}

export const separatorText = '────────'
export const taskPrefix = (checked?: boolean) => (checked ? '[x] ' : '[ ] ')

export function noteDocumentLines(
  document: FreeNoteDocument,
  label: (id: string) => string = () => '[Referencia]',
): string[] {
  return document.content.flatMap((block) => {
    switch (block.type) {
      case 'separator':
        return separatorText
      case 'bulletList':
      case 'orderedList':
        return block.content.map(({ content }) => inlineText(content[0].content, label))
      case 'taskList':
        return block.content.map(
          ({ attrs, content }) =>
            `${taskPrefix(attrs?.checked)}${inlineText(content[0].content, label)}`,
        )
      default:
        return inlineText(block.content, label)
    }
  })
}

export function noteDocumentText(
  document: FreeNoteDocument,
  label?: (id: string) => string,
): string {
  return noteDocumentLines(document, label).join('\n')
}
