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

## Checkpoint vigente

Frontera implementer, Codex desktop (GPT-6, variante y esfuerzo no expuestos), PowerShell, Git/GitHub CLI, Git Bash, Node 24.21.0 y Docker 28.5.1. Impacto de UI e interacción en Notas e Historial para teléfono. Base `627c388e148beda64baa81fd4584ea8df85f8877`, transición `fdf98d1`, código y pruebas hasta `7a0c098a18c81bca67cd470f9eb3ad5fef2200f7`. [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110).

AC-13 implementado. La cabecera móvil reúne el estado de guardado, el botón de versión y las acciones de la nota. En una nota abierta por debajo de 440 px, el acceso de IA sigue en la cabecera y el selector de proveedor y modelo se usa en la pantalla de IA. Las pestañas se desplazan y se resumen al escribir. El panel inferior admite Escape, botón Cerrar y gesto en el tirador. El detalle de Historial ocupa la pantalla, conserva las acciones abajo y devuelve el foco a la versión al volver.

| Comando | Resultado |
|---|---|
| `git fetch origin main`, las dos consultas `gh pr view 109 --repo MatiasNicolasAcevedo/devnotes` y `git merge-base --is-ancestor 627c388e148beda64baa81fd4584ea8df85f8877 origin/main` | Exit 0 con acceso autorizado. GitHub devolvió MERGED, fecha y SHA válidos. T-106 quedó conciliada en el primer commit |
| `npx.cmd vitest run src/features/notes src/app/AppShell.test.tsx --maxWorkers=1` en client/ | Exit 0, 174/174 en 12 archivos. La espera de «Hoy» falló en las dos corridas concurrentes con builds Docker y pasó aislada y en la corrida final. Se conservaron los deadlines |
| `npx.cmd tsc -b` y `npx.cmd eslint <TS/TSX modificados> --max-warnings 0` en client/ | Ambos exit 0. La sonda adicional sobre todo Notas señaló un parámetro sin uso en `history/noteDocumentText.ts`, presente en `origin/main` |
| `STARTER_E2E_PROJECT=starter-e2e-t107-r3 bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone" --project mobile` | Exit 0, 2/2 a 375 px |
| `STARTER_E2E_PROJECT=starter-e2e-t107d-r3 bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Exit 0, 1 caso de escritorio pasó y el caso móvil se omitió por proyecto |
| `node scripts/docs-check.mjs`, `git diff origin/main HEAD --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0. Docs-check en una copia de los archivos versionados, ya que en el checkout el `trailer/CLAUDE.md` local sin seguimiento genera un error. Política informativa `policy=FULL`, `profile=APPLICATION` |

Los E2E usaron API, PostgreSQL y OIDC ficticio del stack real. Las consultas por label exacto de los namespaces finales devolvieron cero contenedores, redes y volúmenes. La CI `verify-required` pasó en el draft inicial. El prompt exige comprobarla en el HEAD de entrega.

Capturas de `e2e/artifacts/starter-e2e-t107-r3/test-results/`, cotejadas a 375 px con las referencias aprobadas.

| Maqueta | Captura y cotejo |
|---|---|
| 03 | `03-nota-abierta-375.png` muestra cabecera de una fila, pestañas con cierre de la activa, contador fijo y herramientas de 44 px sobre cinco destinos |
| 04 | `04-escribiendo-375.png` muestra fila de título, flechas y guardado, navegación inferior oculta y herramientas sobre el recorte simulado con «Ocultar teclado» |
| 05 | `05-todas-las-notas-375.png` muestra el panel inferior con tirador, cierre, buscador y Nueva. El menú de acciones se abre en un popover anclado a la nota |
| 06 | `06-eliminar-375.png` muestra la confirmación destructiva con explicación del cierre de pestaña y el foco inicial en Cancelar |
| 07 | `07-historial-375.png` y `07-historial-detalle-375.png` muestran aviso breve, lista y detalle a pantalla completa con Volver, los dos modos y acciones al pie |

Pendiente de revisión independiente y SP-06 en Android físico con teclado real y zoom nativo. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| `9e8cc6f` | La navegación quedaba visible con el teclado simulado y el panel carecía de cierre explícito | Detectar el recorte de `visualViewport`, resumir la navegación y añadir un panel con cierre accesible | Pruebas nuevas rojas en ambos casos antes del cambio y verdes en el gate final |
| `7a0c098` | El helper E2E exigía que las herramientas desplazables entraran simultáneamente. La captura también mostró Cuenta parcialmente recortada | Comprobar cada objetivo tras desplazar su contenedor y compactar la cabecera | Móvil inicial exit 1 en el helper. Móvil final exit 0 con todos los controles de cabecera dentro del viewport |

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
