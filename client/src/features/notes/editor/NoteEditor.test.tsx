import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { Editor, JSONContent } from '@tiptap/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { AiContext, type AiContextValue } from '../../ai/aiContext'
import type { AiProviderOption } from '../../ai/api'
import type { SavedExcerptSource } from '../../ai/ConsultAiButton'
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

it.each([
  ['línea\r\n🔧a\u0000fin', 'U+0000', 'línea 2, columna 3'],
  ['texto\r\ud800', 'U+D800', 'línea 2, columna 1'],
  ['\n\udc00', 'U+DC00', 'línea 2, columna 1'],
  ['a'.repeat(100_000), '100.000', 'caracteres'],
  ['\n'.repeat(2000), '2.000', 'bloques'],
])('explica el rechazo de pegado %# y permite reintentar', async (value, cause, detail) => {
  const onChange = vi.fn()
  renderEditor({ onChange })
  const textbox = await screen.findByRole('textbox', { name: 'Contenido' })
  function paste(text: string) {
    fireEvent.paste(textbox, { clipboardData: { getData: () => text } })
  }
  paste('previo')
  onChange.mockClear()
  paste(value)
  expect(onChange).not.toHaveBeenCalled()
  expect(textbox.textContent).toBe('previo')
  const alert = screen.getByRole('alert')
  expect(alert).toHaveTextContent(cause)
  expect(alert).toHaveTextContent(detail)
  expect(alert).not.toHaveTextContent('previo')
  paste('🔧')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(textbox.textContent).toBe('previo🔧')
})

it('pega en el cursor visible aunque el editor todavía conserve la posición anterior', async () => {
  const onEditorReady = vi.fn<(editor: Editor | null) => void>()
  renderEditor({
    onEditorReady,
    initialContent: {
      type: 'doc',
      content: ['A', 'C'].map((text) => ({
        type: 'paragraph',
        content: [{ type: 'text', text }],
      })),
    },
  })
  const textbox = await screen.findByRole('textbox', { name: 'Contenido' })
  const editor = await waitFor(() => {
    const instance = onEditorReady.mock.lastCall?.[0]
    if (!instance) throw new Error('Editor no disponible')
    return instance
  })
  const firstText = within(textbox).getByText('A').firstChild
  act(() => {
    textbox.focus()
    editor.commands.setTextSelection(editor.state.doc.child(0).nodeSize + 1)
  })

  // Move the browser caret before ProseMirror receives selectionchange.
  document.getSelection()?.collapse(firstText, 0)
  expect(document.getSelection()?.anchorNode).toBe(firstText)
  expect(document.getSelection()?.anchorOffset).toBe(0)
  expect(editor.state.selection.$from.parent.textContent).toBe('C')
  fireEvent.paste(textbox, { clipboardData: { getData: () => 'B\n' } })

  expect([...textbox.querySelectorAll(':scope > p')].map((row) => row.textContent)).toEqual([
    'B',
    'A',
    'C',
  ])
})

async function readyEditor(
  content: JSONContent[],
  props?: React.ComponentProps<typeof NoteEditor>,
) {
  const onEditorReady = vi.fn<(editor: Editor | null) => void>()
  const view = renderEditor({
    ...props,
    onEditorReady,
    initialContent: { type: 'doc', content },
  })
  const textbox = await screen.findByRole('textbox', { name: 'Contenido' })
  const editor = await waitFor(() => {
    const instance = onEditorReady.mock.lastCall?.[0]
    if (!instance) throw new Error('Editor no disponible')
    return instance
  })
  return { ...view, textbox, editor }
}

const text = (value: string) => [{ type: 'text', text: value }]
// fireEvent devuelve false cuando el editor retiene la tecla.
const tab = (textbox: HTMLElement, init = {}) => fireEvent.keyDown(textbox, { key: 'Tab', ...init })

it.each([
  { place: 'un párrafo', content: [{ type: 'paragraph', content: text('ab') }], caret: 2 },
  {
    place: 'una lista',
    content: [
      {
        type: 'bulletList',
        content: [{ type: 'listItem', content: [{ type: 'paragraph', content: text('ab') }] }],
      },
    ],
    caret: 4,
  },
  {
    place: 'un bloque de código',
    content: [{ type: 'codeBlock', attrs: { language: 'text' }, content: text('ab') }],
    caret: 2,
  },
])('agrega dos espacios por cada Tab en $place', async ({ content, caret }) => {
  const { textbox, editor } = await readyEditor(content)
  act(() => {
    textbox.focus()
    editor.commands.setTextSelection(caret)
  })
  expect(tab(textbox)).toBe(false)
  expect(tab(textbox)).toBe(false)
  expect(editor.state.doc.textContent).toBe('a    b')
  expect(editor.state.selection.from).toBe(caret + 4)
})

it('permite Enter y Tab, y conserva los espacios en el documento', async () => {
  const { textbox, editor } = await readyEditor([{ type: 'paragraph', content: text('ab') }])
  act(() => {
    textbox.focus()
    editor.commands.setTextSelection(3)
  })
  fireEvent.keyDown(textbox, { key: 'Enter' })
  tab(textbox)
  expect(editor.getJSON().content).toEqual([
    { type: 'paragraph', content: text('ab') },
    { type: 'paragraph', content: text('  ') },
  ])
})

