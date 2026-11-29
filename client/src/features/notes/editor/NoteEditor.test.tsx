import { fireEvent, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { AuthSessionProvider } from '../../auth/AuthSessionProvider'
import { buildAuthUser } from '../../../test/factories'
import { installAuthBackend } from '../../../test/msw/authBackend'
import { server } from '../../../test/msw/server'
import { renderWithProviders } from '../../../test/render'
import { NoteEditor } from './NoteEditor'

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

function renderEditor(props?: React.ComponentProps<typeof NoteEditor>) {
  installAuthBackend({ user: buildAuthUser() })
  return renderWithProviders(
    <AuthSessionProvider>
      <NoteEditor {...props} />
    </AuthSessionProvider>,
  )
}

it('expone el formato activo y permite cambiar un bloque con el teclado', async () => {
  const { user } = renderEditor()
  const editor = await screen.findByRole('textbox', { name: 'Contenido' })
  const toolbar = within(screen.getByRole('toolbar', { name: 'Herramientas del editor' }))
  await user.click(editor)
  for (const level of [1, 2, 3]) {
    fireEvent.keyDown(editor, { key: String(level), ctrlKey: true, altKey: true })
    expect(toolbar.getByRole('button', { name: 'Título ' + level })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(editor.querySelector('h' + level)).toBeInTheDocument()
  }

  fireEvent.keyDown(editor, { key: '0', ctrlKey: true, altKey: true })
  expect(toolbar.getByRole('button', { name: 'Párrafo' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(toolbar.getByRole('button', { name: 'Separador' }))
  expect(editor.querySelector('hr[data-width="100"]')).toBeInTheDocument()
  await user.click(toolbar.getByRole('button', { name: 'Bloque de código' }))
  expect(
    within(editor).getByRole('combobox', { name: 'Lenguaje del bloque de código' }),
  ).toBeVisible()
})

it('normaliza un enlace e inserta una referencia desde la barra', async () => {
  const text = 'Guía'
  const reference = {
    id: '01900000-0000-7000-8000-000000000001',
    title: 'Referencia ficticia',
    description: '',
    createdAt: '2026-11-28T00:00:00Z',
    updatedAt: '2026-11-28T00:00:00Z',
  }
  server.use(
    http.get('/api/v1/reference-items', () =>
      HttpResponse.json({
        content: [reference],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      }),
    ),
    http.get('/api/v1/reference-items/:id', () => HttpResponse.json(reference)),
  )
  const onChange = vi.fn()
  const { user } = renderEditor({
    onChange,
    initialContent: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    },
  })
  const editor = await screen.findByRole('textbox', { name: 'Contenido' })
  const toolbar = within(screen.getByRole('toolbar', { name: 'Herramientas del editor' }))
  editor.focus()
  fireEvent.keyDown(editor, { key: 'a', ctrlKey: true })
  fireEvent.keyDown(editor, { key: 'b', ctrlKey: true })
  expect(toolbar.getByRole('button', { name: 'Negrita' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.keyDown(editor, { key: 'k', ctrlKey: true })
  const dialog = within(await screen.findByRole('dialog', { name: /Agregar enlace/ }))
  await user.type(dialog.getByRole('textbox', { name: 'URL' }), 'ejemplo.test/guia')
  await user.click(dialog.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByRole('link', { name: text })).toHaveAttribute(
    'href',
    'https://ejemplo.test/guia',
  )

  await user.click(toolbar.getByRole('button', { name: 'Insertar referencia' }))
  const picker = within(await screen.findByRole('dialog', { name: 'Insertar referencia' }))
  await user.type(picker.getByRole('textbox', { name: 'Buscar referencia' }), 'ficticia')
  await user.click(await picker.findByText(reference.title))
  expect(onChange).toHaveBeenLastCalledWith({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'reference', attrs: { id: reference.id } }] }],
  })
})
