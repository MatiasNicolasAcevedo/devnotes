import { z } from 'zod'
import { http, type RequestOptions } from '../../services/http'
import type { Space } from '../spaces/space'
import { codeLanguages } from './codeLanguages'

const maxBlocks = 2000
const maxTextPoints = 100_000
const maxReferences = 100
const maxHrefLength = 2048
const maxHrefTotal = 100_000
const maxJsonBytes = 1024 * 1024

export function firstInvalidCharacter(text: string) {
  let index = 0
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0
    if (code === 0 || (code >= 0xd800 && code <= 0xdfff)) return { code, index }
    index += character.length
  }
  return null
}

const storableText = z.string().refine((text) => !firstInvalidCharacter(text))
const text = { type: z.literal('text'), text: storableText.min(1) }
const plainTextContent = z.array(z.strictObject(text))

const dottedIpv4 = /^\d+(?:\.\d+){3}$/

function isHttpHref(href: string) {
  const parts = /^https?:\/\/([^/?#]+)(\/[^?#]*)?(\?[^#]*)?(#[^#]*)?$/i.exec(href)
  if (!parts || /[\p{Cc}\p{Z}"<>\\^`{|}]/u.test(href)) return false
  const [, authority, path = '', query = '', fragment = ''] = parts
  if (
    path.includes('[') ||
    path.includes(']') ||
    /%(?![\da-f]{2})/i.test(path + query + fragment)
  ) {
    return false
  }
  const hostAndPort = /^(\[[\da-f:.]+(?:%[\w.]+)?\]|[a-z\d.-]+)(?::(\d*))?$/i.exec(authority)
  if (!hostAndPort || Number(hostAndPort[2] || 0) > 2_147_483_647) return false
  const host = hostAndPort[1]
  if (host.startsWith('[')) {
    // WHATWG URLs omit URI scope IDs and require embedded IPv4 without leading zeros.
    const address = host
      .replace(/%[^\]]+/, '')
      .replace(/\d+(?:\.\d+){3}(?=\])/, (ipv4) => ipv4.split('.').map(Number).join('.'))
    return URL.canParse('http://' + address + '/')
  }
  if (dottedIpv4.test(host)) {
    return host.split('.').every((part) => Number(part) <= 255)
  }
  const labels = host.replace(/\.$/, '').split('.')
  return (
    labels.every((label) => /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label)) &&
    (labels.length === 1 || /^[a-z]/i.test(labels[labels.length - 1]))
  )
}

const mark = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('bold') }),
  z.strictObject({
    type: z.literal('link'),
    attrs: z.strictObject({
      href: storableText
        .max(maxHrefLength)
        .refine(isHttpHref, 'Ingresá un enlace HTTP o HTTPS válido.'),
    }),
  }),
])
const markedText = z.strictObject({
  ...text,
  marks: z
    .array(mark)
    .max(2)
    .refine((marks) => new Set(marks.map(({ type }) => type)).size === marks.length)
    .optional(),
})
const reference = z.strictObject({
  type: z.literal('reference'),
  attrs: z.strictObject({
    id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
  }),
})
const paragraph = z.strictObject({
  type: z.literal('paragraph'),
  content: z.array(z.discriminatedUnion('type', [markedText, reference])).optional(),
})
const itemParagraph = z.tuple([paragraph])
const listItem = z.strictObject({ type: z.literal('listItem'), content: itemParagraph })
const taskItem = z.strictObject({
  type: z.literal('taskItem'),
  attrs: z.strictObject({ checked: z.boolean() }).optional(),
  content: itemParagraph,
})
const block = z.discriminatedUnion('type', [
  paragraph,
  z.strictObject({
    type: z.literal('heading'),
    attrs: z.strictObject({ level: z.literal([1, 2, 3]) }),
    content: z.array(markedText).optional(),
  }),
  z.strictObject({
    type: z.literal('codeBlock'),
    attrs: z.strictObject({ language: z.enum(codeLanguages) }),
    content: plainTextContent.optional(),
  }),
  z.strictObject({ type: z.literal('bulletList'), content: z.array(listItem).min(1) }),
  z.strictObject({
    type: z.literal('orderedList'),
    attrs: z.strictObject({ start: z.number().min(1).refine(Number.isInteger) }).optional(),
    content: z.array(listItem).min(1),
  }),
  z.strictObject({ type: z.literal('taskList'), content: z.array(taskItem).min(1) }),
  z.strictObject({
    type: z.literal('separator'),
    attrs: z.strictObject({ width: z.literal([25, 50, 75, 100]) }),
  }),
])
const documentSchema = z
  .strictObject({
    type: z.literal('doc'),
    content: z.array(block).min(1).max(maxBlocks, 'La nota superaría el límite de 2.000 bloques.'),
  })
  .superRefine((document, ctx) => {
    let textPoints = 0
    let references = 0
    let hrefLength = 0
    for (const block of document.content) {
      if (block.type === 'separator') continue
      const textBlocks =
        block.type === 'paragraph' || block.type === 'heading' || block.type === 'codeBlock'
          ? [block]
          : block.content.map((item) => item.content[0])
      for (const textBlock of textBlocks) {
        for (const node of textBlock.content ?? []) {
          if (node.type === 'reference') {
            references++
            continue
          }
          textPoints += Array.from(node.text).length
          if ('marks' in node) {
            for (const mark of node.marks ?? []) {
              if (mark.type === 'link') hrefLength += mark.attrs.href.length
            }
          }
        }
      }
    }
    const limit = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (textPoints > maxTextPoints) {
      limit('La nota superaría el límite de 100.000 caracteres.')
    } else if (references > maxReferences) {
      limit('La nota superaría el límite de 100 referencias.')
    } else if (hrefLength > maxHrefTotal) {
      limit('Los enlaces de la nota superarían el límite de 100.000 caracteres.')
    } else if (new TextEncoder().encode(JSON.stringify(document)).length > maxJsonBytes) {
      limit('La nota superaría el tamaño máximo de 1 MiB.')
    }
  })

