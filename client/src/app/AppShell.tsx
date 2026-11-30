import { NotePhoneContext } from '../features/notes/notePhoneContext'
import { useKeyboardInset } from '../features/notes/useKeyboardInset'
import { useIsNarrow } from '../shared/ui/useIsNarrow'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { alpha } from '@mui/material/styles'
import Toolbar from '@mui/material/Toolbar'
import useMediaQuery from '@mui/material/useMediaQuery'
import Typography from '@mui/material/Typography'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link as RouterLink, Outlet, matchPath, useLocation } from 'react-router'
import { SessionAlerts } from '../features/auth/SessionAlerts'
import { AiNavbar } from '../features/ai/AiNavbar'
import { AiProvider } from '../features/ai/AiProvider'
import { DemoLink } from '../features/demo/DemoLink'
import { SessionControls } from '../features/auth/SessionControls'
import { useSession } from '../features/auth/sessionContext'
import { NotesProvider, ScopedNoteTabs } from '../features/notes/NotesProvider'
import { ImageDraftContext } from '../features/ocr/imageDraftContext'
import { SideReadingProvider } from '../features/side-reading/SideReadingProvider'
import { SpaceNavigation } from '../features/spaces/SpaceNavigation'
import { SpaceProvider } from '../features/spaces/SpaceProvider'
import { SpaceSelector } from '../features/spaces/SpaceSelector'
import { useOptionalActiveSpace, useSpaceHref } from '../features/spaces/spaceContext'
import { ServerStatus } from '../features/system/ServerStatus'
import { VoiceDraftNavigation } from '../features/voice/VoiceDraftNavigation'
import { VoiceDraftProvider } from '../features/voice/VoiceDraftProvider'
import { BookmarkIcon, HistoryIcon, ImageIcon, MicIcon, NoteIcon } from '../shared/ui/icons'
import { AMBER } from './theme'

/**
 * Estructura común: barra superior con la sesión y contenido. Las rutas se remontan al cambiar la identidad o el
 * espacio confirmado, así que el estado local de una pantalla nunca pasa de un usuario ni de un espacio a otro.
 */
export function AppShell() {
  const { user } = useSession()
  const owner = user?.id ?? ''
  const navigationRoot = useRef<HTMLDivElement>(null)
  const [imageEdited, setImageEdited] = useState(false)
  return (
    <SpaceProvider owner={owner}>
      <ImageDraftContext.Provider value={{ imageEdited, setImageEdited }}>
        <AiProvider>
          <NotesProvider>
            <AppShellContent navigationRoot={navigationRoot}>
              <SpaceWorkspaces owner={owner} />
            </AppShellContent>
          </NotesProvider>
        </AiProvider>
      </ImageDraftContext.Provider>
    </SpaceProvider>
  )
}

function SpaceWorkspaces({ owner }: { owner: string }) {
  const { status } = useSession()
  const { pathname } = useLocation()
  const space = useOptionalActiveSpace()
  const voiceActive = status !== 'loading' && matchPath('/voice', pathname) != null
  const routes = (
    <SideReadingProvider>
      <VoiceDraftNavigation>
        {(outletOverride) => <SpaceNavigation>{outletOverride ?? <Outlet />}</SpaceNavigation>}
      </VoiceDraftNavigation>
    </SideReadingProvider>
  )
  return (
    <VoiceDraftProvider key={`${owner}/${space ?? ''}`} owner={owner} active={voiceActive}>
      {owner && space ? (
        <ScopedNoteTabs owner={owner} space={space}>
          {routes}
        </ScopedNoteTabs>
      ) : (
        routes
      )}
    </VoiceDraftProvider>
  )
}

const COMPACT_WRITING_VIEWPORT =
  '(width < 768px) and (hover: hover) and (pointer: fine) and (not (any-pointer: coarse))'
/** T-100: un solo orden de navegación para todos los anchos. */
const PRIMARY_TABS = [
  { label: 'Notas', to: '/notes', Icon: NoteIcon },
  { label: 'Referencias', to: '/reference', Icon: BookmarkIcon },
  { label: 'Voz', to: '/voice', Icon: MicIcon },
  { label: 'Imagen', to: '/image', Icon: ImageIcon },
  { label: 'Historial', to: '/history', Icon: HistoryIcon },
]

