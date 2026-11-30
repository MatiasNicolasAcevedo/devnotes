---
id: T-107
status: done
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-106]
branch: codex/t-107-mobile-notes
role: implementer
executor: frontier
pr: 110
---
# T-107 · Notas e Historial en el teléfono

## Objetivo

Séptima tarea de [S-118](../specs/S-118-notes-tabs.md). En Android, Notas e Historial quedan como en las maquetas [03](../../media/design/notes-tabs/03-movil-nota-abierta.png) a [07](../../media/design/notes-tabs/07-movil-historial.png):

- Pestañas que se deslizan, con «☰ n» para ver todas.
- Barra de íconos de 44 px abajo, que sube pegada al teclado mientras se escribe.
- Panel inferior «Todas las notas» con acciones por nota.
- Confirmación de borrado y el historial en pantalla completa.

T-104 dejó una base usable; esta tarea lleva el teléfono a su diseño final. La dependencia [T-106](T-106-retire-daily.md) quedó conciliada. Siguiente: [T-108](T-108-xlsx-v5.md).

## Alcance y decisiones resueltas

- Contrato en [S-118 · Teléfono](../specs/S-118-notes-tabs.md#teléfono-t-107-t-104-deja-la-base-usable). Vale por debajo de 600 px (`useIsNarrow`). Entre 600 y 767 px rige la barra en dos líneas de T-103 y T-104.
- **Barra superior compacta**: espacio, estado, Demo (sigue como hoy, solo ícono por debajo de 360 px), «Guardar versión» de solo ícono con `aria-label` y el menú ⋮ de la nota (Renombrar, Copiar nota, Eliminar…).
- **Pestañas**: fila deslizable de 44 px con scroll-snap; la activa se desplaza a la vista; la × solo aparece en la activa; el botón fijo «☰ n» abre `AllNotesPanel` como panel inferior (`role="dialog"`, foco atrapado, cierre con Esc y deslizando hacia abajo, más un botón «Cerrar» como alternativa al gesto).
- **Barra de herramientas**: abajo, sobre la navegación inferior, deslizable de costado, con objetivos de 44 px y un degradado al final.
- **Teclado abierto**: se detecta con `window.visualViewport` (alto menor que la ventana en más de 150 px). Entonces se oculta la navegación inferior, la fila de pestañas se resume en «‹ Título · 2 de 4 ›» con botones de 44 px, y la barra de herramientas queda fija sobre el teclado (`bottom` = alto de la ventana menos `visualViewport.height` menos `offsetTop`) con «Ocultar teclado», que quita el foco del editor. Debe convivir con la densidad compacta de S-117.
- **Historial**: lista a pantalla completa con aviso corto; el detalle se abre a pantalla completa con «Volver», las pestañas Cambios/Solo esta versión y acciones abajo.
- **Borrado**: el mismo `DeleteNoteDialog`, con botones de 44 px.
- Fuera: gestos de arrastre para reordenar en el teléfono (en el teléfono se reordena desde el panel con «Subir» y «Bajar»).

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md): Teléfono, Estados comunes y AC-13.
2. `media/design/notes-tabs/html/03-movil-nota-abierta.html` a `07-movil-historial.html`.
3. `client/src/app/AppShell.tsx` (navegación inferior y `COMPACT_WRITING_VIEWPORT`) y `client/src/shared/ui/useIsNarrow.ts`.
4. `client/src/features/notes/` (de T-104 y T-105).
5. `client/AGENTS.md` y [S-117](../specs/S-117-compact-writing-header.md).

## Archivos y pasos

Archivos previstos: `features/notes/NoteTabs.tsx`, `AllNotesPanel.tsx`, `NotesWorkspace.tsx`, `useKeyboardInset.ts` (nuevo), `editor/NoteToolbar.tsx`, `history/NoteHistoryPage.tsx`, `app/AppShell.tsx`, `NotesWorkspace.mobile.test.tsx`, y los E2E `notes-tabs.spec.ts` y `note-history.spec.ts`.

