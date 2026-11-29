import { useCallback, useEffect, useRef, useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import { ApiError } from '../../services/http'
import { useFreeNotesScope } from '../free-notes/useFreeNotesScope'
import { freeNoteInput, updateFreeNote, type FreeNote } from './notesApi'

type Draft = { title: string; document: JSONContent }

export function useNoteAutosave(
  note: FreeNote,
  scope: ReturnType<typeof useFreeNotesScope>,
  paused: boolean,
) {
  const [draft, setDraft] = useState<Draft>(note)
  const [saved, setSaved] = useState(note)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  const current = useRef<Draft>(note)
  const acknowledged = useRef(note)
  const baselineGeneration = useRef(0)
  const outstanding = useRef<Promise<FreeNote> | null>(null)
  const failed = useRef(false)
  const latest = useRef(scope)
  useEffect(() => {
    latest.current = scope
  }, [scope])

  const pending = useCallback(
    () => current.current !== acknowledged.current || outstanding.current !== null,
    [],
  )
  const change = useCallback((patch: Partial<Draft>) => {
    current.current = { ...current.current, ...patch }
    setDraft(current.current)
    if (failed.current) return
    setFailure(null)
  }, [])

  const flush = useCallback(() => {
    if (outstanding.current) return outstanding.current
    if (!pending()) return Promise.resolve(acknowledged.current)
    const scope = latest.current
    failed.current = false
    setFailure(null)
    setSaving(true)
    const run = async () => {
      while (current.current !== acknowledged.current) {
        const snapshot = current.current
        const baseline = acknowledged.current
        if (!scope.canWrite || !scope.isCurrent())
          throw new Error('El guardado no está disponible.')
        const payload = freeNoteInput.parse(snapshot)
        const result = await scope.mutate((options) =>
          updateFreeNote(scope.space, baseline.id, payload, baseline.revision, options),
        )
        acknowledged.current = result
        if (!scope.isCurrent()) return result
        setSaved(result)
        scope.invalidate(result.id)
        if (snapshot === current.current) {
          current.current = result
          setDraft(result)
        }
      }
      return acknowledged.current
    }
    outstanding.current = run()
      .catch((error: unknown) => {
        failed.current = true
        if (scope.isCurrent()) setFailure({ error })
        throw error
      })
      .finally(() => {
        outstanding.current = null
        if (scope.isCurrent()) setSaving(false)
      })
    return outstanding.current
  }, [pending])

  useEffect(() => {
    if (draft === saved || failure || saving || paused || !scope.canWrite) return
    const timeout = setTimeout(() => {
      void flush().catch(() => {})
    }, 700)
    return () => clearTimeout(timeout)
  }, [draft, saved, saving, failure, paused, scope.canWrite, flush])

  const reset = useCallback((next: FreeNote) => {
    failed.current = false
    current.current = next
    if (next !== acknowledged.current) baselineGeneration.current += 1
    acknowledged.current = next
    setDraft(next)
    setSaved(next)
    setFailure(null)
  }, [])
  const captureDeletion = () => {
    const generation = baselineGeneration.current
    return {
      note: acknowledged.current,
      // Only ACKs from this editor can advance the confirmed revision.
      acknowledgedRevision: () =>
        generation === baselineGeneration.current ? acknowledged.current.revision : undefined,
    }
  }
  const discard = useCallback(() => reset(acknowledged.current), [reset])
  const status = saving ? 'Guardando…' : draft === saved ? 'Guardado' : 'Pendiente'
  const error = failure?.error
  const conflict = error instanceof ApiError && error.status === 409

  return {
    draft,
    saved,
    change,
    pending,
    flush,
    reset,
    discard,
    captureDeletion,
    status,
    error,
    conflict,
  }
}
