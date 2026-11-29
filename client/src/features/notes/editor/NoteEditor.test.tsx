import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { Editor, JSONContent } from '@tiptap/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { AuthSessionProvider } from '../../auth/AuthSessionProvider'
import { buildAuthUser } from '../../../test/factories'
import { installAuthBackend } from '../../../test/msw/authBackend'
import { server } from '../../../test/msw/server'
import { renderWithProviders } from '../../../test/render'
import { NoteEditor } from './NoteEditor'

const reference = {
  id: '01900000-0000-7000-8000-000000000001',
  title: 'Referencia ficticia',
  description: '',
  createdAt: '2026-11-28T00:00:00Z',
  updatedAt: '2026-11-28T00:00:00Z',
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

function renderEditor(props?: React.ComponentProps<typeof NoteEditor>) {
  installAuthBackend({ user: buildAuthUser() })
  return renderWithProviders(
    <AuthSessionProvider>
      <NoteEditor {...props} />
    </AuthSessionProvider>,
  )
}

async function pressEnterAtParagraphEnd(content: JSONContent[]) {
  const onEditorReady = vi.fn<(editor: Editor | null) => void>()
  const paragraph = { type: 'paragraph', content }
  renderEditor({ onEditorReady, initialContent: { type: 'doc', content: [paragraph] } })
  const textbox = await screen.findByRole('textbox', { name: 'Contenido' })
  const editor = await waitFor(() => {
    const instance = onEditorReady.mock.lastCall?.[0]
    if (!instance) throw new Error('Editor no disponible')
    return instance
  })
  act(() => {
    textbox.focus()
    editor.commands.setTextSelection(editor.state.doc.child(0).content.size + 1)
  })
  fireEvent.keyDown(textbox, { key: 'Enter' })
  return editor.getJSON()
}

it.each([
  {
    name: 'una referencia seguida de tres guiones',
    content: [
      { type: 'reference', attrs: { id: reference.id } },
      { type: 'text', text: '---' },
    ],
  },
  { name: 'constructor', content: [{ type: 'text', text: 'constructor' }] },
  {
    name: 'un comando en negrita',
    content: [{ type: 'text', text: '---', marks: [{ type: 'bold' }] }],
  },
])('conserva $name al pulsar Enter al final del párrafo', async ({ content }) => {
  server.use(http.get('/api/v1/reference-items/:id', () => HttpResponse.json(reference)))
  expect(await pressEnterAtParagraphEnd(content)).toEqual({
    type: 'doc',
    content: [{ type: 'paragraph', content }, { type: 'paragraph' }],
  })
})

it.each([
  ['--25', 25],
  ['--50', 50],
  ['--75', 75],
  ['---', 100],
])('convierte %s en un separador de ancho %i al pulsar Enter', async (command, width) => {
  expect(await pressEnterAtParagraphEnd([{ type: 'text', text: command }])).toEqual({
    type: 'doc',
    content: [{ type: 'separator', attrs: { width } }, { type: 'paragraph' }],
  })
})

it('expone el formato activo y permite cambiar un bloque con el teclado', async () => {
  const { user } = renderEditor()
  const editor = await screen.findByRole('textbox', { name: 'Contenido' })
  const toolbar = within(screen.getByRole('toolbar', { name: 'Herramientas del editor' }))
  editor.focus()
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

it.each([
  {
    state: 'visible',
    response: () => HttpResponse.json(reference),
    visibleText: `@${reference.title}`,
    copiedText: `@${reference.title}`,
  },
  {
    state: 'no disponible',
    response: () => new HttpResponse(null, { status: 404 }),
    visibleText: 'Referencia no disponible',
    copiedText: '[Referencia no disponible]',
  },
])(
  'copia una nota que solo contiene una referencia $state',
  async ({ response, visibleText, copiedText }) => {
    server.use(http.get('/api/v1/reference-items/:id', response))
    const { user } = renderEditor({
      initialContent: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'reference', attrs: { id: reference.id } }] },
        ],
      },
    })
    expect(await screen.findByText(visibleText)).toBeVisible()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    try {
      await user.click(screen.getByRole('button', { name: 'Copiar nota' }))
      expect(await screen.findByText('Copiado')).toBeVisible()
      expect(writeText).toHaveBeenCalledWith(copiedText)
    } finally {
      writeText.mockRestore()
    }
  },
)

it('normaliza un enlace e inserta una referencia desde la barra', async () => {
  const text = 'Guía'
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
