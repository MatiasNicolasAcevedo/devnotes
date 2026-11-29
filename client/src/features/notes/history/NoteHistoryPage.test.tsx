import { screen, waitFor, within } from '@testing-library/react'
import { http as mock, HttpResponse } from 'msw'
import { afterEach, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../../app/AppRoutes'
import { buildAuthUser, problemResponse } from '../../../test/factories'
import { installAuthBackend } from '../../../test/msw/authBackend'
import { server } from '../../../test/msw/server'
import { renderWithProviders } from '../../../test/render'
import { setViewportWidth } from '../../../test/viewport'

const versionsPath = '/api/spaces/work/note-versions'
const notesPath = '/api/spaces/work/free-notes'
const firstId = '01900000-0000-7000-8000-000000000001'
const secondId = '01900000-0000-7000-8000-000000000002'
const oldId = '01900000-0000-7000-8000-000000000010'
const today = new Date(2026, 10, 29, 13)
const stamp = (month: number, day: number) => new Date(2026, month, day, 18, 5).toISOString()
const document = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})
const old = {
  id: oldId,
  noteId: firstId,
  noteTitle: 'Comandos',
  preview: 'Texto anterior',
  savedAt: stamp(10, 15),
  expiresAt: stamp(10, 30),
  latest: false,
}
const items = [
  {
    ...old,
    id: oldId.slice(0, -1) + '1',
    savedAt: today.toISOString(),
    latest: true,
    expiresAt: null,
  },
  {
    ...old,
    id: oldId.slice(0, -1) + '2',
    noteId: secondId,
    noteTitle: 'Plan',
    preview: 'Otro texto',
    savedAt: stamp(10, 28),
    latest: true,
    expiresAt: null,
  },
  { ...old, id: oldId.slice(0, -1) + '3', savedAt: stamp(10, 27), expiresAt: stamp(11, 12) },
  old,
]

