---
id: T-107
status: changes_requested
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

Frontera reviewer independiente, ronda 1 de 2. Codex desktop (GPT-6, variante y esfuerzo no expuestos), PowerShell, Git/GitHub CLI, Git Bash, Node 24.21.0 y Docker 28.5.1. Impacto revisado en UI e interacción de Notas e Historial y en cobertura E2E de los recorridos móviles. HEAD revisado `d1873889c5a5c84298c3131d03e5321b0f9af193`, base `627c388e148beda64baa81fd4584ea8df85f8877`. [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110).

**CAMBIOS REQUERIDOS.**

B1 (P1) — Las rutas móviles heredadas de E2E se interrumpen al crear la nota. `NoteTabs.tsx` deja de renderizar «Nueva nota» por debajo de 600 px, pero `notes-tabs-helpers.ts:4-9` conserva el camino de escritorio como predeterminado. `editor-ergonomics.spec.ts:205` y `notes-editor.spec.ts:12` llaman a ese helper sin el modo móvil. Hay otras llamadas heredadas al helper y al botón directo en la matriz móvil.

Corrección suficiente: migrar los helpers y consumidores afectados al flujo vigente en su viewport, auditar también las aperturas directas de «Todas las notas» y los selectores de acciones desplazadas. Conservar cada proyecto, las aserciones y los deadlines. Cierre observable: `notes editor:|compact notes: tools` verde en mobile y los recorridos heredados modificados verdes con filtros dirigidos en los proyectos donde aplican.

B2 (P2) — La cabecera con IA desborda a 375 px y recorta «Cuenta». Con el piloto ficticio habilitado, una nota abierta en Personal y Playwright configurado a 375 × 812, «Cuenta» ocupa x=341,125 a x=385,125 y `innerWidth` se expande a 385. El enlace IA sigue visible y permite abrir el selector de proveedor y modelo desde `/ai?space=personal`. El layout `flexShrink: 0` del bloque de controles de `AppShell.tsx:254` deja que la suma de la cabecera exceda el ancho.

Corrección suficiente: ajustar la cabecera móvil para que entren todos sus controles con IA habilitada, preservando los objetivos de 44 px y el acceso a IA, a Cuenta y a las acciones de nota. Cierre observable: prueba móvil de 375 px con IA habilitada y una nota abierta en Personal que compruebe que ningún control queda fuera del ancho configurado, que no hay desborde horizontal y que IA abre el selector de proveedor y modelo.

| Comando | Resultado |
|---|---|
| `git fetch origin main codex/t-107-mobile-notes`, `gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup` y `gh run view 46342987206 --repo MatiasNicolasAcevedo/devnotes --json headSha,status,conclusion` | Exit 0. PR abierto y listo, HEAD alineado con la rama remota y el último cambio de STATUS, base igual a `origin/main`, `verify-required` en SUCCESS para el HEAD revisado |
| `npx.cmd vitest run src/features/notes src/app/AppShell.test.tsx --maxWorkers=1` y `npx.cmd tsc -b` | Exit 0 ambos. 174/174 tests en 12 archivos |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review-m1 bash scripts/e2e.sh --grep "notes tabs: phone\|note history: phone" --project mobile` | Exit 0. Dos casos verdes a 375 px |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review-d1 bash scripts/e2e.sh --grep "notes tabs:" --project desktop` | Exit 0. Un caso verde y el de teléfono omitido por proyecto |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review-extra1 bash scripts/e2e.sh --grep "T107 reviewer:\|notes editor:\|compact notes: tools" --project mobile` | Exit 1. Los dos recorridos heredados y la primera sonda de IA agotaron el plazo |
| `STARTER_E2E_PROJECT=starter-e2e-t107-review-ia2 bash scripts/e2e.sh --grep "T107 reviewer IA independent probe" --project mobile` | Exit 1 por el desborde B2. Pasaron la entrada a IA, la apertura del selector y el ciclo de foco del panel |
| `node scripts/docs-check.mjs`, `git diff origin/main HEAD --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0. Clasificación informativa `policy=FULL`, `profile=APPLICATION` |

Cotejo propio de las maquetas 03 a 07 a 375 px. Verificados la fila deslizable y el contador fijo, herramientas de 44 px, navegación oculta y barra sobre el recorte simulado con `visualViewport`, panel inferior con Escape y Cerrar, foco inicial en Cancelar y detalle de Historial a pantalla completa con devolución de foco. El gesto del tirador se revisó en código. La sonda de IA comprobó siete avances de Tab dentro del panel y el retorno de foco al disparador tras Escape. La misma sonda reprodujo B2. SP-06 (Android físico y zoom nativo) sigue pendiente del dueño. FULL/STARTER: DIFERIDO POR EL DUEÑO.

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