function PrimaryNavigation({ mobile }: { mobile: boolean }) {
  const { pathname } = useLocation()
  const href = useSpaceHref()

  return (
    <Box
      component="nav"
      aria-label="Navegación principal"
      sx={
        mobile
          ? {
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
              flexShrink: 0,
              bgcolor: 'background.paper',
              borderTop: 1,
              borderColor: 'divider',
              pl: 'env(safe-area-inset-left)',
              pr: 'env(safe-area-inset-right)',
              pb: 'env(safe-area-inset-bottom)',
            }
          : { display: 'flex', alignItems: 'center', gap: 0.25, flexShrink: 0 }
      }
    >
      {PRIMARY_TABS.map(({ label, to, Icon }) => (
        <Link
          key={to}
          component={RouterLink}
          to={href(to)}
          underline="none"
          color="inherit"
          aria-current={
            matchPath({ path: to, end: false }, pathname) ||
            (to === '/notes' && matchPath({ path: '/free-notes', end: false }, pathname))
              ? 'page'
              : undefined
          }
          sx={{
            display: 'flex',
            flexDirection: mobile ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: 0.25,
            minHeight: mobile ? 48 : 44,
            px: mobile ? 0.25 : 1,
            borderRadius: '6px',
            fontSize: mobile ? '0.6875rem' : '0.9375rem',
            lineHeight: 1.25,
            overflowWrap: 'anywhere',
            '&:hover': { color: AMBER },
            '&[aria-current="page"]': { color: AMBER, bgcolor: alpha(AMBER, 0.16) },
            '&:focus-visible': { outline: `2px solid ${AMBER}`, outlineOffset: -2 },
          }}
        >
          {mobile && <Icon />}
          {label}
        </Link>
      ))}
    </Box>
  )
}

