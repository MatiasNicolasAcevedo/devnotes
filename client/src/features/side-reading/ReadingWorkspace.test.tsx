import { act, fireEvent, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../app/AppRoutes'
import { buildAuthUser, problemResponse } from '../../test/factories'
import { installAuthBackend } from '../../test/msw/authBackend'
import { server } from '../../test/msw/server'
import { renderWithProviders } from '../../test/render'

const id = '01900000-0000-7000-8000-000000000011'
const writingId = '01900000-0000-7000-8000-000000000012'
const stamp = '2026-11-20T12:00:00Z'
const versionId = '01900000-0000-7000-8000-000000000013'
const freePath = '/api/spaces/work/free-notes'
const note = { id, title: 'Consulta de Trabajo', revision: 1, createdAt: stamp, updatedAt: stamp }
const versionsPath = '/api/spaces/work/note-versions'
const version = {
  id: versionId,
  noteId: id,
  noteTitle: note.title,
  sourceRevision: 1,
  savedAt: stamp,
  expiresAt: null,
  latest: true,
  preview: '',
}
const content = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Versión ficticia' }] }],
}
const documentWithText = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})
let resize: (width: number) => void

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: (entries: { contentRect: { width: number } }[]) => void) {
        resize = (width) => act(() => callback([{ contentRect: { width } }]))
      }
      observe() {}
      disconnect() {}
    },
  )
  Object.defineProperties(Range.prototype, {
    getClientRects: { configurable: true, value: () => [] },
    getBoundingClientRect: { configurable: true, value: () => new DOMRect() },
  })
  installAuthBackend({ user: buildAuthUser() })
  server.use(
    http.get(freePath, () => HttpResponse.json({ items: [note], next: null })),
    http.get(`${freePath}/${writingId}`, () =>
      HttpResponse.json({ ...note, id: writingId, title: 'Borrador', document: content }),
    ),
    http.get(versionsPath, () => HttpResponse.json({ items: [version], nextCursor: null })),
    http.get(`${versionsPath}/${versionId}`, () =>
      HttpResponse.json({ ...version, document: content }),
    ),
    http.put(`${freePath}/${writingId}`, () => problemResponse(503)),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  Reflect.deleteProperty(Range.prototype, 'getClientRects')
  Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect')
})