it('deja salir del editor con Mayús+Tab o con Escape y Tab, una sola vez', async () => {
  const { textbox, editor } = await readyEditor([{ type: 'paragraph', content: text('ab') }])
  textbox.focus()
  expect(tab(textbox, { shiftKey: true })).toBe(true)
  expect(tab(textbox, { ctrlKey: true })).toBe(true)
  fireEvent.keyDown(textbox, { key: 'Escape' })
  expect(tab(textbox)).toBe(true)
  expect(editor.state.doc.textContent).toBe('ab')
  expect(tab(textbox)).toBe(false)
  fireEvent.keyDown(textbox, { key: 'Escape' })
  act(() => {
    textbox.blur()
    textbox.focus()
  })
  expect(tab(textbox)).toBe(false)
  expect(editor.state.doc.textContent).toBe('    ab')
})

it('no retiene Tab en una nota de solo lectura', async () => {
  const { textbox, editor } = await readyEditor([{ type: 'paragraph', content: text('ab') }], {
    readOnly: true,
  })
  expect(tab(textbox)).toBe(true)
  expect(editor.state.doc.textContent).toBe('ab')
})

it('lleva a las referencias sugeridas con Tab y agrega espacios si no hay ninguna', async () => {
  let found = true
  server.use(
    http.get('/api/v1/reference-items', () =>
      HttpResponse.json({
        content: found ? [reference] : [],
        page: 0,
        size: 20,
        totalElements: found ? 1 : 0,
        totalPages: found ? 1 : 0,
      }),
    ),
  )
  const { textbox, editor } = await readyEditor([{ type: 'paragraph' }])
  act(() => {
    editor.chain().setTextSelection(1).insertContent('@fic').run()
  })
  await screen.findByText(reference.title)
  expect(tab(textbox)).toBe(true)
  expect(editor.state.doc.textContent).toBe('@fic')
  found = false
  act(() => {
    editor.commands.insertContent('x')
  })
  await screen.findByText('Sin resultados')
  expect(tab(textbox)).toBe(false)
  expect(editor.state.doc.textContent).toBe('@ficx  ')
})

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

const aiText = 'Texto ficticio'
const aiSource: SavedExcerptSource = {
  source: 'note',
  id: '01900000-0000-7000-8000-000000000002',
  revision: 1,
}
const aiOptions: AiProviderOption[] = [
  {
    id: 'proveedor-ficticio',
    label: 'Proveedor ficticio',
    available: true,
    models: [
      { id: 'modelo-ficticio', label: 'Modelo ficticio', category: 'light', available: true },
    ],
  },
]

function aiValue(options: AiProviderOption[] | undefined): AiContextValue {
  return {
    options,
    failed: false,
    refreshing: false,
    refresh: () => Promise.resolve(),
    destination: null,
    apply: vi.fn(),
    issues: {},
    setIssue: vi.fn(),
    anchor: null,
    open: vi.fn(),
    close: vi.fn(),
    pending: null,
    stageExcerpt: vi.fn(() => 'clave-ficticia'),
    clearExcerpt: vi.fn(),
  }
}

async function renderAiEditor(
  props: React.ComponentProps<typeof NoteEditor>,
  ai: AiContextValue = aiValue(aiOptions),
) {
  const onEditorReady = vi.fn<(editor: Editor | null) => void>()
  installAuthBackend({ user: buildAuthUser() })
  const view = renderWithProviders(
    <AuthSessionProvider>
      <AiContext.Provider value={ai}>
        <NoteEditor
          initialContent={{
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: aiText }] }],
          }}
          onEditorReady={onEditorReady}
          {...props}
        />
      </AiContext.Provider>
    </AuthSessionProvider>,
  )
  await screen.findByRole('textbox', { name: 'Contenido' })
  const editor = await waitFor(() => {
    const instance = onEditorReady.mock.lastCall?.[0]
    if (!instance) throw new Error('Editor no disponible')
    return instance
  })
  return { ...view, editor, ai }
}

function selectAiText(editor: Editor) {
  act(() => {
    editor.commands.setTextSelection({ from: 1, to: 1 + aiText.length })
  })
}

function writingAreaPrevious() {
  const viewport = document.querySelector('.daily-editor-viewport')
  if (!viewport) throw new Error('Área de escritura no disponible')
  return viewport.previousElementSibling
}