1. Pruebas rojas de componente con `viewport.ts` del entorno de pruebas a 375 px y un `visualViewport` simulado.
2. Implementar las pestañas compactas, el panel inferior, la barra inferior y el modo teclado.
3. Historial en pantalla completa y borrado.
4. E2E móvil y gate diario; capturas a 375 px comparadas con las maquetas 03 a 07 en el checkpoint; PR. Registrar que SP-06 (Android físico) sigue pendiente del dueño.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-13 diseño del teléfono y modo teclado | Componente con viewport y `visualViewport` simulados | `npx vitest run src/features/notes src/app/AppShell.test.tsx` en client/ | Verde |
| Tipos | Typecheck | `npx tsc -b` en client/ | Exit 0 |
| AC-13 de punta a punta a 375 px | E2E móvil | `STARTER_E2E_PROJECT=starter-e2e-t107 bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone" --project mobile` en la raíz | Verde, cleanup por label |
| Escritorio sin regresiones | E2E desktop de un patrón | `STARTER_E2E_PROJECT=starter-e2e-t107d bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Verde |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

El teclado virtual real no se emula en Playwright: el E2E comprueba el diseño a 375 px y la prueba de componente comprueba el modo teclado. La prueba física queda en SP-06, pendiente del dueño. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Hallazgos de la ronda 1

Frontera reviewer independiente, ronda 1 de 2. Codex desktop (GPT-6, variante y esfuerzo no expuestos), PowerShell, Git/GitHub CLI, Git Bash, Node 24.21.0 y Docker 28.5.1. Impacto revisado en UI e interacción de Notas e Historial y en cobertura E2E de los recorridos móviles. HEAD revisado `d1873889c5a5c84298c3131d03e5321b0f9af193`, base `627c388e148beda64baa81fd4584ea8df85f8877`. [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110).

**CAMBIOS REQUERIDOS.**

B1 (P1) — Las rutas móviles heredadas de E2E se interrumpen al crear la nota. `NoteTabs.tsx` deja de renderizar «Nueva nota» por debajo de 600 px, pero `notes-tabs-helpers.ts:4-9` conserva el camino de escritorio como predeterminado. `editor-ergonomics.spec.ts:205` y `notes-editor.spec.ts:12` llaman a ese helper sin el modo móvil. Hay otras llamadas heredadas al helper y al botón directo en la matriz móvil.

Corrección suficiente: migrar los helpers y consumidores afectados al flujo vigente en su viewport, auditar también las aperturas directas de «Todas las notas» y los selectores de acciones desplazadas. Conservar cada proyecto, las aserciones y los deadlines. Cierre observable: `notes editor:|compact notes: tools` verde en mobile y los recorridos heredados modificados verdes con filtros dirigidos en los proyectos donde aplican.

B2 (P2) — La cabecera con IA desborda a 375 px y recorta «Cuenta». Con el piloto ficticio habilitado, una nota abierta en Personal y Playwright configurado a 375 × 812, «Cuenta» ocupa x=341,125 a x=385,125 y `innerWidth` se expande a 385. El enlace IA sigue visible y permite abrir el selector de proveedor y modelo desde `/ai?space=personal`. El layout `flexShrink: 0` del bloque de controles de `AppShell.tsx:254` deja que la suma de la cabecera exceda el ancho.

Corrección suficiente: ajustar la cabecera móvil para que entren todos sus controles con IA habilitada, preservando los objetivos de 44 px y el acceso a IA, a Cuenta y a las acciones de nota. Cierre observable: prueba móvil de 375 px con IA habilitada y una nota abierta en Personal que compruebe que ningún control queda fuera del ancho configurado, que no hay desborde horizontal y que IA abre el selector de proveedor y modelo.

La revisión inicial dejó la evidencia de las maquetas 03 a 07, los resultados de los filtros dirigidos y la reproducción de ambos hallazgos en `7956ec41edcdbcb747cd7b23ba1edfd280e444f5`.

## Checkpoint vigente

Frontera implementer de corrección en Codex desktop (GPT-6, variante y esfuerzo no expuestos), con PowerShell, Git, GitHub CLI, Git Bash, Node 24.21.0 y Docker. [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110), HEAD inicial `1e1306c10fa557403f446c230d5a483cf476406b`, base `627c388e148beda64baa81fd4584ea8df85f8877`, fuentes y regresiones en `935cfb840b6c500d8df3de58786406c4ac4ecf6e`. El SHA de entrega se obtiene con `git log -1 --format=%H origin/codex/t-107-mobile-notes -- docs/STATUS.md`.

B3 abre la edición del título una vez que cierran el menú y el panel móvil. B4 muestra el ícono de espacio por debajo de 370 px en la cabecera de Notas, conserva el nombre accesible y deja lugar para los controles. Impacto en comportamiento, foco y UI móvil del cliente. API, permisos y modelo de datos fuera del cambio.

| Comando | Resultado |
|---|---|
| `git fetch origin main codex/t-107-mobile-notes` y `gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,headRefOid,baseRefOid` | En sandbox, fetch exit 255 por permisos de `.git/FETCH_HEAD` y `gh` exit 1 por conexión. Con acceso autorizado, ambos exit 0. PR OPEN y HEAD/base iguales a las referencias actualizadas. |
| `git rev-parse HEAD origin/codex/t-107-mobile-notes origin/main`, `git show origin/codex/t-107-mobile-notes:docs/STATUS.md` y `git merge-base --is-ancestor 617b21ba5e2de2582c1c3c46b7b228f252ff1ba3 origin/codex/t-107-mobile-notes` | Exit 0. HEAD y base confirmados y prompt remoto de corrección verificado. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-b34-red-1130 bash scripts/e2e.sh --grep "notes tabs: phone renames\|notes tabs: phone with AI" --project mobile` | Exit 1 antes del arreglo. Tres rojos: foco del título en la nota activa y borde de la cabecera a 320 y 360 px. Verdes: nota inicialmente cerrada y cabecera a 375 px. |
| En `client/`, `npx.cmd vitest run src/features/notes src/app/AppShell.test.tsx --maxWorkers=1` y `npx.cmd tsc -b` | Ambos exit 0. 174 pruebas verdes en 12 archivos y typecheck verde. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-b34-phone-1130 bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone" --project mobile` | Exit 0. Siete verdes. Ambos títulos reciben foco, se guardan en la API y persisten al recargar. Cabecera en Personal con IA, menús y selector verdes a 320, 360 y 375 px. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-b34-editor-1130 bash scripts/e2e.sh --grep "notes editor:\|compact notes: tools" --project mobile` | Exit 0. Dos verdes, editor y retorno de foco al cruzar el breakpoint. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-b34-desk-1130 bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Exit 0. Un verde de escritorio y seis casos exclusivos de teléfono omitidos por proyecto. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-b34-spaces-1130 bash scripts/e2e.sh --grep "notes tabs: desktop lifecycle\|spaces: SP-01\|spaces: SP-03\|spaces: SP-05 autosave" --project mobile` | Exit 0. Cuatro verdes, ciclo de notas y aislamiento de espacios. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-b34-history-1130 bash scripts/e2e.sh --grep "spaces: SP-06\|note history: filter" --project mobile` | Exit 0. Dos verdes, navegación responsive de Espacios e Historial con filtro, comparación y restauración. |
| `node scripts/docs-check.mjs` | Workspace exit 1 por `trailer/CLAUDE.md` preexistente y sin versionar. Exportación aislada de las fuentes de entrega exit 0, 175 Markdown y 103 tareas. |
| `git diff --check`, `git diff --check origin/main` y `bash scripts/verify.sh --policy origin/main` | Exit 0. Clasificación informativa `policy=FULL`, `profile=APPLICATION`. |
| `gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup` | Comprobación de entrega tras el push. El PR registra `verify-required` para el HEAD de STATUS. |

