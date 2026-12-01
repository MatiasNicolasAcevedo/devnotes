import { act, screen, waitFor, within } from '@testing-library/react'
import { http as mock, HttpResponse } from 'msw'
import { useLayoutEffect } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../../app/AppRoutes'
import { ApiError } from '../../../services/http'
import { buildAuthUser, problemResponse } from '../../../test/factories'
import { installAuthBackend } from '../../../test/msw/authBackend'
import { server } from '../../../test/msw/server'
import { renderWithProviders } from '../../../test/render'
import { FixedSpace } from '../../../test/space'
import { setViewportWidth } from '../../../test/viewport'
import { AuthSessionProvider } from '../../auth/AuthSessionProvider'
import { useFreeNotesScope } from '../useFreeNotesScope'
import { NotesProvider } from '../NotesProvider'
import { freeNoteInput, type FreeNote, type FreeNoteDocument } from '../notesApi'
import { useNotesContext } from '../notesContext'
import { lineDiff } from './lineDiff'
import { noteDocumentLines } from './noteDocumentText'
import { VersionDetail } from './VersionDetail'

const versionsPath = '/api/spaces/work/note-versions'
const notesPath = '/api/spaces/work/free-notes'
const firstId = '01900000-0000-7000-8000-000000000001'
const secondId = '01900000-0000-7000-8000-000000000002'
const oldId = '01900000-0000-7000-8000-000000000010'
const today = new Date(2026, 10, 29, 13)
const stamp = (month: number, day: number) => new Date(2026, month, day, 18, 5).toISOString()
const document = (text: string): FreeNoteDocument => ({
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

class DiffWorker {
  onmessage?: (event: { data: ReturnType<typeof lineDiff> }) => void
  private terminated = false

  postMessage([before, after]: [FreeNoteDocument, FreeNoteDocument]) {
    const compare = () => {
      if (!this.terminated) {
        this.onmessage?.({ data: lineDiff(noteDocumentLines(before), noteDocumentLines(after)) })
      }
    }
    if (pendingComparisons) pendingComparisons.push(compare)
    else setTimeout(compare, 0)
  }

  terminate() {
    this.terminated = true
  }
}

let pendingComparisons: Array<() => void> | undefined

function DetailWithPendingSave({ flush }: { flush: () => Promise<FreeNote> }) {
  const scope = useFreeNotesScope()
  const notes = useNotesContext()
  useLayoutEffect(
    () =>
      notes?.attach({
        id: firstId,
        pending: () => true,
        draftDocument: () => document('Borrador local'),
        flush,
        discard: () => {},
      }),
    [notes, flush],
  )
  return <VersionDetail id={oldId} scope={scope} />
}

function setup(
  path = '/history?space=work',
  {
    work = document('Contenido de trabajo'),
    historical,
    withPendingSave = false,
  }: { work?: FreeNoteDocument; historical?: FreeNoteDocument; withPendingSave?: boolean } = {},
) {
  vi.setSystemTime(today)
  const account = buildAuthUser()
  installAuthBackend({ user: account })
  let conflict = false
  let note = {
    id: firstId,
    title: 'Comandos',
    revision: 8,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
    document: work,
  }
  const flush = vi.fn(async () => {
    note = { ...note, revision: 9, document: document('Borrador reconocido por autosave') }
    return note
  })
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
        ? HttpResponse.json({
            ...version,
            sourceRevision: 4,
            document: historical ?? document(version.preview),
          })
        : problemResponse(404)
    }),
    mock.post(versionsPath + '/:id/restore', async ({ request }) => {
      restores.push(await request.json())
      if (conflict) {
        note = { ...note, revision: 12, document: document('Edición remota') }
        return problemResponse(409)
      }
      note = { ...note, revision: note.revision + 1, document: document('Texto anterior') }
      return HttpResponse.json(note)
    }),
  )
  return {
    ...renderWithProviders(
      withPendingSave ? (
        <AuthSessionProvider>
          <FixedSpace space="work" owner={account.id}>
            <NotesProvider>
              <DetailWithPendingSave flush={flush} />
            </NotesProvider>
          </FixedSpace>
        </AuthSessionProvider>
      ) : (
        <AppRoutes />
      ),
      { route: path },
    ),
    requests,
    restores,
    flush,
    conflict: () => {
      conflict = true
    },
  }
}

beforeEach(() => {
  vi.stubGlobal('Worker', DiffWorker)
})

afterEach(() => {
  pendingComparisons = undefined
  vi.unstubAllGlobals()
  vi.useRealTimers()
  localStorage.clear()
})

