import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http as mock, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { AppRoutes } from '../../app/AppRoutes'
import { buildAuthUser, hostingBlockResponse, problemResponse } from '../../test/factories'
import { installAuthBackend } from '../../test/msw/authBackend'
import { server } from '../../test/msw/server'
import { renderWithProviders } from '../../test/render'
import { NARROW_VIEWPORT, setViewportWidth } from '../../test/viewport'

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
  const auth = installAuthBackend({ user: buildAuthUser() })
  const rows = new Map([[first, note(first, 'Principal')]])
  const versions = new Set<string>()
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
      const id = String(params.id)
      const body = (await request.json()) as Pick<ReturnType<typeof note>, 'title' | 'document'> & {
        expectedRevision: number
      }
      const row = rows.get(id)!
      calls.push({ action: 'put', revision: body.expectedRevision })
      if (saveError) return problemResponse(saveError)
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
      const id = String(params.id)
      const revision = Number(new URL(request.url).searchParams.get('expectedRevision'))
      calls.push({ action: 'delete', revision })
      if (revision !== rows.get(id)?.revision) return problemResponse(409)
      rows.delete(id)
      versions.delete(id)
      return new HttpResponse(null, { status: 204 })
    }),
    mock.get('/api/spaces/work/note-versions', () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
    mock.post(`${collection}/:id/versions`, async ({ request, params }) => {
      const { expectedRevision } = (await request.json()) as { expectedRevision: number }
      calls.push({ action: 'version', revision: expectedRevision })
      expect(expectedRevision).toBe(rows.get(String(params.id))?.revision)
      versions.add(String(params.id))
      return HttpResponse.json({ savedAt: timestamp, created: true }, { status: 201 })
    }),
  )
  return {
    auth,
    rows,
    calls,
    versions,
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
  it('conserva la nota y sus versiones si otra sesión la edita después de abrir la confirmación', async () => {
    const { rows, calls, versions } = installNotes()
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const toolbar = await screen.findByLabelText('Herramientas del editor', {
      selector: '[role="toolbar"]',
    })
    await user.click(within(toolbar).getByRole('button', { name: 'Guardar versión' }))
    expect(await screen.findByText(/Versión guardada/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: /Todas las notas/ }))
    await user.click(screen.getByRole('button', { name: 'Eliminar Principal' }))
    const confirm = await screen.findByRole('alertdialog', { name: '¿Eliminar «Principal»?' })

    rows.set(first, { ...note(first, 'Editada en otra sesión', 'Texto remoto'), revision: 2 })
    await user.click(within(confirm).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(calls.at(-1)).toEqual({ action: 'delete', revision: 1 }))
    expect(rows.get(first)?.revision).toBe(2)
    expect(versions.has(first)).toBe(true)

    await user.click(await within(confirm).findByRole('button', { name: 'Ver nota actualizada' }))
    expect(await screen.findByRole('textbox', { name: 'Contenido' })).toHaveTextContent(
      'Texto remoto',
    )
    expect(await screen.findByRole('tab', { name: 'Editada en otra sesión' })).toBeVisible()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(calls.filter((call) => call.action === 'delete')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: /Todas las notas/ }))
    await user.click(await screen.findByRole('button', { name: 'Eliminar Editada en otra sesión' }))
    const renewed = await screen.findByRole('alertdialog', {
      name: '¿Eliminar «Editada en otra sesión»?',
    })
    await user.click(within(renewed).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(rows.has(first)).toBe(false))
    expect(calls.at(-1)).toEqual({ action: 'delete', revision: 2 })
    expect(versions.has(first)).toBe(false)
  })

  it('elimina con el ACK del autosave propio que termina después de abrir la confirmación', async () => {
    const { rows, calls, hold } = installNotes()
    let release = () => {}
    hold(
      new Promise<void>((resolve) => {
        release = resolve
      }),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const body = await screen.findByRole('textbox', { name: 'Contenido' })
    try {
      fireEvent.paste(body, { clipboardData: { getData: () => 'Guardado propio' } })
      await user.click(screen.getByRole('button', { name: /Todas las notas/ }))
      await user.click(screen.getByRole('button', { name: 'Eliminar Principal' }))
      const confirm = await screen.findByRole('alertdialog', { name: '¿Eliminar «Principal»?' })
      expect(rows.get(first)?.revision).toBe(1)
      await user.click(within(confirm).getByRole('button', { name: 'Eliminar' }))
    } finally {
      release()
    }
    await waitFor(() => expect(rows.has(first)).toBe(false))
    expect(calls).toEqual([
      { action: 'put', revision: 1 },
      { action: 'delete', revision: 2 },
    ])
  })

  it('reintenta el logout solo después de resolver el borrador que dio 409', async () => {
    const { auth, calls, fail } = installNotes()
    let failedLogouts = 0
    server.use(
      mock.post(
        '/logout',
        () => {
          failedLogouts += 1
          return problemResponse(500)
        },
        { once: true },
      ),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const body = await screen.findByRole('textbox', { name: 'Contenido' })
    await user.click(screen.getByRole('button', { name: /^Cuenta de/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No se pudo confirmar el cierre de sesión')
    expect(failedLogouts).toBe(1)

    fail(409)
    fireEvent.paste(body, { clipboardData: { getData: () => 'Borrador después del error' } })
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }))
    const guard = await screen.findByRole('alertdialog', { name: 'Hay cambios sin guardar' })
    expect(body).toBeVisible()
    expect(body).toHaveTextContent('Borrador después del error')
    expect(calls).toContainEqual({ action: 'put', revision: 1 })
    expect(auth.state.user).not.toBeNull()
    expect(auth.calls.logout).toBe(0)

    await user.click(within(guard).getByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(auth.calls.logout).toBe(1))
    expect(auth.state.user).toBeNull()
  })

  it('explica el bloqueo del hosting, conserva el texto y guarda al quitar el fragmento', async () => {
    const { auth, rows } = installNotes()
    const code = "$edge = Join-Path ${env:ProgramFiles(x86)} 'Edge'"
    const bodies: string[] = []
    server.use(
      mock.put(`${collection}/:id`, async ({ request }) => {
        const body = await request.clone().text()
        bodies.push(body)
        return body.includes('${env:') ? hostingBlockResponse() : undefined
      }),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const editor = await screen.findByRole('textbox', { name: 'Contenido' })
    const csrf = auth.calls.csrf
    fireEvent.paste(editor, { clipboardData: { getData: () => code } })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No se pudo guardar la nota')
    expect(alert).toHaveTextContent('El firewall del hosting bloqueó la solicitud')
    expect(alert).toHaveTextContent('${env:…}')
    expect(editor).toHaveTextContent(code)
    expect(bodies).toHaveLength(1)
    expect(auth.calls.csrf).toBe(csrf)

    act(() => editor.focus())
    await user.keyboard('{Control>}a{/Control}')
    fireEvent.paste(editor, { clipboardData: { getData: () => 'Sin el fragmento' } })
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(JSON.stringify(rows.get(first))).toContain('Sin el fragmento'))
    expect(screen.queryByText(/firewall del hosting/)).not.toBeInTheDocument()
  })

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

describe('Notas en el teléfono', () => {
  it('mantiene la barra sobre el teclado y recupera la navegación al ocultarlo', async () => {
    setViewportWidth(NARROW_VIEWPORT)
    installNotes()
    const originalViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport')
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight,
      offsetTop: 0,
      scale: 1,
    })
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })
    try {
      const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
      const editor = await screen.findByRole('textbox', { name: 'Contenido' })
      act(() => editor.focus())
      act(() => {
        viewport.height = window.innerHeight - 280
        viewport.offsetTop = 24
        viewport.dispatchEvent(new Event('resize'))
      })
      expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).toBeNull()
      expect(screen.getByText('Principal · 1 de 1')).toBeVisible()
      const hide = screen.getByRole('button', { name: 'Ocultar teclado' })
      expect(hide.parentElement).toHaveStyle({ bottom: '256px' })
      await user.click(hide)
      expect(editor).not.toHaveFocus()
      act(() => {
        viewport.height = window.innerHeight
        viewport.offsetTop = 0
        viewport.dispatchEvent(new Event('resize'))
      })
      expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible()
    } finally {
      if (originalViewport) Object.defineProperty(window, 'visualViewport', originalViewport)
      else Reflect.deleteProperty(window, 'visualViewport')
    }
  })

  it('cierra el panel inferior con Escape y permite llegar a la confirmación desde el menú', async () => {
    setViewportWidth(NARROW_VIEWPORT)
    installNotes()
    const { user } = renderWithProviders(<AppRoutes />, { route: `/notes/${first}?space=work` })
    const trigger = await screen.findByRole('button', { name: /Todas las notas/ })
    await user.click(trigger)
    const panel = screen.getByRole('dialog', { name: 'Todas las notas' })
    expect(within(panel).getByRole('button', { name: 'Cerrar' })).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(panel).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Acciones de Principal' }))
    await user.click(screen.getByRole('menuitem', { name: 'Eliminar definitivamente' }))
    expect(screen.getByRole('alertdialog', { name: '¿Eliminar «Principal»?' })).toBeVisible()
  })
})
