---
id: T-104
status: changes_requested
priority: P1
size: L
milestone: M10
spec: S-118
depends_on: [T-103]
branch: codex/t-104-notes-tabs-cutover
role: implementer
executor: frontier
pr: 107
---
# T-104 · Corte: Notas en pestañas y Guardar versión

## Objetivo

Cuarta tarea de [S-118](../specs/S-118-notes-tabs.md) y la única que cambia de golpe lo que ve el dueño. Al entrar a Notas aparece la tira de pestañas de la [maqueta 01](../../media/design/notes-tabs/01-a-escritorio-notas.png). Todas las notas:

- se crean con un título;
- se cierran con × sin borrarse y se reabren desde «Todas las notas»;
- se guardan solas;
- guardan versiones con Ctrl+S o con el botón.

Desaparecen el calendario, «Hoy» y «Copiar del día anterior». Las notas diarias actuales no se migran (F-02: la base no tiene datos productivos). Las notas libres que ya existan aparecen como notas. Es una tarea solo de cliente. La implementación arrancó con el MERGED confirmado de [T-103](T-103-unified-note-editor.md). Siguiente: [T-105](T-105-general-history.md).

## Alcance y decisiones resueltas

**Cliente**

- Carpeta `client/src/features/notes/`:
  - `NotesWorkspace.tsx`: página de `/notes` y `/notes/:id`.
  - `NoteTabs.tsx`: tablist, renombrar en el lugar, ×, «+» y reordenar con Alt+←/→ y arrastre.
  - `AllNotesPanel.tsx`: buscador, crear con Enter, marca «abierta», papelera y «Cargar más».
  - `DeleteNoteDialog.tsx`.
  - `useOpenTabs.ts`: F-05 y F-06. Guarda en `localStorage` con la clave `devnotes.notes.tabs.v1.<space>`, descarta ids inexistentes y se borra al cerrar sesión.
  - `useNoteAutosave.ts`: generaliza `useDailyNote` (700 ms, cola, estados «Guardando…», «Guardado», error y 409). Título y documento van en el mismo PUT con `revision`.
  - `notesApi.ts`: reexporta `free-notes/api.ts` y agrega las versiones de T-102.
  - `SaveVersionButton.tsx`: completa el autosave y después hace el POST. Anuncia en una región viva «Versión guardada 10:42» o «Sin cambios desde la última versión».
- Rutas según [S-118 · Rutas](../specs/S-118-notes-tabs.md#rutas):
  - `/notes` y `/notes/:id` van a `NotesWorkspace`.
  - `/notes/AAAA-MM-DD`, `/free-notes` y `/free-notes/:id` redirigen.
  - `/history` sigue con la página actual hasta T-105.
- Barra superior según D-05: sin logo ni «DevNotes» si aparecen. Demo sigue después de Historial.
- Guardias: `SpaceNavigation`, `SessionControls` y `AppShell` dejan de depender de `DailyDraftProvider`, `DailyCopyRecoveryProvider` y `FreeNotesProvider`. Pasan a usar un `NotesProvider` con la misma garantía: completar o descartar los guardados pendientes antes de cambiar de espacio o cerrar sesión.
- `NotesWorkspace` se envuelve en `ReadingWorkspace`, con las fuentes actuales; T-106 las cambia.
- Pie de escritorio: «Última versión guardada: <fecha>» y la ayuda de S-118. Sin Ctrl+W.
- Base usable en teléfono (menos de 600 px): las pestañas se deslizan, «Todas las notas» ocupa el ancho y la barra pasa a dos líneas. El diseño final llega en T-107.
- Las páginas y archivos de Diario y Libres quedan sin rutas y se borran en T-106. Sin cambios en el servidor.

**E2E**

- Nuevo `e2e/tests/notes-tabs.spec.ts` con el prefijo `notes tabs:`.
- `daily-notes.spec.ts` (CA-01 a CA-03), `free-notes.spec.ts`, `editor-ergonomics.spec.ts` y `spaces.spec.ts` pasan a abrir notas en pestañas, con las mismas aserciones de contenido.
- `daily-versions.spec.ts` y `copy-previous.spec.ts` se eliminan por D-06. Las versiones se prueban en `notes-tabs.spec.ts` y en T-105.
- `side-reading.spec.ts`, `ai-workspace.spec.ts` y `demo-tour.spec.ts` se adaptan en T-106. La suite completa recién corre en el integrado final.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md): Rutas, Barra superior, Pestañas, Estados comunes, AC-09 y AC-10.
2. [Referencia visual](../../media/design/notes-tabs/README.md) y `media/design/notes-tabs/html/01-a-escritorio-notas.html`.
3. `client/src/features/daily/useDailyNote.ts` y `client/src/features/free-notes/FreeNotesPage.tsx`.
4. `client/src/app/AppShell.tsx`, `AppRoutes.tsx` y `client/src/features/spaces/SpaceNavigation.tsx`.
5. `client/AGENTS.md`.

