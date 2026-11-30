---
id: T-107
status: in_review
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

Frontera implementer de corrección, Codex desktop (GPT-6), PowerShell, Git/GitHub CLI, Git Bash, Node 24.21.0 y Docker 28.5.1. [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110), rama `codex/t-107-mobile-notes`. La base comprobada fue `627c388e148beda64baa81fd4584ea8df85f8877`. La corrección de UI y E2E quedó en `a6d345e3e2263c9e2bc1d13ea67ac2e03e585260` y `b14b4dc17c1727c5f51a0beb095d6919ba8a6d1b`.

- **B1.** La creación de notas y la apertura de «Todas las notas» consultan el breakpoint real de la página. Los consumidores de renombrado, reordenación, borrado y copiado ejercitan el control disponible en su viewport. En teléfono, Renombrar abre el título después de que termina la restauración de foco del menú. Las comprobaciones de geometría recorren los controles desplazables conservando los proyectos y deadlines de los casos existentes.
- **B2.** Menos separación horizontal y menos padding en Demo compactan la cabecera de Notas. La prueba con el piloto ficticio en Personal comprueba a 375 px los objetivos de 44 px, el ancho real, la apertura de Cuenta y las acciones de nota, y el acceso a IA y a «Proveedor y modelo».

| Comando | Resultado |
|---|---|
| `git fetch origin main codex/t-107-mobile-notes` y `gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid` | Exit 0. Abierto y listo. HEAD de entrada `7956ec41edcdbcb747cd7b23ba1edfd280e444f5` igual a la rama remota y al último cambio de STATUS, con `changes_requested`. Base igual a `origin/main` |
| En `client/`, `npx.cmd vitest run src/features/notes src/app/AppShell.test.tsx --maxWorkers=1` y `npx.cmd tsc -b` | Exit 0 ambos, 174/174 en 12 archivos |
| En `client/`, `npx.cmd eslint src/app/AppShell.tsx src/features/demo/DemoLink.tsx` y `npx.cmd prettier --check src/app/AppShell.tsx src/features/demo/DemoLink.tsx` | Exit 0 ambos |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-red bash scripts/e2e.sh --grep "notes tabs: phone with AI\|notes editor:\|compact notes: tools" --project mobile` | Exit 1. Rojo B1 en `notes editor:` y `compact notes: tools`, ambos por timeout en el recorrido heredado |
| Sobre la UI de `7956ec4`, `STARTER_E2E_PROJECT=starter-e2e-t107-fix-ai-baseline bash scripts/e2e.sh --grep "notes tabs: phone with AI" --project mobile` con el test y helper de la corrección | Exit 1. Rojo B2: borde derecho de Cuenta en 385,125 px, frente a 375 px esperados |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-mobile-r2 bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone\|CA-01:" --project mobile` | Exit 0. Cuatro recorridos verdes, incluida la cabecera con IA a 375 px y la numeración con barra inferior |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-tabs-d bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Exit 0. Ciclo de pestañas verde, dos casos de teléfono omitidos por proyecto |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-editor-m2 bash scripts/e2e.sh --grep "notes editor:\|compact notes: tools" --project mobile` | Exit 0. Editor unificado y retorno de foco, dos casos verdes |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-tabs-m bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone" --project mobile` | Exit 0. Tres casos verdes en teléfono |

Consumidores auditados: `notes-tabs`, `note-history`, `notes-editor`, `editor-ergonomics`, `daily-notes`, `free-notes` y `spaces`. Los «Nueva nota» de `voice.spec.ts` abren borradores de Voz. El tour de Demo fija un viewport de 1280 px.

Recorridos heredados de ambos proyectos. Los filtros incluyeron numeración, enlaces, separadores, aislamiento entre cuentas, portapapeles y reflujo, listas, código, restauración XLSX v4, ciclo y conflicto de notas, Historial y Espacios SP-01, SP-03 y SP-05.

```bash
STARTER_E2E_PROJECT=starter-e2e-t107-fix-legacy bash scripts/e2e.sh --grep "notes tabs: desktop lifecycle|note history: filter|multiline clipboard|remove a link only|free-notes: (lists|code blocks|headings|lifecycle|a legacy date)|spaces: SP-01|spaces: SP-03|spaces: SP-05 autosave|CA-0[12356]:|T-020: visible|flexible link:" --project mobile
STARTER_E2E_PROJECT=starter-e2e-t107-fix-desktop bash scripts/e2e.sh --grep "notes tabs:|notes editor:|note history: filter|compact writing header:|multiline clipboard|remove a link only|free-notes: (lists|code blocks|headings|lifecycle|a legacy date)|spaces: SP-01|spaces: SP-03|spaces: SP-05 autosave|CA-0[12356]:|T-020: visible|flexible link:" --project desktop
```

