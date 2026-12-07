import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Portal from '@mui/material/Portal'
import Snackbar from '@mui/material/Snackbar'
import Tooltip from '@mui/material/Tooltip'
import { useEditorState, type Editor } from '@tiptap/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useSpaceHref } from '../spaces/spaceContext'
import { AI_ACCENT, useAi } from './aiContext'
import type { Excerpt } from './api'
import { editorExcerpt } from './editorExcerpt'

export type SavedExcerptSource = Pick<Excerpt, 'source' | 'id' | 'revision'>

const LABEL = 'Consultar con IA'
const NOTICE_GAP = 8

// Herramienta fija de la barra: la selección solo la habilita, nunca la monta ni la desmonta.
export function ConsultAiButton({
  editor,
  save,
  keyboardInset,
}: {
  editor: Editor
  save: () => Promise<SavedExcerptSource | null>
  keyboardInset: number | null
}) {
  const ai = useAi()
  const navigate = useNavigate()
  const href = useSpaceHref()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState({ open: false, text: '' })
  const [noticeBottom, setNoticeBottom] = useState(0)
  const active = useRef(false)
  const tool = useRef<HTMLSpanElement>(null)
  const selected = useEditorState({
    editor,
    selector: ({ editor: ed }) => !ed.state.selection.empty,
  })

  useLayoutEffect(() => {
    if (!notice.open) return
    // Medir después de que React aplique el nuevo inset a la barra acoplada.
    const dock = tool.current?.closest('.note-toolbar-dock')
    setNoticeBottom(dock ? window.innerHeight - dock.getBoundingClientRect().top + NOTICE_GAP : 0)
  }, [notice.open, keyboardInset])

  if (!ai?.options) return null
  const show = (text: string) => setNotice({ open: true, text })
  const submit = async () => {
    if (active.current) return
    const excerpt = editorExcerpt(editor)
    if (!excerpt) return
    const original = editor.state.doc
    const spaceHref = href('/ai')
    active.current = true
    setBusy(true)
    setNotice((current) => ({ ...current, open: false }))
    try {
      const source = await save()
      if (editor.isDestroyed) return
      if (!source || !editor.state.doc.eq(original)) {
        show('Guardá la nota y volvé a seleccionar el fragmento.')
        return
      }
      const excerptKey = ai.stageExcerpt({ ...excerpt, ...source })
      void navigate(spaceHref, { state: { excerptKey } })
    } catch {
      if (!editor.isDestroyed) show('No se pudo guardar la nota. El fragmento sigue en el editor.')
    } finally {
      active.current = false
      if (!editor.isDestroyed) setBusy(false)
    }
  }
  const close = () => setNotice((current) => ({ ...current, open: false }))

  return (
    <>
      <Tooltip title={LABEL} describeChild disableInteractive>
        <span ref={tool} className="note-tool note-ai-tool">
          <IconButton
            aria-label={LABEL}
            disabled={!selected}
            loading={busy}
            sx={{ '--note-tool-color': AI_ACCENT }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void submit()}
          >
            <span aria-hidden="true">✦</span>
          </IconButton>
        </span>
      </Tooltip>
      <Portal>
        <Snackbar
          open={notice.open}
          autoHideDuration={6000}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          message={notice.text}
          onClose={(_event, reason) => {
            if (reason !== 'clickaway') close()
          }}
          action={
            <Button size="small" color="inherit" onClick={close}>
              Cerrar
            </Button>
          }
          sx={noticeBottom ? { bottom: noticeBottom } : undefined}
          slotProps={{ content: { role: 'status' } }}
        />
      </Portal>
    </>
  )
}
