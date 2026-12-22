import '@fontsource/roboto-mono'
import './editorBase.css'
import './noteEditor.css'

import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import TextField from '@mui/material/TextField'
import { Fragment, Slice } from '@tiptap/pm/model'
import { NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { EditorContent, useEditor, type Editor, type JSONContent } from '@tiptap/react'
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ConsultAiButton, type SavedExcerptSource } from '../../ai/ConsultAiButton'
import { LinkDialog } from './LinkDialog'
import { ReferencePicker } from './ReferencePicker'
import { firstInvalidCharacter, freeNoteInput } from '../../free-notes/api'
import { freeNoteBlockStyles } from './freeNoteContent'
import { NoteToolbar } from './NoteToolbar'
import { noteExtensions } from './noteExtensions'
import { noteClipboardText } from './noteEditorText'

type SelectionRange = { from: number; to: number }
type ReferenceSearch = { range: SelectionRange; query: string; dialog: boolean }
type LinkEdit = { range: SelectionRange; text: string; href?: string }

const documentSchema = freeNoteInput.shape.document
const openLink = (href: string) => window.open(href, '_blank', 'noopener,noreferrer')

// Native navigation can move the caret before selectionchange updates ProseMirror.
function syncNativeCaret(view: EditorView, tr: Transaction) {
  const nativeSelection = view.dom.ownerDocument.getSelection()
  const anchor = nativeSelection?.anchorNode
  if (
    !(tr.selection instanceof TextSelection) ||
    !tr.selection.empty ||
    !nativeSelection?.isCollapsed ||
    !anchor ||
    !view.dom.contains(anchor) ||
    !view.hasFocus()
  )
    return
  const position = view.posAtDOM(anchor, nativeSelection.anchorOffset)
  if (position === tr.selection.from) return
  const $caret = tr.doc.resolve(position)
  if ($caret.parent.inlineContent) tr.setSelection(new TextSelection($caret))
}

interface NoteEditorProps extends Pick<
  ComponentProps<typeof NoteToolbar>,
  'extraTools' | 'toolsTriggerRef' | 'status' | 'versionTool'
> {
  initialContent?: JSONContent
  readOnly?: boolean
  onChange?: (document: JSONContent) => void
  onEditorReady?: (editor: Editor | null) => void
  'aria-label'?: string
  fillHeight?: boolean
  phoneToolbar?: boolean
  keyboardInset?: number | null
  saveAiSource?: () => Promise<SavedExcerptSource | null>
  saveVersion?: () => void
  children?: ReactNode
}