Mobile exit 1, con 18 verdes y cuatro fallos de pruebas dirigidas. Desktop exit 1, con 22 verdes, dos omitidos por proyecto y dos fallos. CA-01 se repitió con éxito en `starter-e2e-t107-fix-mobile-r2`. El cierre del primer grupo detectó que Renombrar devolvía el foco al disparador sobre el campo recién abierto y que SP-01 y SP-03 todavía comprobaban rutas de Diario retiradas en T-106. Los consumos vigentes de Notas, versiones, Voz y Referencias se verifican con sus rutas actuales. Las rutas de Diario se comprueban con 404 según T-106.

| Revalidación después de `b14b4dc` | Resultado |
|---|---|
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-final-m bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone\|notes editor:\|compact notes: tools" --project mobile` | Exit 0. Cinco casos verdes, incluida la cabecera con IA y el acceso a la selección de modelo |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-legacy-m2 bash scripts/e2e.sh --grep "notes tabs: desktop lifecycle\|spaces: SP-01\|spaces: SP-03\|spaces: SP-05 autosave" --project mobile` | Exit 0. Cuatro verdes. Renombrado, reordenación, reapertura y borrado en teléfono. Espacios SP-01, SP-03 y SP-05 |
| `STARTER_E2E_PROJECT=starter-e2e-t107-fix-legacy-d2 bash scripts/e2e.sh --grep "notes tabs:\|spaces: SP-01\|spaces: SP-03\|spaces: SP-05 autosave" --project desktop` | Exit 0. Cuatro verdes, incluidos los tres de Espacios, y dos casos de teléfono omitidos por proyecto |
| Componentes, `npx.cmd tsc -b`, ESLint y Prettier sobre `AppShell.tsx`, `DemoLink.tsx` y `NotesWorkspace.tsx` | Exit 0, 174/174 componentes y las restantes validaciones en verde |
| `node scripts/docs-check.mjs` | Exit 0 en copia aislada del árbol versionado con los documentos candidatos. En el checkout, exit 1 por `trailer/CLAUDE.md`, que ya estaba sin seguimiento al abrir la sesión |
| `git diff --check`, `git diff origin/main HEAD --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0. Clasificación informativa `policy=FULL`, `profile=APPLICATION` |

Los filtros finales limpiaron sus recursos Docker por label exacto. La revisión independiente de ronda 2 y SP-06 (Android físico, teclado real y zoom nativo) quedan pendientes. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| `9e8cc6f` | La navegación quedaba visible con el teclado simulado y el panel carecía de cierre explícito | Detectar el recorte de `visualViewport`, resumir la navegación y añadir un panel con cierre accesible | Pruebas nuevas rojas en ambos casos antes del cambio y verdes en el gate final |
| `7a0c098` | El helper E2E exigía que las herramientas desplazables entraran simultáneamente. La captura también mostró Cuenta parcialmente recortada | Comprobar cada objetivo tras desplazar su contenedor y compactar la cabecera | Móvil inicial exit 1 en el helper. Móvil final exit 0 con todos los controles de cabecera dentro del viewport |
| `a6d345e` | B1. Los consumidores móviles buscaban el botón de creación de escritorio y algunas acciones del editor anterior | Seleccionar los controles según `matchMedia`, y medir en teléfono cada acción en su cabecera, panel o barra desplazable | Rojo en los dos recorridos heredados, verde en el filtro exacto de editor y herramientas. CA-01 móvil verde con la barra en su ubicación actual |
| `a6d345e` | B2. La cabecera con IA y una nota abierta en Personal llevaba Cuenta a 385,125 px | Compactar la separación entre controles y el padding de Demo en Notas de teléfono | Rojo con la UI de entrada y verde con la corrección, con los objetivos de al menos 44 × 44 px y el selector accesible desde IA |
| `b14b4dc` | B1. El menú móvil devolvía el foco al disparador y cerraba la edición al intentar renombrar | Iniciar la edición del título al terminar la transición del menú | Ciclo heredado rojo al buscar el título y verde con renombrado, reordenación y reapertura de la nota |
| `b14b4dc` | B1. SP-01 y SP-03 consultaban recursos de Diario ya retirados en T-106 | Comprobar el 404 de las rutas retiradas y mantener las comprobaciones de aislamiento con Notas, sus versiones y las colecciones vigentes | Rojo por 404 en la consulta vieja. Revalidación dirigida de SP-01 y SP-03 |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-107 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Teléfono), media/design/notes-tabs/README.md y docs/tasks/T-107-mobile-notes.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: compará con las maquetas 03 a 07 a 375 px, revisá los objetivos de 44 px, el foco del panel inferior, la alternativa al gesto, el modo teclado con visualViewport, la navegación oculta mientras se escribe y que escritorio no cambió. Repetí los componentes y los E2E mobile y desktop con namespaces propios. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-108 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, server/AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (XLSX v5) y docs/tasks/T-108-xlsx-v5.md. PRECONDICIÓN: gh pr view codex/t-107-mobile-notes --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-108-xlsx-v5 desde main, concilia T-107 como done y pasá T-108 a in_progress en el primer commit. Implementá el XLSX v5 sin historial (importa solo v5) y eliminá las tablas y clases del Diario con V12. GATE: diario con E2E «portability:» desktop. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

No está done hasta comprobar el MERGED. El implementer de T-108 la concilia.
