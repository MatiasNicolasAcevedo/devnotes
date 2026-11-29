import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
import { AiPage } from '../features/ai/AiPage'
import { AuthSessionProvider } from '../features/auth/AuthSessionProvider'
import { NotesWorkspace } from '../features/notes/NotesWorkspace'
import { NoteHistoryPage } from '../features/notes/history/NoteHistoryPage'
import { LoginPage } from '../features/auth/LoginPage'
import { DemoPage } from '../features/demo/DemoPage'
import { DataPage } from '../features/portability/DataPage'
import { ReferencePage } from '../features/reference/ReferencePage'
import { VoicePage } from '../features/voice/VoicePage'
import { ImagePage } from '../features/ocr/ImagePage'
import { AppShell } from './AppShell'
import { NotFoundPage } from './NotFoundPage'

/** Rutas en modo declarativo, bajo la sesión. Las pantallas de negocio se agregan como rutas hijas del shell. */
export function AppRoutes() {
  return (
    <AuthSessionProvider>
      <Routes>
        <Route element={<AppShell />}>
          {/* Sin pantalla de inicio: la aplicación abre en Notas, también para un visitante. */}
          <Route index element={<Navigate to="/notes" replace />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="notes/:id?" element={<NotesRoute />} />
          <Route path="free-notes/:id?" element={<LegacyNotesRoute />} />
          <Route path="history" element={<NoteHistoryPage />} />
          <Route path="history/:date" element={<SpaceRedirect pathname="/history" />} />
          <Route path="reference" element={<ReferencePage />} />
          <Route path="image" element={<ImagePage />} />
          <Route path="voice" element={<VoicePage />} />
          <Route path="ai" element={<AiPage />} />
          <Route path="data" element={<DataPage />} />
          {/* Pública: sin comprobación de sesión ni llamadas a la API propia. */}
          <Route path="demo" element={<DemoPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </AuthSessionProvider>
  )
}

function SpaceRedirect({ pathname }: { pathname: string }) {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname, search, hash }} replace />
}

function NotesRoute() {
  const { id } = useParams()
  return id && /^\d{4}-\d{2}-\d{2}$/.test(id) ? (
    <SpaceRedirect pathname="/notes" />
  ) : (
    <NotesWorkspace />
  )
}

function LegacyNotesRoute() {
  const { id } = useParams()
  return (
    <SpaceRedirect pathname={id && id !== 'new' ? `/notes/${encodeURIComponent(id)}` : '/notes'} />
  )
}