function setup(path = '/history?space=work') {
  vi.setSystemTime(today)
  installAuthBackend({ user: buildAuthUser() })
  let conflict = false
  let note = {
    id: firstId,
    title: 'Comandos',
    revision: 8,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
    document: document('Contenido de trabajo'),
  }
  const requests: string[] = []
  const restores: unknown[] = []
  server.use(
    mock.get(notesPath, () =>
      HttpResponse.json({
        items: [note, { ...note, id: secondId, title: 'Plan' }],
        next: null,
      }),
    ),
    mock.get(notesPath + '/:id', () => HttpResponse.json(note)),
    mock.get(versionsPath, ({ request }) => {
      const params = new URL(request.url).searchParams
      const filter = params.get('noteId')
      const cursor = params.get('cursor')
      requests.push(filter ?? cursor ?? 'general')
      const page = filter ? items.filter(({ noteId }) => noteId === filter) : items
      return HttpResponse.json({
        items: filter ? page : cursor ? page.slice(3) : page.slice(0, 3),
        nextCursor: filter || cursor ? null : 'next-page',
      })
    }),
    mock.get(versionsPath + '/:id', ({ params }) => {
      const version = items.find(({ id }) => id === params.id)
      return version
        ? HttpResponse.json({ ...version, sourceRevision: 4, document: document(version.preview) })
        : problemResponse(404)
    }),
    mock.post(versionsPath + '/:id/restore', async ({ request }) => {
      restores.push(await request.json())
      if (conflict) return problemResponse(409)
      note = { ...note, revision: 9, document: document('Texto anterior') }
      return HttpResponse.json(note)
    }),
  )
  return {
    ...renderWithProviders(<AppRoutes />, { route: path }),
    requests,
    restores,
    conflict: () => {
      conflict = true
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

it('redirige la fecha legada y agrupa, pagina, busca y filtra versiones por nota', async () => {
  const { user, router, requests } = setup('/history/2026-01-01?space=work')
  expect(await screen.findByRole('heading', { name: 'Hoy' })).toBeVisible()
  expect(router.state.location.pathname).toBe('/history')
  expect(screen.getByRole('heading', { name: 'Ayer' })).toBeVisible()
  expect(screen.getAllByText('Actual')).toHaveLength(2)
  expect(screen.getByText('Se borra el 12 dic')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Cargar más' }))
  expect(await screen.findByText('Se borra mañana')).toBeVisible()
  expect(requests).toContain('next-page')
  await user.type(screen.getByRole('searchbox', { name: 'Buscar versiones' }), 'otro texto')
  expect(screen.getByRole('button', { name: /Plan.*Otro texto/ })).toBeVisible()
  expect(screen.queryByRole('button', { name: /Comandos.*Texto anterior/ })).toBeNull()
  await user.clear(screen.getByRole('searchbox', { name: 'Buscar versiones' }))
  await user.click(screen.getByRole('combobox', { name: 'Filtrar por nota' }))
  await user.click(await screen.findByRole('option', { name: 'Comandos' }))
  await waitFor(() => expect(requests).toContain(firstId))
  expect(screen.queryByRole('button', { name: /Plan.*Otro texto/ })).toBeNull()
})

it('compara contra el trabajo, copia y abre una pestaña de solo lectura efímera', async () => {
  const { user, router } = setup('/history?space=work&noteId=' + firstId)
  await user.click(await screen.findByRole('button', { name: /Comandos.*Texto anterior.*mañana/ }))
  const detail = screen.getByRole('region', { name: 'Detalle de versión' })
  expect(await within(detail).findByText('Contenido de trabajo')).toBeVisible()
  await user.click(within(detail).getByRole('button', { name: 'Solo esta versión' }))
  const version = await within(detail).findByRole('textbox', { name: 'Versión de solo lectura' })
  expect(version).toHaveAttribute('aria-readonly', 'true')
  await user.click(within(detail).getByRole('button', { name: 'Copiar texto' }))
  expect(await navigator.clipboard.readText()).toBe('Texto anterior')
  await user.click(within(detail).getByRole('button', { name: 'Abrir en pestaña' }))
  expect(
    await screen.findByRole('tab', { name: 'Comandos · versión del 15 nov 18:05' }),
  ).toHaveAttribute('aria-selected', 'true')
  expect(await screen.findByRole('textbox', { name: 'Versión de solo lectura' })).toHaveAttribute(
    'aria-readonly',
    'true',
  )
  expect(localStorage.getItem('devnotes.notes.tabs.v1.work')).not.toContain(oldId)
  expect(router.state.location.pathname).toMatch(/^\/notes\//)
  expect(screen.queryByRole('button', { name: 'Guardar versión' })).toBeNull()
})

it('confirma la restauración y exige recargar y volver a confirmar tras un 409', async () => {
  const { user, restores, conflict } = setup('/history?space=work&noteId=' + firstId)
  await user.click(await screen.findByRole('button', { name: /Comandos.*Texto anterior.*mañana/ }))
  const restore = await screen.findByRole('button', { name: 'Restaurar como actual' })
  await user.click(restore)
  let dialog = screen.getByRole('alertdialog', { name: '¿Restaurar esta versión?' })
  expect(
    within(dialog).getByText('El contenido actual se guarda antes como versión.'),
  ).toBeVisible()
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  expect(restores).toHaveLength(0)
  conflict()
  await user.click(restore)
  dialog = screen.getByRole('alertdialog', { name: '¿Restaurar esta versión?' })
  await user.click(within(dialog).getByRole('button', { name: /^Restaurar$/ }))
  expect(await screen.findByText('La nota cambió en otro dispositivo')).toBeVisible()
  expect(restores).toEqual([{ expectedRevision: 8 }])
  expect(restore).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Recargar' }))
  await waitFor(() => expect(restore).toBeEnabled())
  expect(restores).toHaveLength(1)
})

it('abre solo el detalle en una pantalla angosta y vuelve a la fila enfocada', async () => {
  setViewportWidth(375)
  const { user } = setup()
  const row = await screen.findByRole('button', { name: /Plan.*Otro texto/ })
  expect(screen.queryByRole('region', { name: 'Detalle de versión' })).toBeNull()
  await user.click(row)
  expect(screen.queryByRole('region', { name: 'Versiones guardadas' })).toBeNull()
  const back = screen.getByRole('button', { name: 'Volver' })
  expect(back).toHaveFocus()
  await user.click(back)
  expect(screen.getByRole('button', { name: /Plan.*Otro texto/ })).toHaveFocus()
})