## Archivos y pasos

Son más de cinco archivos por decisión del planner: el corte tiene que llegar en un solo despliegue. Además de los listados en Alcance se tocan `AppRoutes.tsx`, `AppShell.tsx`, `SpaceNavigation.tsx`, `SessionControls.tsx`, sus pruebas y los E2E citados.

1. Componentes rojos de AC-09 y AC-10 (`NotesWorkspace.test.tsx` y `AppRoutes.test.tsx`).
2. Pestañas, panel, borrado, autosave, Guardar versión y rutas.
3. Pasar las guardias al `NotesProvider` y adaptar los E2E.
4. Gate diario. Capturas a 1280 y a 375 px, comparadas con las maquetas 01 y 03, en el checkpoint. PR.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-09 pestañas, panel, borrado, autosave y versión | Componente con MSW | `npx vitest run src/features/notes src/app/AppRoutes.test.tsx src/features/spaces src/features/auth` en client/ | Verde |
| AC-10 redirecciones y barra | Componente | Incluida en la fila anterior | Verde |
| Tipos | Typecheck | `npx tsc -b` en client/ | Exit 0 |
| AC-09 de punta a punta en escritorio | E2E contra API, base y OIDC reales | `STARTER_E2E_PROJECT=starter-e2e-t104 bash scripts/e2e.sh --grep "notes tabs:\|notes editor:\|free-notes:\|CA-0[123]:\|compact\|spaces" --project desktop` en la raíz | Verde, cleanup por label |
| Base en el teléfono | E2E móvil de un caso | `STARTER_E2E_PROJECT=starter-e2e-t104m bash scripts/e2e.sh --grep "notes tabs: phone" --project mobile` | Verde |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

Si el E2E dirigido supera los 20 minutos, partirlo en dos corridas por patrón y registrar cada una. FULL/STARTER: DIFERIDO POR EL DUEÑO hasta el integrado final, después de T-108.

## Checkpoint vigente