async function openVersionConsultation() {
  const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${writingId}?space=work` })
  const toolbar = await screen.findByLabelText('Herramientas del editor', {
    selector: '[role="toolbar"]',
  })
  const tools = within(toolbar).getByRole('button', { name: 'Más herramientas' })
  const body = screen.getByRole('textbox', { name: 'Contenido' })
  fireEvent.paste(body, { clipboardData: { getData: () => 'Borrador sin guardar ' } })
  resize(1100)
  await user.click(tools)
  await user.click(screen.getByRole('menuitem', { name: 'Abrir al lado' }))
  const selector = within(screen.getByRole('dialog', { name: 'Elegir una consulta' }))
  expect(selector.getByRole('region', { name: 'Notas' })).toBeVisible()
  const versionTitle = /^Consulta de Trabajo · 20\/11\/2026/
  await user.click(await selector.findByRole('button', { name: versionTitle }))
  return { user, body, tools, versionTitle }
}

describe('Consulta al lado', () => {
  it('mide el ancho interno y devuelve el foco al cerrar el selector', async () => {
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${writingId}?space=work` })
    const toolbar = await screen.findByLabelText('Herramientas del editor', {
      selector: '[role="toolbar"]',
    })
    const tools = within(toolbar).getByRole('button', { name: 'Más herramientas' })
    resize(1099)
    await user.click(tools)
    expect(screen.queryByRole('menuitem', { name: 'Abrir al lado' })).toBeNull()
    await user.keyboard('{Escape}')
    resize(1100)
    await user.click(tools)
    await user.click(screen.getByRole('menuitem', { name: 'Abrir al lado' }))
    const selector = within(screen.getByRole('dialog', { name: 'Elegir una consulta' }))
    expect(selector.getByRole('region', { name: 'Notas' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(tools).toHaveFocus()
  })

  it('conserva el editor y el foco al ocultar y recuperar la consulta', async () => {
    const { user, body, tools, versionTitle } = await openVersionConsultation()
    const heading = screen.getByRole('heading', { name: versionTitle })
    expect(heading).toHaveFocus()
    const panel = within(screen.getByRole('complementary', { name: versionTitle }))
    expect(await panel.findByRole('textbox', { name: 'Versión en consulta' })).toHaveAttribute(
      'contenteditable',
      'false',
    )
    await user.keyboard('{Tab}{Enter}')
    expect(body).toHaveFocus()
    resize(1099)
    expect(screen.queryByRole('complementary', { name: versionTitle })).toBeNull()
    expect(body).toHaveFocus()
    resize(1100)
    const restored = within(screen.getByRole('complementary', { name: versionTitle }))
    expect(await restored.findByRole('textbox', { name: 'Versión en consulta' })).toBeVisible()
    await user.click(restored.getByRole('button', { name: 'Cerrar consulta' }))
    expect(tools).toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'Contenido' })).toBe(body)
    expect(body).toHaveTextContent('Borrador sin guardar')
  })

  it('conserva la consulta y el borrador al cancelar la navegación', async () => {
    const { user, body, tools, versionTitle } = await openVersionConsultation()
    resize(1099)
    await user.click(tools)
    expect(screen.getByRole('menuitem', { name: 'Ver consulta' })).toHaveAttribute(
      'href',
      `/history?versionId=${versionId}&space=work`,
    )
    await user.click(screen.getByRole('menuitem', { name: 'Ver consulta' }))
    const guard = within(
      await screen.findByRole('alertdialog', { name: 'Hay cambios sin guardar' }),
    )
    await user.click(guard.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('textbox', { name: 'Contenido' })).toBe(body)
    expect(body).toHaveTextContent('Borrador sin guardar')
    resize(1100)
    const restored = within(screen.getByRole('complementary', { name: versionTitle }))
    expect(await restored.findByRole('textbox', { name: 'Versión en consulta' })).toBeVisible()
  })

  it('actualiza título, texto y copia al refrescar una nota en consulta y conserva el borrador', async () => {
    let revision = 1
    server.use(
      http.get(`${freePath}/${id}`, () =>
        HttpResponse.json({
          ...note,
          revision,
          title: `Consulta revisión ${revision}`,
          document: documentWithText(`Texto de revisión ${revision}`),
        }),
      ),
    )
    const { user, queryClient } = renderWithProviders(<AppRoutes />, {
      route: `/notes/${writingId}?space=work`,
    })
    const tools = await screen.findByRole('button', { name: 'Más herramientas' })
    const body = await screen.findByRole('textbox', { name: 'Contenido' })
    fireEvent.paste(body, { clipboardData: { getData: () => 'Borrador sin guardar ' } })
    resize(1200)
    await user.click(tools)
    await user.click(screen.getByRole('menuitem', { name: 'Abrir al lado' }))
    await user.click(await screen.findByRole('button', { name: note.title }))
    const initialPanel = within(
      await screen.findByRole('complementary', { name: 'Consulta revisión 1' }),
    )
    expect(
      await initialPanel.findByRole('textbox', { name: 'Nota en consulta' }),
    ).toHaveTextContent('Texto de revisión 1')

    revision = 2
    await act(async () => {
      await queryClient.refetchQueries({
        predicate: ({ queryKey }) => queryKey.at(-2) === 'detail' && queryKey.at(-1) === id,
      })
    })
    const panel = within(await screen.findByRole('complementary', { name: 'Consulta revisión 2' }))
    const reader = panel.getByRole('textbox', { name: 'Nota en consulta' })
    expect(reader).toHaveAttribute('contenteditable', 'false')
    expect(reader).toHaveTextContent('Texto de revisión 2')
    expect(reader).not.toHaveTextContent('Texto de revisión 1')
    await user.click(panel.getByRole('button', { name: 'Copiar texto' }))
    expect(await navigator.clipboard.readText()).toBe('Texto de revisión 2')
    expect(screen.getByRole('textbox', { name: 'Contenido' })).toBe(body)
    expect(body).toHaveTextContent('Borrador sin guardar')
  })

  it.each([1, 2])('abre la versión %i entre dos guardadas en el mismo minuto', async (choice) => {
    const saved = [
      version,
      {
        ...version,
        id: '01900000-0000-7000-8000-000000000014',
        savedAt: '2026-11-20T12:00:00.000001Z',
        sourceRevision: 2,
      },
    ]
    const selected = saved[choice - 1]
    server.use(
      http.get(versionsPath, () => HttpResponse.json({ items: saved, nextCursor: null })),
      http.get(`${freePath}/${id}`, () => HttpResponse.json({ ...note, document: content })),
      ...saved.map((item) =>
        http.get(`${versionsPath}/${item.id}`, () =>
          HttpResponse.json({
            ...item,
            document: documentWithText(`Texto guardado ${item.sourceRevision}`),
          }),
        ),
      ),
    )
    const { user, router } = renderWithProviders(<AppRoutes />, {
      route: `/notes/${writingId}?space=work`,
    })
    const tools = await screen.findByRole('button', { name: 'Más herramientas' })
    resize(1200)
    await user.click(tools)
    await user.click(screen.getByRole('menuitem', { name: 'Abrir al lado' }))
    const group = within(screen.getByRole('region', { name: 'Versiones guardadas' }))
    const options = await group.findAllByRole('button')
    expect(options).toHaveLength(2)
    expect(options[0].textContent).not.toBe(options[1].textContent)
    const timestamp = choice === 1 ? /:00\s+GMT/ : /:00,000001\s+GMT/
    await user.click(group.getByRole('button', { name: timestamp }))
    expect(await screen.findByRole('textbox', { name: 'Versión en consulta' })).toHaveTextContent(
      `Texto guardado ${choice}`,
    )

    resize(1099)
    await user.click(tools)
    const link = screen.getByRole('menuitem', { name: 'Ver consulta' })
    const target = `/history?versionId=${selected.id}&space=work`
    expect(link).toHaveAttribute('href', target)
    await user.click(link)
    expect(
      await screen.findByRole('textbox', { name: 'Versión de solo lectura' }),
    ).toHaveTextContent(`Texto guardado ${choice}`)
    expect(router.state.location.pathname + router.state.location.search).toBe(target)
  })

  it('ofrece elegir otra fuente después de un 404 y pierde la consulta al cambiar de espacio', async () => {
    server.use(
      http.get(`${freePath}/${id}`, () => problemResponse(404)),
      http.get('/api/spaces/personal/free-notes', () =>
        HttpResponse.json({ items: [], next: null }),
      ),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${writingId}?space=work` })
    const tools = await screen.findByRole('button', { name: 'Más herramientas' })
    resize(1200)
    await user.click(tools)
    await user.click(screen.getByRole('menuitem', { name: 'Abrir al lado' }))
    await user.click(await screen.findByRole('button', { name: note.title }))
    await user.click(await screen.findByRole('button', { name: 'Elegir otra nota' }))
    expect(await screen.findByRole('dialog', { name: 'Elegir una consulta' })).toBeVisible()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Espacio: Trabajo' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Personal' }))
    expect(await screen.findByRole('button', { name: 'Espacio: Personal' })).toBeVisible()
    expect(screen.queryByRole('complementary', { name: note.title })).toBeNull()
  })
})
