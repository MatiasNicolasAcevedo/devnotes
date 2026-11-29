---
id: T-103
status: changes_requested
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-102]
branch: codex/t-103-unified-note-editor
role: implementer
executor: frontier
pr: 106
---
# T-103 · Editor único con barra de íconos, primero en Libres

## Objetivo

Tercera tarea de [S-118](../specs/S-118-notes-tabs.md). Las notas de Libres pasan a escribirse con el editor único: numeración a la izquierda, separadores, enlaces y referencias de Diario, y títulos, negrita, listas y código de Libres, todo desde una barra de íconos compacta. Diario no cambia todavía: T-104 hace el corte. `draft` solo porque espera el MERGED de [T-102](T-102-note-versions-api.md). Siguiente: [T-104](T-104-notes-tabs-cutover.md).

## Alcance y decisiones resueltas

- Contrato visual y de interacción en [S-118 · Editor único](../specs/S-118-notes-tabs.md#editor-único-t-103) y en la [maqueta 01](../../media/design/notes-tabs/01-a-escritorio-notas.png) (barra debajo de las pestañas).
- Carpeta nueva `client/src/features/notes/editor/`:
  - `NoteEditor.tsx` parte de `DailyEditor` (viewport, numeración, pegado con límites, enlace con `LinkDialog` y `normalizeLinkHref`, referencias, `readOnly`, `saveAiSource`, `extraTools` y `fillHeight`) y suma las extensiones de Libres (`freeNoteFormatting`, `freeNoteLists`, `freeNoteCodeBlock`).
  - `NoteToolbar.tsx` tiene los botones en el orden de S-118.
  - `noteExtensions.ts` reúne las extensiones.
  - `noteEditor.css` extiende el contador de `dailyEditor.css` a títulos, ítems de lista (también anidados) y bloques de código.
- Los íconos son SVG de trazo en `client/src/shared/ui/icons.tsx`, con los mismos dibujos de la maqueta. Sin dependencias nuevas.
- `FreeNotesPage` usa `NoteEditor` en lugar del editor de `FreeNoteEditor`. Conserva el título y el guardado manual de Libres hasta T-104. Los menús «Formato», «Lista» y «Herramientas» de Libres se reemplazan por la barra.
- `DailyNotesPage` no cambia. La extracción no altera el comportamiento de Diario: sus pruebas siguen verdes.
- «Guardar versión» todavía no aparece en Libres (llega en T-104). El lugar de la derecha muestra el estado y Copiar nota.
- Fuera: pestañas, rutas, autosave de Libres y teléfono más allá de que la barra pase a una segunda línea.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md), «Editor único», y la [referencia visual](../../media/design/notes-tabs/README.md).
2. `client/src/features/daily/editor/DailyEditor.tsx` y `dailyEditor.css`.
3. `client/src/features/free-notes/FreeNoteEditor.tsx`, `freeNoteFormatting.ts`, `freeNoteLists.ts` y `freeNoteCodeBlock.ts`.
4. `client/AGENTS.md`.
5. `e2e/tests/free-notes.spec.ts` y `e2e/tests/daily-notes.spec.ts` (CA-01 a CA-03), para mantener sus regresiones.

## Archivos y pasos

Archivos previstos: `features/notes/editor/NoteEditor.tsx`, `NoteToolbar.tsx`, `noteExtensions.ts`, `noteEditor.css` y `NoteEditor.test.tsx`; `features/free-notes/FreeNotesPage.tsx` y `FreeNoteEditor.tsx`; `shared/ui/icons.tsx`; y `e2e/tests/notes-editor.spec.ts` (nuevo).