Frontera reviewer independiente, Codex (GPT-6), 2026-11-29. Ronda 1, **CAMBIOS REQUERIDOS** en el [PR #107](https://github.com/MatiasNicolasAcevedo/devnotes/pull/107). HEAD revisado `2534d8fa3d26a428ec85fe3a72bef28342ca5381`, base `64ceacf28139029db99387de04fd190b53080715`. La evidencia del implementer queda en el checkpoint de ese HEAD.

### Hallazgos y condiciones de cierre

1. **P1 · Eliminar la nota activa acepta una revisión posterior a la confirmación.** En `client/src/features/notes/NotesWorkspace.tsx:239`, tras confirmar, la UI pide el detalle y usa esa revisión para el DELETE. Con la confirmación abierta para la revisión 1, una edición desde otra sesión sube la nota a revisión 2. Al confirmar el diálogo original, se envía `expectedRevision=2` y se borra la nota, incluidas sus versiones por cascada. Ligar la confirmación a la revisión presentada y, cuando corresponda, al ACK del guardado local propio. El caso concurrente debe conservar la nota y pedir una nueva confirmación sobre la revisión actualizada. El borrado normal tras autosave debe seguir funcionando.
2. **P1 · Reintentar el logout evita la guardia de Notas.** En `client/src/features/auth/SessionAlerts.tsx:46`, Reintentar llama directamente a `session.logout`. Si falla el primer logout, el usuario edita una nota y reintenta desde el aviso, el segundo POST cierra la sesión y desmonta el editor sin resolver el borrador. Pasar por la misma guardia que Cuenta. Con un primer POST 500 y un guardado posterior 409, el reintento debe conservar texto y sesión, mostrar el diálogo y posponer el segundo POST hasta guardar o descartar.

| Comando / alcance | Resultado |
|---|---|
| `gh pr view 107 --repo MatiasNicolasAcevedo/devnotes` con estado, draft, SHA y checks, y `git fetch origin main codex/t-104-notes-tabs-cutover` | Exit 0. OPEN, isDraft false, HEAD/base iguales a las referencias remotas. El intento anterior de CI quedó CANCELLED y el último `verify-required` terminó SUCCESS. |
| `git diff --exit-code ed359084e2e473c553f18085602a13117b3bac56 $reviewHead -- client e2e server` y diff base/HEAD de `server` | Exit 0 ambos. El corte no modifica servidor, API ni migraciones. |
| `npx vitest run src/features/notes src/app/AppRoutes.test.tsx src/features/spaces src/features/auth --maxWorkers 2` | Exit 0, 122 pruebas. |
| `npx tsc -b` | Exit 0 sobre las fuentes publicadas. La primera ejecución coincidió con la escritura de la prueba temporal y salió 2 para ese archivo; se repitió con el árbol limpio. |
| `node node_modules/vitest/vitest.mjs run src/features/notes/NotesWorkspace.review-probe.test.tsx --maxWorkers 1 --reporter=dot` | Exit 1 esperado. Arrastre y persistencia verdes. Los negativos de borrado concurrente y reintento de logout reprodujeron los dos hallazgos. Prueba temporal en el worktree de revisión. |
| `STARTER_E2E_PROJECT=starter-e2e-t104-review-2534d8f bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Exit 0. 1 desktop verde y 1 caso mobile omitido por proyecto. Cleanup del namespace propio. Captura de 1280 px contrastada con maqueta 01: barra D-05, pestaña ámbar, herramientas, Guardar versión y pie. |
| `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` | Exit 0 sobre el checkout aislado y perfil APPLICATION. FULL/STARTER: DIFERIDO POR EL DUEÑO. |

Impacto: la UI, la persistencia de notas y la guardia de sesión requieren corrección de cliente. Pendiente: implementer corrige los dos hallazgos en el mismo PR y entrega el SHA publicado a una segunda revisión independiente.

## Correcciones significativas

| Fecha / SHA | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-29 / `ac33e5b` | La ruta previa todavía mostraba Diario/Libres. Una pestaña cerrada se reabría al reconciliar el parámetro anterior. | Corte de rutas y reconciliación por la ubicación que cerró la pestaña. | Dos rojos de ruta antes del corte. Componentes y ciclo desktop verdes. |
| 2026-11-29 / `b7e2296` | Geometría de párrafo de 21 px, tres filas móviles y recarga antes del PUT del título. | Altura de párrafo de 1,45 em, controles móviles en dos filas y espera del ACK en los fixtures. | CA-01/02/03, redirección de fecha legada y caso mobile verdes en sus corridas dirigidas. |
| 2026-11-29 / `7075b35` | Una segunda navegación bloqueada invalidaba el callback anterior de React Router durante el mismo PUT. | Resolver la última intención tras un único guardado y esperar la versión en curso. | Rojo con `Invalid blocker state transition`; verde en el componente y en SP-05 contra la API. |
| 2026-11-29 / `ed35908` | El grupo de guardado saltaba de fila a 640 px y dejaba 237 px de editor. | Reducir espacios y tamaño del indicador para el tramo de 600–767 px. | «compact writing header» desktop 1/1, exit 0. |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-104 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md, media/design/notes-tabs/README.md y docs/tasks/T-104-notes-tabs-cutover.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: revisá las pestañas contra la maqueta 01 (teclado, ×, renombrar, panel, borrado confirmado, F-05/F-06), autosave y 409, Guardar versión con Ctrl+S, redirecciones, barra D-05 con Demo, guardias de espacio y logout, y que no hay cambios de servidor ni migración. Repetí los componentes y el E2E «notes tabs:» desktop con un namespace propio. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO hasta el integrado final. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-105 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Historial), media/design/notes-tabs/README.md y docs/tasks/T-105-general-history.md. PRECONDICIÓN: gh pr view codex/t-104-notes-tabs-cutover --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-105-general-history desde main, concilia T-104 como done y pasá T-105 a in_progress en el primer commit. Reemplazá Historial por el historial general. GATE: diario con E2E «note history:» desktop. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

No está done hasta comprobar el MERGED. Render despliega el merge y el dueño ve Notas en pestañas en sus dispositivos. El implementer de T-105 la concilia.
