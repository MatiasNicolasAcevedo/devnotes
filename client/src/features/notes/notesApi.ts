import { z } from 'zod'
import { http, type RequestOptions } from '../../services/http'
import type { Space } from '../spaces/space'

export * from '../free-notes/api'

const savedVersion = z.object({ savedAt: z.iso.datetime(), created: z.boolean() })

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
