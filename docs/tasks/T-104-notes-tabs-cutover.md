---
id: T-104
status: in_review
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

Frontera implementer · Codex (GPT-6) · 2026-11-29. [PR #107](https://github.com/MatiasNicolasAcevedo/devnotes/pull/107); código publicado hasta `ed359084e2e473c553f18085602a13117b3bac56`. Base `64ceacf28139029db99387de04fd190b53080715`. `gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit`, `git fetch origin main` y `git merge-base --is-ancestor 64ceacf28139029db99387de04fd190b53080715 origin/main` salieron 0. El primer commit `5bc3c95` concilió T-103 y activó T-104.

Hecho: pestañas por cuenta y espacio, redirecciones, barra D-05, autosave de título y documento, Guardar versión, guardias de espacio y sesión y regresiones del corte. El cliente consume las APIs existentes y conserva los datos del Diario. Historial mantiene el detalle transitorio mediante `/history?date=AAAA-MM-DD&space=…` hasta T-105.

| Comando / alcance | Resultado |
|---|---|
| `npx vitest run src/features/notes src/app/AppRoutes.test.tsx src/features/spaces src/features/auth --maxWorkers 2` en client | Exit 0, 122 pruebas. |
| `npx vitest run src/features/daily/DailyHistoryPage.test.tsx src/app/AppShell.test.tsx src/features/side-reading/ReadingWorkspace.test.tsx --maxWorkers 1` en client | Exit 0, 30 pruebas complementarias. Menos workers mantuvo los plazos ante la carga simultánea de Docker. |
| `npx tsc -b`, ESLint dirigido y Prettier de rutas cambiadas | Exit 0. |
| `STARTER_E2E_PROJECT=starter-e2e-t104 bash scripts/e2e.sh --grep "notes tabs:\|notes editor:\|free-notes:\|CA-0[123]:\|compact\|spaces" --project desktop` | Exit 1. 22 pasaron, incluidos los 11 de espacios y la regresión del editor; 6 fallaron y 2 se omitieron por proyecto. El filtro amplio alcanzó un E2E de lectura lateral con rutas antiguas, reservado a T-106. Los otros cinco fallos se cubrieron en las corridas siguientes. |
| `STARTER_E2E_PROJECT=starter-e2e-t104-close bash scripts/e2e.sh --grep "notes tabs:\|CA-0[123]:\|compact\|free-notes: a legacy date\|spaces: SP-05 autosave" --project desktop` en `7075b35` | Exit 1 por cabecera compacta a 640 px. Pasaron AC-09 desktop, CA-01/02/03, las otras dos regresiones de ergonomía, el enlace legado y el ACK de espacio. |
| `STARTER_E2E_PROJECT=starter-e2e-t104-compact bash scripts/e2e.sh --grep "compact writing header" --project desktop` | Exit 0, 1/1 sobre el ajuste `ed35908` de 600–767 px. |
| `STARTER_E2E_PROJECT=starter-e2e-t104m-close bash scripts/e2e.sh --grep "notes tabs: phone" --project mobile` | Exit 0, 1/1, dos filas a 375 px. Cleanup por namespace propio en las corridas E2E. |
| `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD`, `bash scripts/verify.sh --policy origin/main` | Exit 0 sobre árbol versionado, perfil APPLICATION. El verificador de docs en el workspace detectó el `trailer/CLAUDE.md` local preexistente. La exportación de Git permitió verificar el árbol publicado y preservar el directorio del dueño. |

Capturas locales: `e2e/artifacts/starter-e2e-t104-close/test-results/notes-tabs-notes-tabs-desk-3ff42-persistent-order-and-Ctrl-S-desktop/notes-tabs-1280.png` y `e2e/artifacts/starter-e2e-t104m-close/test-results/notes-tabs-notes-tabs-phon-e5019-t-version-and-reopen-a-note-mobile/notes-tabs-375.png`. A 1280 px se verificaron el orden de la cabecera, la pestaña ámbar, la barra y el pie de versión de 01. A 375 px se verificaron la navegación inferior de 03, el panel a ancho de pantalla y la barra en dos filas de la base T-104.

Pendiente: revisión independiente y merge. FULL/STARTER: DIFERIDO POR EL DUEÑO.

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
