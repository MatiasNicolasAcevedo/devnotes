import { describe, expect, it } from 'vitest'
import { freeNoteInput } from './api'

const paragraph = { type: 'paragraph', content: [{ type: 'text', text: 'Preparar' }] }
const listItem = { type: 'listItem', content: [paragraph] }
const taskItem = { type: 'taskItem', attrs: { checked: true }, content: [paragraph] }
const codeBlock = {
  type: 'codeBlock',
  attrs: { language: 'json' },
  content: [{ type: 'text', text: '\n  {"incompleto":\t\r\n' }],
}
const markedText = { type: 'text', text: 'Detalle', marks: [{ type: 'bold' }] }
const heading = { type: 'heading', attrs: { level: 2 }, content: [markedText] }
const reference = {
  type: 'reference',
  attrs: { id: '01900000-0000-7000-8000-000000000101' },
}
const separator = { type: 'separator', attrs: { width: 75 } }
const linkedText = (href: string) => ({
  ...markedText,
  marks: [...markedText.marks, { type: 'link', attrs: { href } }],
})

function parse(...content: unknown[]) {
  return freeNoteInput.safeParse({ title: 'Listas', document: { type: 'doc', content } })
}

describe('free note document', () => {
  it('preserves daily and free note content in the same document', () => {
    const linked = linkedText('https://example.test/path')
    const richParagraph = {
      type: 'paragraph',
      content: [linked, reference, { ...markedText, marks: [] }],
    }
    const content = [
      separator,
      richParagraph,
      { ...heading, content: [linked] },
      {
        type: 'orderedList',
        attrs: { start: 2 },
        content: [{ ...listItem, content: [richParagraph] }],
      },
      { type: 'taskList', content: [taskItem] },
      codeBlock,
    ]
    expect(parse(...content)).toMatchObject({ success: true, data: { document: { content } } })
  })

  it.each([
    'javascript:alert(1)',
    '/relative',
    'https://user@example.test',
    'https://@example.test',
    'https:///path',
    'https://example.test/a%zz',
    'https://bad_host.test',
  ])('rejects invalid link %s', (href) =>
    expect(parse({ ...paragraph, content: [linkedText(href)] }).success).toBe(false),
  )

  it.each([
    'HTTP://example.test:99999/año',
    'https://[::ffff:001.2.3.4]/',
    'https://[fe80::1%eth0]/',
  ])('preserves the link %s as stored', (href) => {
    const block = { ...paragraph, content: [linkedText(href)] }
    expect(parse(block)).toMatchObject({ success: true, data: { document: { content: [block] } } })
  })

  it.each([
    { ...separator, attrs: { width: 30 } },
    { ...heading, content: [reference] },
    { ...codeBlock, content: [linkedText('https://example.test')] },
    {
      ...paragraph,
      content: [{ ...reference, attrs: { id: reference.attrs.id.toUpperCase() + 'A' } }],
    },
  ])('rejects invalid unified content %j', (block) => {
    expect(parse(block).success).toBe(false)
  })

  it('preserves all heading levels and bold in prose and list paragraphs', () => {
    const boldParagraph = { type: 'paragraph', content: [markedText] }
    const content = [
      ...[1, 2, 3].map((level) => ({ ...heading, attrs: { level } })),
      boldParagraph,
      { type: 'bulletList', content: [{ ...listItem, content: [boldParagraph] }] },
      codeBlock,
    ]
    expect(parse(...content)).toMatchObject({ success: true, data: { document: { content } } })
  })

  it.each([
    { type: 'heading' },
    { ...heading, attrs: { level: '2' } },
    { ...heading, attrs: { level: 4 } },
    { ...heading, attrs: { level: 1.5 } },
    { ...heading, attrs: { level: 2, extra: true } },
    { ...heading, content: [{ ...markedText, marks: [{ type: 'italic' }] }] },
    { ...heading, content: [{ ...markedText, marks: [{ type: 'bold', attrs: {} }] }] },
    { ...heading, content: [{ ...markedText, marks: [...markedText.marks, ...markedText.marks] }] },
    { ...codeBlock, content: [markedText] },
    { type: 'bulletList', content: [{ ...listItem, content: [heading] }] },
  ])('rejects invalid formatting in %j', (block) => {
    expect(parse(block).success).toBe(false)
  })

  it('keeps earlier paragraphs and preserves each supported list structure', () => {
    const content = [
      paragraph,
      { type: 'bulletList', content: [listItem] },
      { type: 'orderedList', attrs: { start: 1 }, content: [listItem] },
      { type: 'taskList', content: [taskItem] },
    ]
    expect(parse(...content)).toMatchObject({ success: true, data: { document: { content } } })
    expect(parse(paragraph).success).toBe(true)
  })

  it.each([
    { type: 'orderedList', attrs: { start: 0 }, content: [listItem] },
    { type: 'orderedList', attrs: { start: 1.5 }, content: [listItem] },
    { type: 'bulletList', content: [taskItem] },
    { type: 'taskList', content: [{ ...taskItem, attrs: { checked: 'true' } }] },
    {
      type: 'bulletList',
      content: [{ ...listItem, content: [paragraph, { type: 'bulletList', content: [listItem] }] }],
    },
  ])('rejects invalid list structure and attributes: %j', (list) => {
    expect(parse(list).success).toBe(false)
  })

  it('counts text across paragraphs and list items', () => {
    const longParagraph = {
      type: 'paragraph',
      content: [{ type: 'text', text: '🧪'.repeat(100_000) }],
    }
    const list = { type: 'bulletList', content: [{ ...listItem, content: [longParagraph] }] }
    expect(parse(list).success).toBe(true)
    expect(parse(list, paragraph).success).toBe(false)
  })

  it.each(['json', 'sql', 'text'])('preserves code text and empty %s blocks', (language) => {
    const attrs = { language }
    const content = [
      { ...codeBlock, attrs },
      { type: 'codeBlock', attrs },
    ]
    expect(parse(...content)).toMatchObject({ success: true, data: { document: { content } } })
  })

  it.each([
    { type: 'codeBlock' },
    { ...codeBlock, attrs: { language: 'javascript' } },
    { ...codeBlock, attrs: { language: 'sql', extra: true } },
    { ...codeBlock, content: [paragraph] },
    { ...codeBlock, content: [{ ...codeBlock.content[0], marks: [] }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [codeBlock] }] },
  ])('rejects invalid code structure: %j', (invalid) => {
    expect(parse(invalid).success).toBe(false)
  })

  it('counts code text towards the shared limit', () => {
    const atLimit = { ...codeBlock, content: [{ type: 'text', text: '🧪'.repeat(100_000) }] }
    expect(parse(atLimit).success).toBe(true)
    expect(parse(atLimit, paragraph).success).toBe(false)
  })

  it('enforces top-level blocks, references, and both link limits', () => {
    const blocks = Array.from({ length: 2000 }, () => ({ type: 'paragraph' }))
    expect(parse(...blocks).success).toBe(true)
    expect(parse(...blocks, paragraph).success).toBe(false)

    const references = Array.from({ length: 100 }, () => reference)
    expect(parse({ ...paragraph, content: references }).success).toBe(true)
    expect(
      parse({ ...paragraph, content: references }, { ...paragraph, content: [reference] }).success,
    ).toBe(false)

    const prefix = 'https://example.test/'
    const href = prefix.padEnd(2048, 'a')
    const tail = prefix.padEnd(1696, 'b')
    const links = Array.from({ length: 48 }, () => linkedText(href))
    expect(parse({ ...paragraph, content: [...links, linkedText(tail)] }).success).toBe(true)
    expect(parse({ ...paragraph, content: [...links, linkedText(tail + 'b')] }).success).toBe(false)
    expect(parse({ ...paragraph, content: [linkedText(href + 'a')] }).success).toBe(false)
  })

  it('enforces the compact UTF-8 byte limit independently of text length', () => {
    const content = Array.from({ length: 34_000 }, () => ({ type: 'text', text: '🧪' }))
    const tail = { type: 'text', text: '' }
    const block = { ...paragraph, content: [...content, tail] }
    const bytes = new TextEncoder().encode(JSON.stringify({ type: 'doc', content: [block] })).length
    tail.text = 'a'.repeat(1024 * 1024 - bytes)
    expect(parse(block).success).toBe(true)
    tail.text += 'a'
    expect(parse(block).success).toBe(false)
  })
})