it('mantiene la herramienta de IA en la barra, con y sin selección', async () => {
  const { editor } = await renderAiEditor({ saveAiSource: vi.fn(() => Promise.resolve(aiSource)) })
  const bar = screen.getByRole('toolbar', { name: 'Herramientas del editor' })
  const toolbar = within(bar)
  const tool = toolbar.getByRole('button', { name: 'Consultar con IA' })
  expect(tool).toBeDisabled()
  expect(
    toolbar.getByRole('button', { name: 'Insertar referencia' }).closest('.note-tool')
      ?.nextElementSibling,
  ).toBe(tool.closest('.note-tool'))
  expect(tool.closest('.note-tool')?.nextElementSibling).toBe(
    toolbar.getByRole('button', { name: 'Más herramientas' }),
  )
  expect(writingAreaPrevious()).toBe(bar)

  selectAiText(editor)
  expect(toolbar.getByRole('button', { name: 'Consultar con IA' })).toBe(tool)
  expect(tool).toBeEnabled()
  expect(writingAreaPrevious()).toBe(bar)

  act(() => {
    editor.commands.setTextSelection(1)
  })
  expect(tool).toBeDisabled()
  expect(writingAreaPrevious()).toBe(bar)
})

it('fija la herramienta de IA al extremo de la barra acoplada y avisa por encima de ella', async () => {
  const notice = 'Guardá la nota y volvé a seleccionar el fragmento.'
  const { editor, user } = await renderAiEditor({
    phoneToolbar: true,
    saveAiSource: vi.fn(() => Promise.resolve(null)),
  })
  const tool = screen.getByRole('button', { name: 'Consultar con IA' })
  const dock = document.querySelector('.note-toolbar-dock')
  if (!dock) throw new Error('Barra acoplada no disponible')
  expect(tool.closest('.note-tool')?.parentElement).toBe(dock)
  expect(screen.getByRole('toolbar', { name: 'Herramientas del editor' })).not.toContainElement(
    tool,
  )
  expect(tool).toBeDisabled()
  expect(writingAreaPrevious()).toBeNull()

  selectAiText(editor)
  expect(tool).toBeEnabled()
  expect(writingAreaPrevious()).toBeNull()

  vi.spyOn(dock, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, window.innerHeight - 49, 375, 49),
  )
  await user.click(tool)
  const message = await screen.findByText(notice)
  expect(message.closest('.MuiSnackbar-root')).toHaveStyle({ bottom: '57px' })
  expect(writingAreaPrevious()).toBeNull()
})

it.each([
  { name: 'sin opciones de IA', readOnly: false, save: true, options: undefined },
  { name: 'en solo lectura', readOnly: true, save: true, options: aiOptions },
  { name: 'sin saveAiSource', readOnly: false, save: false, options: aiOptions },
])('no muestra la herramienta de IA $name', async ({ readOnly, save, options }) => {
  const { editor } = await renderAiEditor(
    { readOnly, saveAiSource: save ? vi.fn(() => Promise.resolve(aiSource)) : undefined },
    aiValue(options),
  )
  expect(screen.queryByRole('button', { name: 'Consultar con IA' })).not.toBeInTheDocument()
  selectAiText(editor)
  expect(screen.queryByRole('button', { name: 'Consultar con IA' })).not.toBeInTheDocument()
})

it.each([
  {
    name: 'falla el guardado',
    outcome: () => Promise.reject(new Error('Fallo ficticio')),
    notice: 'No se pudo guardar la nota. El fragmento sigue en el editor.',
  },
  {
    name: 'el guardado no devuelve la nota',
    outcome: () => Promise.resolve(null),
    notice: 'Guardá la nota y volvé a seleccionar el fragmento.',
  },
  {
    name: 'la nota cambió durante el guardado',
    outcome: (editor: Editor) => {
      editor.commands.insertContentAt(1, 'Cambio ', { updateSelection: false })
      return Promise.resolve(aiSource)
    },
    notice: 'Guardá la nota y volvé a seleccionar el fragmento.',
  },
])('avisa en un Snackbar cuando $name, sin insertar filas', async ({ outcome, notice }) => {
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const holder: { editor?: Editor } = {}
  const saveAiSource = vi.fn(async () => {
    await gate
    if (!holder.editor) throw new Error('Editor no disponible')
    return outcome(holder.editor)
  })
  const { editor, user, ai } = await renderAiEditor({ saveAiSource })
  holder.editor = editor
  const bar = screen.getByRole('toolbar', { name: 'Herramientas del editor' })
  selectAiText(editor)
  const tool = within(bar).getByRole('button', { name: 'Consultar con IA' })
  await user.click(tool)
  expect(saveAiSource).toHaveBeenCalledOnce()
  expect(tool).toBeDisabled()
  expect(writingAreaPrevious()).toBe(bar)

  await act(async () => {
    release()
    await gate
  })
  const message = await screen.findByText(notice)
  const status = message.closest('[role="status"]')
  expect(status).not.toBeNull()
  expect(document.querySelector('.daily-editor-wrapper')).not.toContainElement(
    status instanceof HTMLElement ? status : null,
  )
  expect(writingAreaPrevious()).toBe(bar)
  expect(ai.stageExcerpt).not.toHaveBeenCalled()
  await waitFor(() => expect(tool).not.toBeDisabled())

  await user.click(screen.getByRole('button', { name: 'Cerrar' }))
  await waitFor(() => expect(screen.queryByText(notice)).not.toBeInTheDocument())
  expect(writingAreaPrevious()).toBe(bar)
})