Cada filtro E2E usó su propio proyecto y completó el cleanup. La [aceptación final y el squash corresponden al dueño](../AUTONOMY.md#modo-y-decisiones-vigentes) en una sesión distinta, sobre el SHA exacto con `verify-required` verde y las conversaciones bloqueantes resueltas. T-108 queda pendiente de la confirmación de MERGED con fecha y OID. SP-06 en Android físico, con teclado y zoom nativos, sigue pendiente del dueño. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Evidencia de la segunda revisión

Frontera reviewer independiente, ronda 2 de 2, Codex desktop (GPT-6, variante y esfuerzo no expuestos). PowerShell, Git/GitHub CLI, Git Bash, Node 24.21.0 y Docker 28.5.1. [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110), HEAD de fuentes revisado `3e16c2f056ae00aaf616c5ca037254dcd3048ece`, base publicada `627c388e148beda64baa81fd4584ea8df85f8877`. Impacto revisado en la UI de Notas, Historial y cabecera, en el foco y en los recorridos E2E de aislamiento. El diff de producto es cliente. Las comprobaciones de API usan el stack real con datos ficticios. Evidencia de la implementación y correcciones de la ronda 1 en el checkpoint versionado por `3e16c2f`.

**CAMBIOS REQUERIDOS.** B1 pasó en el menú de la cabecera y en los recorridos heredados exigidos, con una falla en el menú del panel (B3). B2 pasó a 375 px, incluida la apertura de Cuenta y del selector desde IA en Personal. A anchos menores reaparece el recorte (B4). Las capturas 03 a 07 se cotejaron con las maquetas a 375 px. SP-06 en Android físico, con teclado y zoom nativos, sigue pendiente del dueño.

### Hallazgos de la ronda 2

| Hallazgo | Evidencia y causa localizada | Corrección suficiente y condición de cierre |
|---|---|---|
| B3 (P2) · Renombrar la nota activa desde «Todas las notas» no permite editar el título | En mobile a 375 px, con una nota activa, abrir «Todas las notas», elegir «Acciones de Nota para renombrar» y «Renombrar». El panel se cierra, la pestaña mantiene su nombre y `getByRole('textbox', { name: 'Título', exact: true }).toBeFocused()` falla porque el campo ya no está. La misma acción enfoca el título de una nota inicialmente cerrada. [AllNotesPanel](../../client/src/features/notes/AllNotesPanel.tsx#L203) llama a `rename` al cerrar el menú y [NotesWorkspace](../../client/src/features/notes/NotesWorkspace.tsx#L347) cierra el panel en esa misma selección. La ruta de la cabecera ya espera la salida de su menú. | Entregar el foco al título después del cierre y la restauración de foco del menú y el panel. La prueba móvil debe enfocar, editar y guardar el título de la nota activa desde ese menú y conservar el recorrido de nota cerrada. |
| B4 (P2) · Cuenta se recorta en notas angostas con IA habilitada | Con la nota abierta en Personal y el piloto ficticio habilitado, el borde derecho de Cuenta fue 365,125 px a 360 px. `innerWidth` y `documentElement.scrollWidth` fueron 366 px. A 320 px, el borde fue 343,328 px y ambos anchos fueron 343 px. A 375 px la misma prueba pasó. El [grupo de controles](../../client/src/app/AppShell.tsx#L252) conserva `flexShrink: 0` y la suma de anchos mínimos excede el espacio disponible. | Hacer que todos los controles de la cabecera entren a 360 y 320 px con IA en Personal. Comprobar ambos anchos del documento, Cuenta y acciones accesibles, objetivos de al menos 44 × 44 px y el acceso al selector desde IA. Mantener el caso publicado de 375 px. |

| Comando | Resultado |
|---|---|
| `git fetch origin main codex/t-107-mobile-notes`, `gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup`, `git rev-parse`, último commit remoto de STATUS y `git merge-base --is-ancestor b14b4dc17c1727c5f51a0beb095d6919ba8a6d1b origin/codex/t-107-mobile-notes` | Exit 0. OPEN, listo, HEAD igual a la rama remota y al último commit de STATUS, STATUS remoto en `in_review`, base igual a `origin/main` y `verify-required` en SUCCESS. Sin conversaciones de revisión abiertas. |
| En `client/`, `npm.cmd ci --offline --no-audit --no-fund`, `npx.cmd vitest run src/features/notes src/app/AppShell.test.tsx --maxWorkers=1` y `npx.cmd tsc -b` | Exit 0. 174 pruebas en 12 archivos y typecheck verde. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review2-phone bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone" --project mobile` | Exit 0. Tres recorridos verdes. Incluyen la prueba de IA en Personal a 375 px. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review2-editor bash scripts/e2e.sh --grep "notes editor:\|compact notes: tools" --project mobile` | Exit 0. Dos recorridos verdes de editor y retorno de foco. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review2-desk bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Exit 0. Un recorrido verde y los dos casos exclusivos de teléfono omitidos por proyecto. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review2-spaces bash scripts/e2e.sh --grep "notes tabs: desktop lifecycle\|spaces: SP-01\|spaces: SP-03\|spaces: SP-05 autosave" --project mobile` | Exit 0. Cuatro recorridos verdes. Ciclo de notas en móvil y aislamiento en SP-01, SP-03 y SP-05. |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review2-probe bash scripts/e2e.sh --grep "t107 reviewer:\|spaces: SP-06\|note history: filter" --project mobile` | Exit 1. Tres verdes (renombrar nota cerrada, Historial y navegación de Espacios) y dos fallos que reproducen B3 y B4. Los tres casos de diagnóstico propios se agregaron de forma temporal al worktree de revisión. |
| `node scripts/docs-check.mjs` en el worktree aislado, `git diff 627c388 HEAD --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0. Clasificación informativa `policy=FULL`, `profile=APPLICATION`. |

Los filtros usaron namespaces propios y completaron el cleanup del script. La segunda ronda agotó el ciclo ordinario de revisión y elevó B3 y B4 al dueño.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| `9e8cc6f` | La navegación quedaba visible con el teclado simulado y el panel carecía de cierre explícito | Detectar el recorte de `visualViewport`, resumir la navegación y añadir un panel con cierre accesible | Pruebas nuevas rojas en ambos casos antes del cambio y verdes en el gate final |
| `7a0c098` | El helper E2E exigía que las herramientas desplazables entraran simultáneamente. La captura también mostró Cuenta parcialmente recortada | Comprobar cada objetivo tras desplazar su contenedor y compactar la cabecera | Móvil inicial exit 1 en el helper. Móvil final exit 0 con todos los controles de cabecera dentro del viewport |
| `a6d345e` | B1. Los consumidores móviles buscaban el botón de creación de escritorio y algunas acciones del editor anterior | Seleccionar los controles según `matchMedia`, y medir en teléfono cada acción en su cabecera, panel o barra desplazable | Rojo en los dos recorridos heredados, verde en el filtro exacto de editor y herramientas. CA-01 móvil verde con la barra en su ubicación actual |
| `a6d345e` | B2. La cabecera con IA y una nota abierta en Personal llevaba Cuenta a 385,125 px | Compactar la separación entre controles y el padding de Demo en Notas de teléfono | Rojo con la UI de entrada y verde con la corrección, con los objetivos de al menos 44 × 44 px y el selector accesible desde IA |
| `b14b4dc` | B1. El menú móvil devolvía el foco al disparador y cerraba la edición al intentar renombrar | Iniciar la edición del título al terminar la transición del menú | Ciclo heredado rojo al buscar el título y verde con renombrado, reordenación y reapertura de la nota |
| `b14b4dc` | B1. SP-01 y SP-03 consultaban recursos de Diario ya retirados en T-106 | Comprobar el 404 de las rutas retiradas y mantener las comprobaciones de aislamiento con Notas, sus versiones y las colecciones vigentes | Rojo por 404 en la consulta vieja. Revalidación dirigida de SP-01 y SP-03 |
| `935cfb8` | B3. El cierre de «Todas las notas» devolvía el foco mientras se abría la edición del título activo | Pedir el renombrado al terminar la transición de salida del panel | Rojo en nota activa antes del arreglo. Activa y cerrada verdes con foco, guardado y recarga |
| `935cfb8` | B4. La suma de anchos fijos recortaba Cuenta en Personal con IA y una nota abierta | Compactar el selector de espacio en la cabecera estrecha de Notas | Rojo a 320 y 360 px. Verde a 320, 360 y 375 px con objetivos de 44 × 44 px y acceso al selector |

## Prompts de salida

Prompt histórico de las rondas ordinarias, cerradas tras la ronda 2. Para el paso vigente, ver [STATUS](../STATUS.md#prompt-de-la-siguiente-sesión).
```text
Frontera reviewer independiente de T-107 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Teléfono), media/design/notes-tabs/README.md y docs/tasks/T-107-mobile-notes.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: compará con las maquetas 03 a 07 a 375 px, revisá los objetivos de 44 px, el foco del panel inferior, la alternativa al gesto, el modo teclado con visualViewport, la navegación oculta mientras se escribe y que escritorio no cambió. Repetí los componentes y los E2E mobile y desktop con namespaces propios. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-108 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, server/AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (XLSX v5) y docs/tasks/T-108-xlsx-v5.md. PRECONDICIÓN: gh pr view codex/t-107-mobile-notes --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-108-xlsx-v5 desde main, concilia T-107 como done y pasá T-108 a in_progress en el primer commit. Implementá el XLSX v5 sin historial (importa solo v5) y eliminá las tablas y clases del Diario con V12. GATE: diario con E2E «portability:» desktop. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

No está done hasta comprobar el MERGED. El implementer de T-108 la concilia.

## Conciliación

El 2026-11-30, GitHub confirmó el [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110) MERGED a las 16:40:13 UTC con squash `06eb02eed2b5eeb5e12e9aab63408e378d1ad1e7`. El SHA es ancestro de `origin/main` (exit 0).