1. Prueba de componente roja: numeración por bloque e ítem, `aria-pressed` y atajos (Ctrl+Alt+0–3, Ctrl+B, Ctrl+K), selector de lenguaje dentro del código, separador e inserción de referencia.
2. Construir `NoteEditor` y `NoteToolbar` reutilizando las extensiones existentes sin copiarlas.
3. Conectar en `FreeNotesPage` y adaptar las pruebas de Libres a la barra nueva (mismas aserciones de contenido, selectores nuevos).
4. E2E nuevo, gate diario y PR. Capturas de escritorio de 1280 px y de 375 px en el checkpoint, comparadas con la maqueta 01.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-07 barra, atajos y numeración | Componente con providers reales | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx src/features/free-notes/FreeNotesPage.test.tsx` en client/ | Verde |
| Diario sin regresiones | Componente existente | `npx vitest run src/features/daily/editor/DailyEditor.test.tsx` en client/ | Verde |
| Tipos | Typecheck | `npx tsc -b` en client/ | Exit 0 |
| AC-07 de punta a punta: escribir en Libres con separador, enlace, H2, lista, casillas y código; recargar | E2E contra API real, porque cruza el documento del servidor de T-101 | `STARTER_E2E_PROJECT=starter-e2e-t103 bash scripts/e2e.sh --grep "notes editor:\|free-notes:" --project desktop` en la raíz | Verde, cleanup por label |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Checkpoint vigente

2026-11-29 · Frontera, decisión de cierre en Codex (GPT-6, esfuerzo no expuesto). **Se autoriza una única corrección excepcional en el [PR #106](https://github.com/MatiasNicolasAcevedo/devnotes/pull/106)**, limitada a los dos pendientes de la segunda revisión. Una sesión nueva de frontera implementer corrige y publica en la rama actual. Una sesión nueva de frontera reviewer independiente de la implementación valida ambos pendientes, repite el gate dirigido sobre el HEAD/base publicados y queda a cargo del squash y la confirmación de `MERGED` si se cumple AUTONOMY. Si la validación falla, vuelve a frontera o al dueño con evidencia. T-103 sigue en `changes_requested` y T-104 sigue pendiente.

| Pendiente | Evidencia y condición de cierre |
|---|---|
| Copiar una nota con una referencia | La prueba temporal del segundo reviewer capturó `writeText('')` y el aviso «Copiado» con una referencia visible como único contenido. Copiar el título como `@Título` y usar `[Referencia no disponible]` si no se puede resolver. Conservar una prueba de componente roja antes y verde después, y verificar el reemplazo. |
| E2E de Libres | El filtro desktop pasó 8/9. La vista previa tras recargar agotó 10 s aunque apareció en la captura de accesibilidad. El caso aislado agotó 30 s en el campo URL tras Ctrl+K. El nombre accesible de la vista previa depende de la consulta del título en `ReferenceView`. El E2E de Diario ya sincroniza la selección antes de Ctrl+K. Son pistas de diagnóstico. Registrar la causa de cada vencimiento y acreditar el filtro completo con las aserciones, plazos y reintentos vigentes. |

| Comando | Exit y evidencia |
|---|---|
| `gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup,mergedAt,mergeCommit,url` | 1 en la primera consulta por conectividad en el sandbox. 0 en la consulta con red autorizada. PR OPEN y listo, `verify-required` SUCCESS en `cf2fcf4a0ef34738f0f288fce6672bbe5931973c`, base `727f6ab4b01863b66ee657f4fd9ff3c682f7a227`. |
| `gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json title,reviewDecision,reviews,comments,headRefName,baseRefName` y `git ls-remote origin refs/heads/codex/t-103-unified-note-editor refs/heads/main` | 0 y 0. Las ramas publicadas coinciden con HEAD y base. El PR contiene los dos veredictos de cambios requeridos. |
| `git show -s --format='%H %P' HEAD` y `git diff-tree --no-commit-id --name-only -r HEAD` | 0 y 0. Padre `f1a80d804457aca4ab48554627624012d13fe803`. El delta solo incluye esta tarea y STATUS. La evidencia completa de segunda revisión y cleanup queda en `cf2fcf4`. |
| `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Docs-check exit 1 en el checkout por `trailer/CLAUDE.md` sin seguimiento y exit 0 en un worktree aislado con los documentos de esta sesión. Diff-check exit 0. Git Bash falló con `0xC0000022` en el sandbox y salió 0 con ejecución autorizada: `policy=FULL`, `profile=APPLICATION`, solo informativo. |

Impacto de esta sesión: documental y de coordinación. El portapapeles y el E2E quedan pendientes de implementación y validación. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-29 / `f3f94b2` | Dos fallos reproducidos en el checkout limpio de `origin/main`: el menú de cuenta quedaba fuera del proveedor del borrador y una prueba conservaba el antiguo tope de 60.000 puntos. | El proveedor incluye al menú y la prueba verifica 100.000 y 100.001 puntos según T-101. | `FreeNotesPage.test.tsx`, exit 0. |
| 2026-11-29 / `c305052` | En la regresión de títulos, el tooltip interactivo de Negrita interceptaba el clic sobre el texto seleccionado. | Tooltips informativos sin captura de puntero; se mantiene la descripción. | `free-notes: headings preserve selection, lists, code and reload` pasó en la repetición sobre `c305052`. |
| 2026-11-29 / `9b25d2d` | Enter descartaba la referencia al extraer el texto y admitía `constructor` por herencia del objeto de comandos. | Exigir un único nodo de texto sin marcas y consultar los cuatro comandos en un `Map`. | Dos rojos antes del arreglo y 55 pruebas verdes después, con los cuatro anchos. |
| 2026-11-29 / `b082522` | La segunda identidad reiniciaba OIDC/backend durante el plazo de la prueba. El vencimiento registrado en primera revisión ocurrió en readiness, antes de importar. | Configurar OIDC interactivo en el fixture y conservar las claves entre los dos inicios de sesión. | Listas bajó de 27,048 s a 7,414 s en el E2E de cierre. Las tres restauraciones conservaron plazos, reintentos y aserciones. |
| 2026-11-29 / `ebfe165` | En una corrida, la copia parcial de listas produjo «Preparar» sin una casilla HTML después de `Shift+End`. | Esperar el evento `selectionchange` para el texto seleccionado antes de `Control+c`. | E2E de cierre, exit 0. La selección parcial conservó la casilla marcada y el texto. |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-103 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Editor único), media/design/notes-tabs/README.md y docs/tasks/T-103-unified-note-editor.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: compará la barra con la maqueta 01 (orden, íconos, tamaños de 32 y 44 px, tooltips, aria-pressed y atajos), comprobá la numeración en títulos, ítems y código, que Diario no cambió y que no se duplicaron extensiones. Repetí el componente y el E2E «notes editor:|free-notes:» desktop con un namespace propio. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-104 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, client/AGENTS.md, server/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Rutas, Barra superior, Pestañas, Estados comunes), media/design/notes-tabs/README.md y docs/tasks/T-104-notes-tabs-cutover.md. PRECONDICIÓN: gh pr view codex/t-103-unified-note-editor --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-104-notes-tabs-cutover desde main, concilia T-103 como done y pasá T-104 a in_progress en el primer commit. Implementá el espacio de pestañas, las redirecciones, el autosave y Guardar versión, sin migrar datos del Diario. GATE: diario con E2E «notes tabs:» desktop y un caso mobile. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

No está done hasta comprobar el MERGED. El implementer de T-104 la concilia.
