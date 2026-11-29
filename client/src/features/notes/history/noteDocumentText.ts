import type { FreeNoteDocument } from '../notesApi'

type Inline = Extract<FreeNoteDocument['content'][number], { type: 'paragraph' }>['content']

function inlineText(content: Inline) {
  return (content ?? []).map((node) => (node.type === 'text' ? node.text : '[Referencia]')).join('')
}

export function noteDocumentLines(document: FreeNoteDocument): string[] {
  return document.content.flatMap((block) => {
    switch (block.type) {
      case 'separator':
        return '────────'
      case 'bulletList':
      case 'orderedList':
        return block.content.map(({ content }) => inlineText(content[0].content))
      case 'taskList':
        return block.content.map(
          ({ attrs, content }) =>
            `${attrs?.checked ? '[x]' : '[ ]'} ${inlineText(content[0].content)}`,
        )
      default:
        return inlineText(block.content)
    }
  })
}

export function noteDocumentText(document: FreeNoteDocument): string {
  return noteDocumentLines(document).join('\n')
}
