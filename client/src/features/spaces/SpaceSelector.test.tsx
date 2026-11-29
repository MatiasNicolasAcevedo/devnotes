import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { HttpResponse, http as mock } from 'msw'
import { Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { AppShell } from '../../app/AppShell'
import { buildAuthUser, problemResponse } from '../../test/factories'
import { installAuthBackend } from '../../test/msw/authBackend'
import { server } from '../../test/msw/server'
import { renderWithProviders } from '../../test/render'
import { AuthSessionProvider } from '../auth/AuthSessionProvider'
import { NotesWorkspace } from '../notes/NotesWorkspace'
import { useActiveSpace } from './spaceContext'

const DATE = '2026-11-13'

const NOTE = '01900000-0000-7000-8000-000000000001'

function RouteProbe() {
  const { pathname, search, hash } = useLocation()
  const space = useActiveSpace()
  return (
    <output aria-label="Destino">
      {space} {pathname}
      {search}
      {hash}
    </output>
  )
}

function LocationProbe() {
  const { pathname, search } = useLocation()
  return <output aria-label="URL">{pathname + search}</output>
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function renderShell(route: string) {
  installAuthBackend({ user: buildAuthUser() })
  server.use(
    mock.get('/api/v1/voice/capabilities', () =>
      HttpResponse.json({
        recordingEnabled: false,
        reason: 'Grabación deshabilitada',
        maxDurationSeconds: 600,
        maxAudioBytes: 20_971_520,
        maxTextLength: 50_000,
        mimeTypes: ['audio/webm'],
        language: 'es',
      }),
    ),
  )
  return renderWithProviders(
    <AuthSessionProvider>
      <LocationProbe />
      <Routes>
        <Route element={<AppShell />}>
          <Route path="notes/:id?" element={<NotesWorkspace />} />
          <Route path="history/:date" element={<RouteProbe />} />
          <Route path="reference" element={<RouteProbe />} />
          <Route path="voice" element={<RouteProbe />} />
        </Route>
      </Routes>
    </AuthSessionProvider>,
    { route },
  )
}

afterEach(() => {
  localStorage.clear()
  Reflect.deleteProperty(Range.prototype, 'getClientRects')
  Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect')
})

describe('selector de espacio', () => {
  it('permite abrir, elegir y cerrar el menú con teclado y devuelve el foco', async () => {
    const { user } = renderShell(`/history/${DATE}?space=work`)
    const trigger = await screen.findByRole('button', { name: 'Espacio: Trabajo' })
    expect(trigger).toHaveTextContent('Trabajo')
    expect(trigger.querySelector('svg')).not.toBeNull()
    trigger.focus()
    await user.keyboard('{Enter}')
    const menu = await screen.findByRole('menu', { name: 'Cambiar de espacio' })
    expect(within(menu).getByRole('menuitemradio', { name: 'Trabajo' })).toBeChecked()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    await user.keyboard(' {ArrowDown}{Enter}')
    const changed = await screen.findByRole('button', { name: 'Espacio: Personal' })
    await waitFor(() => expect(changed).toHaveFocus())
    expect(screen.getByLabelText('Destino')).toHaveTextContent(
      `personal /history/${DATE}?space=personal`,
    )
  })

  it.each(['/reference', '/voice'])(
    'limpia la selección y los filtros de origen en %s',
    async (path) => {
      const { user } = renderShell(`${path}?space=work&q=origen&id=123&page=2#seleccion`)
      await user.click(await screen.findByRole('button', { name: 'Espacio: Trabajo' }))
      await user.click(screen.getByRole('menuitemradio', { name: 'Personal' }))
      expect(screen.getByLabelText('Destino').textContent).toBe(`personal ${path}?space=personal`)
    },
  )

  it('retiene URL, selector y editor hasta el ACK del guardado reintentado', async () => {
    Object.defineProperties(Range.prototype, {
      getClientRects: { configurable: true, value: () => [] },
      getBoundingClientRect: { configurable: true, value: () => new DOMRect() },
    })
    const events: string[] = []
    const first = deferred()
    const retry = deferred()
    const note = {
      id: NOTE,
      title: 'Nota de prueba',
      createdAt: '2026-11-13T12:00:00Z',
      revision: 1,
      updatedAt: '2026-11-13T12:00:00Z',
    }
    const content = (text: string) => ({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    })
    server.use(
      mock.get('/api/spaces/:space/free-notes', () =>
        HttpResponse.json({ items: [note], next: null }),
      ),
      mock.get('/api/spaces/:space/note-versions', () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
      mock.get('/api/spaces/:space/free-notes/:id', ({ params }) => {
        const space = params.space
        events.push(`GET ${space}`)
        return HttpResponse.json({
          ...note,
          document: content(space === 'work' ? 'Origen' : 'Destino personal'),
        })
      }),
      mock.put('/api/spaces/:space/free-notes/:id', async ({ params }) => {
        events.push(`PUT ${String(params.space)}`)
        if (events.filter((event) => event.startsWith('PUT')).length === 1) {
          await first.promise
          return problemResponse(503)
        }
        await retry.promise
        events.push('ACK work')
        return HttpResponse.json({ ...note, revision: 2, document: content('Editado: Origen') })
      }),
    )
    const { user } = renderShell(`/notes/${NOTE}?space=work`)
    const editor = await screen.findByRole('textbox', { name: 'Contenido' })
    expect(editor).toHaveTextContent('Origen')
    const selector = screen.getByRole('button', { name: 'Espacio: Trabajo' })
    const expectOrigin = () => {
      expect(screen.getByLabelText('URL')).toHaveTextContent(`/notes/${NOTE}?space=work`)
      expect(selector).toHaveAccessibleName('Espacio: Trabajo')
      expect(screen.getByRole('textbox', { name: 'Contenido', hidden: true })).toBe(editor)
      expect(editor).toHaveTextContent('Editado: Origen')
    }
    try {
      fireEvent.paste(editor, { clipboardData: { getData: () => 'Editado: ' } })
      await user.click(selector)
      await user.click(screen.getByRole('menuitemradio', { name: 'Personal' }))
      expect(await screen.findByText('Guardando la nota antes de continuar…')).toBeVisible()
      await waitFor(() => expect(events).toEqual(['GET work', 'PUT work']))
      expectOrigin()

      first.resolve()
      const warning = await screen.findByRole('alertdialog', { name: 'Hay cambios sin guardar' })
      expect(warning).toBeVisible()
      expect(editor).toHaveTextContent('Editado: Origen')
      expect(events).toEqual(['GET work', 'PUT work'])
      await user.click(within(warning).getByRole('button', { name: 'Reintentar' }))
      await waitFor(() => expect(events).toEqual(['GET work', 'PUT work', 'PUT work']))
      expectOrigin()

      retry.resolve()
      await waitFor(() =>
        expect(screen.getByRole('textbox', { name: 'Contenido' })).toHaveTextContent(
          'Destino personal',
        ),
      )
      expect(screen.getByRole('button', { name: 'Espacio: Personal' })).toBeVisible()
      expect(screen.getByLabelText('URL')).toHaveTextContent(`/notes?space=personal`)
      // El ACK también puede invalidar la consulta de Trabajo antes de desmontarla.
      expect(events.slice(0, 4)).toEqual(['GET work', 'PUT work', 'PUT work', 'ACK work'])
      expect(events.slice(4).filter((event) => event !== 'GET work')).toEqual(['GET personal'])
    } finally {
      first.resolve()
      retry.resolve()
    }
  })
})
