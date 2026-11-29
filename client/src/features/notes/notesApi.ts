import { z } from 'zod'
import { http, type RequestOptions } from '../../services/http'
import type { Space } from '../spaces/space'
import { freeNoteInput, noteSchema } from '../free-notes/api'
import type { useFreeNotesScope } from '../free-notes/useFreeNotesScope'

export * from '../free-notes/api'

type VersionOptions = Pick<RequestOptions, 'signal' | 'sessionIsCurrent'>

const savedVersion = z.object({ savedAt: z.iso.datetime(), created: z.boolean() })
const versionItem = z.object({
  id: z.uuidv7(),
  noteId: z.uuidv7(),
  noteTitle: z.string(),
  savedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
  latest: z.boolean(),
  preview: z.string(),
})
const versionPage = z.object({ items: z.array(versionItem), nextCursor: z.string().nullable() })
const versionDetail = versionItem.extend({
  sourceRevision: z.int().positive(),
  document: freeNoteInput.shape.document,
})
export type NoteVersionItem = z.infer<typeof versionItem>
export type NoteVersion = z.infer<typeof versionDetail>

const versionsPath = (space: Space) => `/api/spaces/${space}/note-versions`

export function fetchNoteVersions(
  space: Space,
  noteId: string | null,
  cursor: string | null,
  options: VersionOptions,
) {
  const params = new URLSearchParams()
  if (noteId) params.set('noteId', noteId)
  if (cursor) params.set('cursor', cursor)
  return http.request(
    `${versionsPath(space)}${params.size ? '?' + params : ''}`,
    versionPage,
    options,
  )
}

export function fetchNoteVersion(space: Space, id: string, options: VersionOptions) {
  return http.request(`${versionsPath(space)}/${encodeURIComponent(id)}`, versionDetail, options)
}

export function versionQuery(scope: ReturnType<typeof useFreeNotesScope>, id: string) {
  return {
    queryKey: [...scope.key, 'note-versions', 'detail', id],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchNoteVersion(scope.space, id, { signal, sessionIsCurrent: scope.isCurrent }),
  }
}

export function restoreNoteVersion(
  space: Space,
  id: string,
  expectedRevision: number,
  options: VersionOptions,
) {
  return http.request(`${versionsPath(space)}/${encodeURIComponent(id)}/restore`, noteSchema, {
    ...options,
    method: 'POST',
    body: { expectedRevision },
  })
}

export function saveNoteVersion(
  space: Space,
  id: string,
  expectedRevision: number,
  options: Pick<RequestOptions, 'signal' | 'sessionIsCurrent'>,
) {
  return http.request(
    `/api/spaces/${space}/free-notes/${encodeURIComponent(id)}/versions`,
    savedVersion,
    { ...options, method: 'POST', body: { expectedRevision } },
  )
}

export async function fetchLatestNoteVersion(
  space: Space,
  id: string,
  options: Pick<RequestOptions, 'signal' | 'sessionIsCurrent'>,
) {
  const params = new URLSearchParams({ noteId: id, limit: '1' })
  const page = await http.request(
    `/api/spaces/${space}/note-versions?${params}`,
    z.object({ items: z.array(z.object({ savedAt: z.iso.datetime() })) }),
    options,
  )
  return page.items[0] ?? null
}
