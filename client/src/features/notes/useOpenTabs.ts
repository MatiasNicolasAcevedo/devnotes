import { createContext, useContext, useEffect, useState } from 'react'
import { z } from 'zod'
import type { Space } from '../spaces/space'

const prefix = 'devnotes.notes.tabs.v1.'
const schema = z.object({
  owner: z.string(),
  ids: z.array(z.uuidv7()).max(20),
  active: z.uuidv7().nullable(),
  recent: z.array(z.uuidv7()).max(20),
})
type Tabs = Omit<z.infer<typeof schema>, 'owner'>
const empty: Tabs = { ids: [], active: null, recent: [] }

export const versionTabId = (id: string) => 'version-' + id
export const versionIdFromTab = (id: string) =>
  id.startsWith('version-') ? id.slice('version-'.length) : null
export const evictedTabNotice = 'Se cerró la pestaña menos usada'

export function clearOpenTabs() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix)) localStorage.removeItem(key)
    }
  } catch {
    // La sesión también funciona con almacenamiento bloqueado.
  }
}

function readTabs(key: string, owner: string): Tabs {
  try {
    const result = schema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    if (result.success && result.data.owner === owner) {
      const ids = [...new Set(result.data.ids)]
      const active = result.data.active
      return {
        ids,
        active: active && ids.includes(active) ? active : null,
        recent: [...new Set([...result.data.recent, ...ids])].filter((id) => ids.includes(id)),
      }
    }
  } catch {
    // Una preferencia inválida se recupera con la lista del servidor.
  }
  return empty
}

export function useOpenTabs(space: Space, owner: string) {
  const key = prefix + space
  const [tabs, setTabs] = useState(() => readTabs(key, owner))
  useEffect(() => {
    try {
      const ids = tabs.ids.filter((id) => !versionIdFromTab(id))
      const recent = tabs.recent.filter((id) => ids.includes(id))
      const active = tabs.active && ids.includes(tabs.active) ? tabs.active : (recent[0] ?? null)
      localStorage.setItem(key, JSON.stringify({ ids, active, recent, owner }))
    } catch {
      // Mantener las pestañas en memoria.
    }
  }, [key, owner, tabs])

  function evictionFor(id: string) {
    return tabs.ids.length === 20 && !tabs.ids.includes(id)
      ? tabs.recent.findLast((candidate) => candidate !== tabs.active)
      : undefined
  }

  function open(id: string) {
    if (tabs.active === id) return
    const evicted = evictionFor(id)
    setTabs({
      ids: tabs.ids.includes(id) ? tabs.ids : [...tabs.ids.filter((tab) => tab !== evicted), id],
      active: id,
      recent: [id, ...tabs.recent.filter((tab) => tab !== id && tab !== evicted)],
    })
    return evicted
  }

  function close(id: string) {
    if (!tabs.ids.includes(id)) return tabs.active
    const ids = tabs.ids.filter((tab) => tab !== id)
    const recent = tabs.recent.filter((tab) => tab !== id)
    const active = tabs.active === id ? (recent[0] ?? null) : tabs.active
    setTabs({ ids, recent, active })
    return active
  }

  function move(id: string, to: number) {
    setTabs((current) => {
      if (to < 0 || to >= current.ids.length) return current
      const ids = current.ids.filter((tab) => tab !== id)
      ids.splice(to, 0, id)
      return { ...current, ids }
    })
  }

  return { ...tabs, open, close, move, evictionFor }
}

export const OpenTabsContext = createContext<ReturnType<typeof useOpenTabs> | null>(null)

export function useNoteTabs() {
  const tabs = useContext(OpenTabsContext)
  if (!tabs) throw new Error('useNoteTabs requiere un espacio confirmado')
  return tabs
}