it('redirige la fecha legada y agrupa, pagina, busca y filtra versiones por nota', async () => {
  const { user, router, requests } = setup('/history/2026-01-01?space=work')
  const list = within(await screen.findByRole('region', { name: 'Versiones guardadas' }))
  expect(await list.findByRole('heading', { name: 'Hoy', level: 2 })).toBeVisible()
  expect(router.state.location.pathname).toBe('/history')
  expect(list.getByRole('heading', { name: 'Ayer', level: 2 })).toBeVisible()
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
  await user.click(screen.getByRole('button', { name: 'Copiar mi texto' }))
  expect(await navigator.clipboard.readText()).toBe('Contenido de trabajo')
  await user.click(screen.getByRole('button', { name: 'Copiar texto' }))
  expect(await navigator.clipboard.readText()).toBe('Texto anterior')
  await user.click(screen.getByRole('button', { name: 'Recargar' }))
  await waitFor(() => expect(restore).toBeEnabled())
  expect(restores).toHaveLength(1)
  await user.click(restore)
  dialog = screen.getByRole('alertdialog', { name: '¿Restaurar esta versión?' })
  await user.click(within(dialog).getByRole('button', { name: /^Restaurar$/ }))
  await waitFor(() => expect(restores).toEqual([{ expectedRevision: 8 }, { expectedRevision: 12 }]))
})

it.each([
  {
    saved: true,
    text: 'Borrador reconocido por autosave',
    expectedRequests: [{ expectedRevision: 9 }],
  },
  { saved: false, text: 'Borrador local', expectedRequests: [] },
])(
  'preserva «$text» ante un 409 con autosave pendiente',
  async ({ saved, text, expectedRequests }) => {
    const { user, restores, conflict, flush } = setup('/history?space=work', {
      withPendingSave: true,
    })
    conflict()
    if (!saved) flush.mockRejectedValueOnce(new ApiError(409, null))
    const restore = await screen.findByRole('button', { name: 'Restaurar como actual' })
    await waitFor(() => expect(restore).toBeEnabled())
    await user.click(restore)
    const dialog = screen.getByRole('alertdialog', { name: '¿Restaurar esta versión?' })
    await user.click(within(dialog).getByRole('button', { name: /^Restaurar$/ }))
    expect(await screen.findByText('La nota cambió en otro dispositivo')).toBeVisible()
    expect(flush).toHaveBeenCalledOnce()
    expect(restores).toEqual(expectedRequests)
    await user.click(screen.getByRole('button', { name: 'Copiar mi texto' }))
    expect(await navigator.clipboard.readText()).toBe(text)
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }))
    expect(await navigator.clipboard.readText()).toBe('Texto anterior')
  },
)

it('permite cambiar de vista mientras compara listas largas y navegar hasta la última fila', async () => {
  const lines = (prefix: string) =>
    Array.from({ length: 10_000 }, (_, index) => prefix + String(index).padStart(5, '0'))
  const before = lines('Ant ')
  const after = lines('Act ')
  before[5_000] = after[5_000] = 'Coincidencia exacta'
  const list = (texts: string[]) => {
    const value = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: texts.map((text) => ({ type: 'listItem', content: document(text).content })),
        },
      ],
    }
    const bytes = new TextEncoder().encode(JSON.stringify(value)).length
    expect(bytes).toBeGreaterThan(900_000)
    expect(bytes).toBeLessThan(1_048_576)
    return freeNoteInput.shape.document.parse(value)
  }
  pendingComparisons = []
  const { user } = setup('/history?space=work&noteId=' + firstId, {
    work: list(after),
    historical: list(before),
  })
  const detail = within(await screen.findByRole('region', { name: 'Detalle de versión' }))
  expect(await detail.findByText('Calculando cambios…')).toBeVisible()
  await user.click(detail.getByRole('button', { name: 'Solo esta versión' }))
  expect(detail.getByRole('button', { name: 'Solo esta versión' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(detail.queryByText('Calculando cambios…')).toBeNull()
  await user.click(detail.getByRole('button', { name: 'Cambios' }))
  const expected = lineDiff(before, after)
  expect(expected).toHaveLength(19_999)
  expect(expected.filter(({ kind }) => kind === 'equal')).toEqual([
    { kind: 'equal', text: 'Coincidencia exacta' },
  ])
  act(() => pendingComparisons?.splice(0).forEach((complete) => complete()))
  expect(await detail.findByText('Líneas 1–100 de 19999')).toBeVisible()
  expect(detail.getAllByLabelText('Quitada')).toHaveLength(100)
  expect(detail.getByText('Ant 00000')).toBeVisible()
  expect(detail.queryByText('Act 09999')).toBeNull()
  await user.click(detail.getByRole('button', { name: 'Última página' }))
  expect(detail.getByText('Líneas 19901–19999 de 19999')).toBeVisible()
  expect(detail.getAllByLabelText('Agregada')).toHaveLength(99)
  expect(detail.getByText('Act 09999')).toBeVisible()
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
