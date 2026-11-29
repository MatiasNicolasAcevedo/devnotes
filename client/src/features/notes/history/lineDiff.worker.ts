/// <reference lib="webworker" />

import type { FreeNoteDocument } from '../notesApi'
import { lineDiff } from './lineDiff'
import { noteDocumentLines } from './noteDocumentText'

self.onmessage = ({ data }: MessageEvent<[FreeNoteDocument, FreeNoteDocument]>) => {
  const [before, after] = data
  self.postMessage(lineDiff(noteDocumentLines(before), noteDocumentLines(after)))
}