const titleSchema = storableText
  .transform((title) => title.replace(/^[\p{Z}\t\n\v\f\r\u0085]+|[\p{Z}\t\n\v\f\r\u0085]+$/gu, ''))
  .refine(
    (title) => Array.from(title).length >= 1 && Array.from(title).length <= 160,
    'Escribí un título de 1 a 160 caracteres.',
  )

export const freeNoteInput = z.object({ title: titleSchema, document: documentSchema })
export type FreeNoteInput = z.infer<typeof freeNoteInput>
export type FreeNoteDocument = FreeNoteInput['document']

const itemSchema = z.object({
  id: z.uuidv7(),
  title: z.string(),
  revision: z.int().positive(),
  updatedAt: z.iso.datetime(),
})
export const noteSchema = itemSchema.extend({
  document: documentSchema,
  createdAt: z.iso.datetime(),
})
const pageSchema = z.object({ items: z.array(itemSchema), next: z.string().nullable() })
export type FreeNoteItem = z.infer<typeof itemSchema>
export type FreeNote = z.infer<typeof noteSchema>

type Options = Pick<RequestOptions, 'signal' | 'sessionIsCurrent'>

function path(space: Space, id?: string) {
  const collection = `/api/spaces/${space}/free-notes`
  return id ? `${collection}/${encodeURIComponent(id)}` : collection
}

export function fetchFreeNotes(space: Space, cursor: string | null, options: Options) {
  return http.request(
    path(space) + (cursor ? '?' + new URLSearchParams({ cursor }) : ''),
    pageSchema,
    options,
  )
}

export function fetchFreeNote(space: Space, id: string, options: Options) {
  return http.request(path(space, id), noteSchema, options)
}

export function createFreeNote(
  space: Space,
  payload: FreeNoteInput,
  attemptId: string,
  options: Options,
) {
  return http.request(path(space), noteSchema, {
    ...options,
    method: 'POST',
    body: { ...payload, attemptId },
  })
}

export function updateFreeNote(
  space: Space,
  id: string,
  payload: FreeNoteInput,
  expectedRevision: number,
  options: Options,
) {
  return http.request(path(space, id), noteSchema, {
    ...options,
    method: 'PUT',
    body: { ...payload, expectedRevision },
  })
}

export function deleteFreeNote(
  space: Space,
  { id, revision }: Pick<FreeNoteItem, 'id' | 'revision'>,
  options: Options,
) {
  return http.requestVoid(`${path(space, id)}?expectedRevision=${revision}`, {
    ...options,
    method: 'DELETE',
  })
}
