import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http as mock, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { AppRoutes } from '../../app/AppRoutes'
import { buildAuthUser, problemResponse } from '../../test/factories'
import { installAuthBackend } from '../../test/msw/authBackend'
import { server } from '../../test/msw/server'
import { renderWithProviders } from '../../test/render'

const first = '01900000-0000-7000-8000-000000000001'
const second = '01900000-0000-7000-8000-000000000002'
const timestamp = '2026-11-29T13:00:00Z'
const collection = '/api/spaces/work/free-notes'

function note(id: string, title: string, text = '') {
  return {
    id,
    title,
    revision: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    document: {
      type: 'doc',
      content: [{ type: 'paragraph', ...(text ? { content: [{ type: 'text', text }] } : {}) }],
    },
  }
}

function installNotes() {
  installAuthBackend({ user: buildAuthUser() })
  const rows = new Map([[first, note(first, 'Principal')]])
  const calls: { action: string; revision: number }[] = []
  let saveError: number | undefined
  let saveHold: Promise<void> | undefined
  server.use(
    mock.get(collection, () =>
      HttpResponse.json({ items: [...rows.values()].reverse(), next: null }),
    ),
    mock.get(`${collection}/:id`, ({ params }) => {
      const row = rows.get(String(params.id))
      return row ? HttpResponse.json(row) : problemResponse(404)
    }),
    mock.post(collection, async ({ request }) => {
      const body = (await request.json()) as { title: string; attemptId: string }
      expect(body.attemptId).toMatch(/^[0-9a-f-]{36}$/)
      const fresh = note(second, body.title)
      rows.set(second, fresh)
      return HttpResponse.json(fresh, { status: 201 })
    }),
    mock.put(`${collection}/:id`, async ({ params, request }) => {
      await saveHold
      if (saveError) return problemResponse(saveError)
      const id = String(params.id)
      const body = (await request.json()) as Pick<ReturnType<typeof note>, 'title' | 'document'> & {
        expectedRevision: number
      }
      const row = rows.get(id)!
      calls.push({ action: 'put', revision: body.expectedRevision })
      expect(body.expectedRevision).toBe(row.revision)
      const next = {
        ...row,
        title: body.title,
        document: body.document,
        revision: row.revision + 1,
      }
      rows.set(id, next)
      return HttpResponse.json(next)
    }),
    mock.delete(`${collection}/:id`, ({ params, request }) => {
      expect(new URL(request.url).searchParams.get('expectedRevision')).toBe(
        String(rows.get(String(params.id))?.revision),
      )
      rows.delete(String(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
    mock.get('/api/spaces/work/note-versions', () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
    mock.post(`${collection}/:id/versions`, async ({ request, params }) => {
      const { expectedRevision } = (await request.json()) as { expectedRevision: number }
      calls.push({ action: 'version', revision: expectedRevision })
      expect(expectedRevision).toBe(rows.get(String(params.id))?.revision)
      return HttpResponse.json({ savedAt: timestamp, created: true }, { status: 201 })
    }),
  )
  return {
    rows,
    calls,
    hold: (promise: Promise<void>) => {
      saveHold = promise
    },
    fail: (status: number) => {
      saveError = status
    },
  }
}

beforeAll(() => {
  Object.defineProperties(Range.prototype, {
    getClientRects: { configurable: true, value: () => [] },
    getBoundingClientRect: { configurable: true, value: () => new DOMRect() },
  })
})
afterAll(() => {
  Reflect.deleteProperty(Range.prototype, 'getClientRects')
  Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect')
})
afterEach(() => localStorage.clear())

describe('Espacio de pestañas', () => {
  it('crea, renombra, guarda antes de versionar, cierra, recupera tras recarga y elimina con confirmación', async () => {
    const { calls, rows } = installNotes()
    const app = renderWithProviders(<AppRoutes />, { route: '/notes?space=work' })
    const { user } = app
    expect(await screen.findByRole('tab', { name: 'Principal' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'Nueva nota' }))
    const title = await screen.findByRole('textbox', { name: 'Título' })
    await user.clear(title)
    await user.type(title, 'Incidente{Enter}')
    const body = await screen.findByRole('textbox', { name: 'Contenido' })
    fireEvent.paste(body, { clipboardData: { getData: () => 'Detalle ficticio' } })
    await user.click(screen.getByRole('button', { name: 'Guardar versión' }))
    expect(await screen.findByText(/Versión guardada/)).toBeVisible()
    expect(calls.at(-1)).toEqual({ action: 'version', revision: rows.get(second)?.revision })
    expect(calls.filter((call) => call.action === 'put').length).toBeGreaterThan(0)
    expect(rows.get(second)).toMatchObject({ title: 'Incidente' })
    expect(JSON.stringify(rows.get(second)?.document)).toContain('Detalle ficticio')

    await user.click(screen.getByRole('button', { name: 'Cerrar pestaña Incidente' }))
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: 'Incidente' })).not.toBeInTheDocument(),
    )
    await user.click(screen.getByRole('button', { name: /Todas las notas/ }))
    await user.click(await screen.findByRole('button', { name: /^Incidente/ }))
    expect(await screen.findByRole('tab', { name: 'Incidente' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    app.unmount()
    const fresh = renderWithProviders(<AppRoutes />, { route: '/notes?space=work' })
    expect(await screen.findByRole('tab', { name: 'Incidente' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(await screen.findByRole('textbox', { name: 'Contenido' })).toHaveTextContent(
      'Detalle ficticio',
    )
    await fresh.user.click(screen.getByRole('button', { name: /Todas las notas/ }))
    await fresh.user.click(screen.getByRole('button', { name: 'Eliminar Incidente' }))
    const confirm = await screen.findByRole('alertdialog', { name: '¿Eliminar «Incidente»?' })
    expect(within(confirm).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await fresh.user.click(within(confirm).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(rows.has(second)).toBe(false))
  }, 15_000)

  it('redirige un enlace libre al id de la nota dentro del espacio', async () => {
    installNotes()
    const { router } = renderWithProviders(<AppRoutes />, {
      route: `/free-notes/${first}?space=work`,
    })
    expect(await screen.findByRole('tab', { name: 'Principal' })).toBeVisible()
    expect(router.state.location).toMatchObject({
      pathname: `/notes/${first}`,
      search: '?space=work',
    })
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('un conflicto conserva el texto y cancelar el cierre conserva la pestaña', async () => {
    const backend = installNotes()
    backend.fail(409)
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const body = await screen.findByRole('textbox', { name: 'Contenido' })
    fireEvent.paste(body, { clipboardData: { getData: () => 'Cambios locales' } })
    await user.click(screen.getByRole('button', { name: 'Cerrar pestaña Principal' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hay cambios sin guardar' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByText('La nota cambió en otro dispositivo')).toBeVisible()
    expect(body).toHaveTextContent('Cambios locales')
    expect(await screen.findByRole('tab', { name: 'Principal' })).toBeVisible()
  })
  it('al abrir la pestaña 21 conserva la activa anterior y cierra la menos usada', async () => {
    const { rows } = installNotes()
    const ids = Array.from(
      { length: 21 },
      (_, index) => `01900000-0000-7000-8000-${(index + 1).toString().padStart(12, '0')}`,
    )
    for (const [index, id] of ids.entries()) rows.set(id, note(id, `Pestaña ${index + 1}`))
    localStorage.setItem(
      'devnotes.notes.tabs.v1.work',
      JSON.stringify({
        owner: buildAuthUser().id,
        ids: ids.slice(0, 20),
        active: ids[0],
        recent: ids.slice(0, 20),
      }),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${ids[20]}?space=work` })
    expect(await screen.findByRole('tab', { name: 'Pestaña 21' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(await screen.findByRole('tab', { name: 'Pestaña 1' })).toBeVisible()
    expect(screen.queryByRole('tab', { name: 'Pestaña 20' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('tab')).toHaveLength(20)
    expect(await screen.findByText(/Se cerró la pestaña/)).toBeVisible()
    const tabs = within(screen.getByRole('tablist', { name: 'Notas abiertas' }))
    tabs.getByRole('tab', { name: 'Pestaña 21' }).focus()
    await user.keyboard('{Home}')
    expect(tabs.getByRole('tab', { name: 'Pestaña 1' })).toHaveFocus()
    await user.keyboard('{Delete}')
    expect(tabs.queryByRole('tab', { name: 'Pestaña 1' })).not.toBeInTheDocument()
    expect(tabs.getByRole('tab', { name: 'Pestaña 21' })).toHaveAttribute('aria-selected', 'true')
    expect(rows.has(ids[0])).toBe(true)
  })
  it('una navegación nueva durante el mismo guardado abre el último destino', async () => {
    const { rows, calls, hold } = installNotes()
    const third = '01900000-0000-7000-8000-000000000003'
    rows.set(second, note(second, 'Segundo destino'))
    rows.set(third, note(third, 'Último destino'))
    let release = () => {}
    hold(
      new Promise<void>((resolve) => {
        release = resolve
      }),
    )
    const { router } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const body = await screen.findByRole('textbox', { name: 'Contenido' })
    fireEvent.paste(body, { clipboardData: { getData: () => 'Guardar antes de salir' } })
    try {
      await act(async () => {
        void router.navigate(`/notes/${second}?space=work`)
      })
      expect(await screen.findByText('Guardando la nota antes de continuar…')).toBeVisible()
      await act(async () => {
        void router.navigate(`/notes/${third}?space=work`)
      })
      expect(router.state.location.pathname).toBe(`/notes/${first}`)
    } finally {
      release()
    }
    expect(await screen.findByRole('tab', { name: 'Último destino' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(calls).toEqual([{ action: 'put', revision: 1 }])
    expect(router.state.location.pathname).toBe(`/notes/${third}`)
  })
})