function AppShellContent({
  navigationRoot,
  children,
}: {
  navigationRoot: RefObject<HTMLDivElement | null>
  children: ReactNode
}) {
  const { status } = useSession()
  const { pathname } = useLocation()
  const notes = matchPath('/notes/:id?', pathname) != null
  const narrowFinePointer = useMediaQuery(COMPACT_WRITING_VIEWPORT, { noSsr: true })
  const compactWriting = status === 'authenticated' && notes && narrowFinePointer
  const narrow = useIsNarrow()
  const phoneNotes = narrow && notes && status === 'authenticated'
  const phoneHistory =
    narrow && matchPath('/history', pathname) != null && status === 'authenticated'
  const [noteHeader, setNoteHeader] = useState<HTMLDivElement | null>(null)
  const keyboardInset = useKeyboardInset(phoneNotes)
  const headerHeight = compactWriting ? 32 : notes || phoneHistory ? 48 : 56
  const desktop = useMediaQuery('(min-width: 768px)', { noSsr: true })
  // Datos sigue siendo un enlace del shell para el coordinador de navegación diaria.
  const menuContainer = () => navigationRoot.current

  return (
    <Box
      ref={navigationRoot}
      sx={{
        minHeight: desktop ? '100dvh' : 0,
        height: desktop
          ? 'auto'
          : keyboardInset === null
            ? '100dvh'
            : window.innerHeight - keyboardInset,
        display: 'flex',
        flexDirection: 'column',
        ...(phoneNotes && {
          '@media (max-width: 439.95px)': {
            '&:has(.note-phone-header > button) [data-ai-model-trigger]': { display: 'none' },
          },
        }),
        ...(keyboardInset !== null && {
          '&:has(.note-tabs-summary) > header': {
            position: 'absolute',
            width: 'auto',
            right: 'env(safe-area-inset-right)',
            bgcolor: 'transparent',
            '& .MuiToolbar-root': { minHeight: 44, p: 0, pr: 0.5 },
            '& .MuiToolbar-root > :not(.note-phone-shell-controls), & .note-phone-shell-controls > :not(.note-phone-header), & .note-phone-header > :not([aria-label="Guardar versión"])':
              {
                display: 'none',
              },
          },
          '&:has(.note-tabs-summary) > main': { pt: 'env(safe-area-inset-top)' },
        }),
        ...(phoneHistory && {
          '&:has(.note-history-phone-detail) > header, &:has(.note-history-phone-detail) > nav': {
            display: 'none',
          },
          '&:has(.note-history-phone-detail)': {
            pt: 'env(safe-area-inset-top)',
            pb: 'env(safe-area-inset-bottom)',
          },
        }),
      }}
    >
      <AppBar
        position="static"
        elevation={0}
        sx={{ flexShrink: 0, pt: 'env(safe-area-inset-top)' }}
      >
        <Toolbar
          variant="dense"
          disableGutters
          sx={{
            gap: desktop ? 1.5 : phoneNotes ? 0.25 : 0.5,
            minHeight: headerHeight,
            ...(compactWriting && {
              '--shell-control-size': '28px',
              '--shell-label-size': '0.8125rem',
              '--shell-focus-offset': '-2px',
              '--shell-control-block-padding': '0px',
            }),
            pl: phoneNotes
              ? 'max(4px, env(safe-area-inset-left))'
              : 'max(8px, env(safe-area-inset-left))',
            pr: phoneNotes
              ? 'max(4px, env(safe-area-inset-right))'
              : 'max(8px, env(safe-area-inset-right))',
          }}
        >
          <SpaceSelector compact={phoneNotes} />
          {desktop && <PrimaryNavigation mobile={false} />}
          {desktop && <DemoLink />}
          <Stack
            className={phoneNotes ? 'note-phone-shell-controls' : undefined}
            direction="row"
            spacing={desktop ? 1 : phoneNotes ? 0 : 0.5}
            sx={{ ml: 'auto', flexShrink: 0, alignItems: 'center' }}
          >
            <ServerStatus compact={!desktop} />
            {!desktop && <DemoLink compact={phoneNotes} />}
            {phoneNotes && (
              <Box
                ref={setNoteHeader}
                className="note-phone-header"
                sx={{ display: 'flex', alignItems: 'center' }}
              />
            )}
            <AiNavbar compact={phoneNotes} />
            <SessionControls menuContainer={menuContainer} />
          </Stack>
        </Toolbar>
      </AppBar>
      <Container
        component="main"
        maxWidth={notes ? false : 'lg'}
        disableGutters
        sx={{
          flexGrow: 1,
          minHeight: 0,
          overflowY: desktop ? undefined : 'auto',
          pl: {
            xs: 'max(8px, env(safe-area-inset-left))',
            sm: 'max(16px, env(safe-area-inset-left))',
          },
          pr: {
            xs: 'max(8px, env(safe-area-inset-right))',
            sm: 'max(16px, env(safe-area-inset-right))',
          },
          py: notes || phoneHistory ? 0 : { xs: 1, sm: 1.5 },
          ...((phoneNotes || phoneHistory) && {
            display: 'flex',
            flexDirection: 'column',
            pl: 'env(safe-area-inset-left)',
            pr: 'env(safe-area-inset-right)',
          }),
        }}
      >
        <Stack
          spacing={notes ? 0 : 1}
          sx={{
            minWidth: 0,
            ...((phoneNotes || phoneHistory) && { flex: 1, minHeight: 0 }),
            '--notes-writing-height': desktop
              ? `calc(100dvh - ${headerHeight}px - 60px - env(safe-area-inset-top))`
              : `calc(100dvh - ${headerHeight}px - 118px - env(safe-area-inset-top) - env(safe-area-inset-bottom))`,
          }}
        >
          <SessionAlerts />
          {status === 'loading' ? (
            <Stack direction="row" spacing={1.5} role="status" sx={{ alignItems: 'center' }}>
              <CircularProgress size={20} aria-hidden />
              <Typography>Verificando sesión…</Typography>
            </Stack>
          ) : (
            <NotePhoneContext.Provider
              value={{ header: phoneNotes ? noteHeader : null, keyboardInset }}
            >
              {children}
            </NotePhoneContext.Provider>
          )}
        </Stack>
      </Container>
      {!desktop && keyboardInset === null && <PrimaryNavigation mobile />}
    </Box>
  )
}