export function NoteEditor({
  initialContent,
  readOnly = false,
  onChange,
  onEditorReady,
  'aria-label': label = 'Contenido',
  fillHeight = false,
  phoneToolbar = false,
  keyboardInset = null,
  saveAiSource,
  saveVersion,
  children,
  ...toolbar
}: NoteEditorProps) {
  const [pasteError, setPasteError] = useState<string | null>(null)
  const [link, setLink] = useState<LinkEdit | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [reference, setReference] = useState<ReferenceSearch | null>(null)
  const referenceTitle = useId()
  const referenceResults = useRef<HTMLDivElement>(null)
  // Escape seguido de Tab sale del editor, para no atrapar el foco del teclado.
  const tabLeavesEditor = useRef(false)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)

  const editLink = (editor: Editor) => {
    if (!editor.isEditable) return
    const { $from, $to, empty } = editor.state.selection
    if ($from.parent.type.spec.code || !$from.sameParent($to)) return
    if (empty) {
      if (!editor.isActive('link')) return
      editor.commands.extendMarkRange('link')
    }
    const { from, to } = editor.state.selection
    const text = editor.state.doc.textBetween(from, to)
    if (!text) return
    const href: unknown = editor.getAttributes('link').href
    setLink({ range: { from, to }, text, href: typeof href === 'string' ? href : undefined })
    setLinkOpen(true)
  }

  const editor = useEditor({
    extensions: noteExtensions,
    content: initialContent,
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: 'daily-editor-content note-editor-content',
        spellcheck: 'false',
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        ...(!readOnly && {
          'aria-description': 'Tab agrega dos espacios. Para salir, presioná Escape y después Tab.',
        }),
      },
      handleDOMEvents: {
        focus: () => {
          tabLeavesEditor.current = false
        },
        mousedown: () => {
          tabLeavesEditor.current = false
        },
      },
      transformCopied(slice) {
        // Conservar la envoltura de lista al copiar parte de un solo ítem.
        return slice.openStart > 1 && slice.openEnd > 1 ? new Slice(slice.content, 0, 0) : slice
      },
      clipboardTextSerializer(slice) {
        return noteClipboardText(slice.content)
      },
      handlePaste(view, event) {
        const text = event.clipboardData?.getData('text/plain')
        if (!text) return true
        const invalid = firstInvalidCharacter(text)
        if (invalid) {
          const lines = text.slice(0, invalid.index).split(/\r\n|\r|\n/)
          const column = Array.from(lines[lines.length - 1]).length + 1
          const code = invalid.code.toString(16).toUpperCase().padStart(4, '0')
          setPasteError(
            `El carácter U+${code} no se admite (línea ${lines.length}, columna ${column} del texto copiado).`,
          )
          return true
        }
        const { schema, tr } = view.state
        syncNativeCaret(view, tr)
        const { selection } = tr
        if (
          selection.$from.parent.type === schema.nodes.codeBlock &&
          selection.$from.sameParent(selection.$to)
        ) {
          tr.insertText(text)
        } else {
          const paragraphs = text
            .split(/\r\n|\r|\n/)
            .map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line) : null))
          tr.replaceSelection(Slice.maxOpen(Fragment.fromArray(paragraphs)))
        }
        const result = documentSchema.safeParse(tr.doc.toJSON())
        if (!result.success) {
          const limit = result.error.issues.find(
            (issue) =>
              (issue.code === 'custom' && issue.path.length === 0) ||
              (issue.code === 'too_big' && issue.path.length === 1 && issue.path[0] === 'content'),
          )
          setPasteError(limit?.message ?? 'Revisá el formato de la nota e intentá de nuevo.')
          return true
        }
        setPasteError(null)
        view.dispatch(tr.scrollIntoView())
        return true
      },
      handleKeyDown(view, event) {
        if (!editor?.isEditable) return false
        if (reference && !reference.dialog && event.key === 'Escape') {
          setReference(null)
          return true
        }
        const leaving = tabLeavesEditor.current
        if (event.key !== 'Shift') tabLeavesEditor.current = event.key === 'Escape'
        if (
          event.key === 'Tab' &&
          !event.shiftKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey
        ) {
          // Con sugerencias de referencias abiertas, Tab sigue llevando a la lista.
          if (leaving || referenceResults.current?.querySelector('button, [role="button"]'))
            return false
          const { tr } = view.state
          syncNativeCaret(view, tr)
          if (tr.selection instanceof NodeSelection) return false
          view.dispatch(tr.insertText('  ').scrollIntoView())
          return true
        }
        if (!event.ctrlKey && !event.metaKey) return false
        if (event.key.toLowerCase() === 'k') {
          editLink(editor)
          return true
        }
        if (event.key.toLowerCase() === 's' && saveVersion) {
          event.preventDefault()
          saveVersion()
          return true
        }
        return false
      },
    },
    onUpdate: ({ editor: ed }) => {
      setPasteError(null)
      onChange?.(ed.getJSON())
      if (ed.view.composing || !ed.state.selection.empty) return
      const { $from } = ed.state.selection
      if ($from.parent.type.name !== 'paragraph' || ed.isActive('link')) return
      const preceding = $from.parent.textBetween(0, $from.parentOffset, '', '\ufffc')
      const query = /(?:^| )@([^@\ufffc]*)$/.exec(preceding)?.[1]
      setReference(
        query === undefined
          ? null
          : {
              dialog: false,
              query,
              range: { from: $from.pos - query.length - 1, to: $from.pos },
            },
      )
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { empty, to } = ed.state.selection
      setReference((current) =>
        current && !current.dialog && (!empty || current.range.to !== to) ? null : current,
      )
    },
  })

  useEffect(() => {
    if (!editor) return
    editor.setEditable(!readOnly, false)
    editor.view.dom.setAttribute('aria-readonly', String(readOnly))
  }, [editor, readOnly])

  useEffect(() => {
    onEditorReady?.(editor)
    return () => onEditorReady?.(null)
  }, [editor, onEditorReady])

  if (!editor) return null
  const closeReference = () => {
    setReference(null)
    editor.commands.focus()
  }
  const picker = reference && !readOnly && (
    <ReferencePicker
      inline={reference.dialog}
      anchorPosition={reference.range}
      query={reference.query}
      onSelect={(item) => {
        editor
          .chain()
          .focus()
          .insertContentAt(reference.range, {
            type: 'reference',
            attrs: { id: item.id },
          })
          .run()
        setReference(null)
      }}
      onClose={closeReference}
    />
  )
  const tools = (
    <NoteToolbar
      {...toolbar}
      editor={editor}
      readOnly={readOnly}
      docked={phoneToolbar}
      keyboardInset={keyboardInset}
      aiTool={
        !readOnly && saveAiSource ? (
          <ConsultAiButton editor={editor} save={saveAiSource} keyboardInset={keyboardInset} />
        ) : null
      }
      openLink={() => editLink(editor)}
      openReference={() => {
        const { from, to } = editor.state.selection
        setReference({ dialog: true, query: '', range: { from, to } })
      }}
    />
  )

  return (
    <Box
      className={
        fillHeight ? 'daily-editor-wrapper daily-editor-wrapper--fill' : 'daily-editor-wrapper'
      }
      data-readonly={readOnly}
      data-phone-toolbar={phoneToolbar || undefined}
      sx={
        fillHeight
          ? { ...freeNoteBlockStyles, '& p': { my: 0, minHeight: '1.45em' } }
          : freeNoteBlockStyles
      }
    >
      {!phoneToolbar && tools}
      {pasteError && (
        <div role="alert" className="daily-editor-error">
          No se pegó el texto. {pasteError}
        </div>
      )}
      <div
        className="daily-editor-viewport"
        aria-label={fillHeight ? 'Área de escritura' : 'Área de escritura redimensionable'}
      >
        <div
          className="daily-editor-main"
          onMouseDown={(event) => {
            pointerStart.current = { x: event.clientX, y: event.clientY }
          }}
          onClick={(event) => {
            const anchor = event.target instanceof Element ? event.target.closest('a') : null
            const start = pointerStart.current
            pointerStart.current = null
            if (!anchor) return
            event.preventDefault()
            const dragged =
              start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4
            if (!dragged) openLink(anchor.href)
          }}
        >
          <EditorContent editor={editor} />
        </div>
      </div>
      {phoneToolbar && tools}
      {children}
      <LinkDialog
        open={linkOpen && !readOnly}
        selectedText={link?.text ?? ''}
        existingHref={link?.href}
        onClose={() => setLinkOpen(false)}
        onExited={() => editor.commands.focus()}
        onSave={(href) => {
          if (link && editor.isEditable)
            editor.chain().focus().setTextSelection(link.range).setMark('link', { href }).run()
        }}
        onRemove={() => {
          if (link && editor.isEditable)
            editor.chain().focus().setTextSelection(link.range).unsetMark('link').run()
        }}
        onOpen={openLink}
      />
      {reference?.dialog ? (
        <Dialog open={!readOnly} onClose={closeReference} aria-labelledby={referenceTitle}>
          <DialogTitle id={referenceTitle}>Insertar referencia</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              fullWidth
              margin="dense"
              label="Buscar referencia"
              value={reference.query}
              onChange={(event) => setReference({ ...reference, query: event.currentTarget.value })}
            />
            {picker}
          </DialogContent>
        </Dialog>
      ) : (
        <div ref={referenceResults} className="note-reference-results">
          {picker}
        </div>
      )}
    </Box>
  )
}
