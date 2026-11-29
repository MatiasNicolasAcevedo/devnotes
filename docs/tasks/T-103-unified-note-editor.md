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

2026-11-29 · Frontera reviewer independiente en Codex (GPT-6, esfuerzo no expuesto). **Cambios requeridos, primera revisión** del [PR #106](https://github.com/MatiasNicolasAcevedo/devnotes/pull/106). HEAD revisado `0aa40d4579491ea6cba0ffd941f7294494a03044`, base `727f6ab4b01863b66ee657f4fd9ff3c682f7a227`. La rama remota coincidió con el HEAD. Su padre `c30505223c50bb7f2e352709f3ed92f1e925bb9e` contiene las fuentes probadas por el implementer. La diferencia hasta el HEAD solo toca esta tarea y STATUS. El checkpoint del implementer está en `0aa40d4`.

El orden de la barra coincide con la maqueta 01 y la spec. El menú final, el estado y Copiar nota siguen el alcance de T-103. Las pruebas y capturas propias de 1280 y 375 px verificaron 32 y 44 px, dos filas de herramientas en ancho angosto y un número por bloque e ítem, con un solo número para las líneas SQL. Se revisaron tooltips, estados activos, atajos, reutilización de extensiones y guardado manual. El esquema de listas persistido sigue siendo plano.

### Hallazgo que bloquea el merge

**P1 · Enter convierte párrafos que contienen otros datos en separadores.** En `client/src/features/daily/editor/separator.ts`, `tryConvertToSeparator` omite los átomos al extraer texto y acepta propiedades heredadas del objeto de comandos. Con el cursor al final de un párrafo que contiene una referencia seguida de `---`, Enter sustituye el párrafo y elimina la referencia. Con `constructor` en un párrafo, Enter también reemplaza el texto y produce un ancho inválido para el documento. El defecto del conversor compartido alcanza a Libres al incorporarlo en T-103. Solo deben convertirse los cuatro comandos exactos cuando el párrafo contiene exclusivamente texto sin marcas. Cierra con pruebas negativas para ambos casos y con los cuatro atajos válidos y los comportamientos de Diario conservados.

| Comando | Exit y evidencia |
|---|---|
| `gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup`, `git ls-remote origin refs/heads/codex/t-103-unified-note-editor refs/heads/main` y `git show --format='%H %P' --name-only HEAD` | 0. OPEN, listo, SHA y base coincidentes. La ejecución vigente de `verify-required` pasó. La consulta inicial sin acceso de red salió 1. |
| En client/: `npx vitest run src/features/notes/editor/NoteEditor.test.tsx src/features/free-notes/FreeNotesPage.test.tsx src/features/daily/editor/DailyEditor.test.tsx` y `npx tsc -b` | 0 y 0, 30 pruebas. |
| En client/: `npx vitest run src/features/notes/editor/NoteEditor.reviewer.test.tsx` | 1. Reproducción temporal en el worktree sobre `0aa40d4`: dos negativos rojos y `---` solo verde. Se fijó explícitamente el cursor al final y se comprobó el JSON después de Enter. |
| `STARTER_E2E_PROJECT=starter-e2e-t103-review106 bash scripts/e2e.sh --grep 'notes editor:\|free-notes:' --project desktop` | 1, 6/9. XLSX de títulos y negrita pasó. Listas y código expiraron a los 30 s en `checkFreeNoteRestore` durante `Real provider/JWKS/API readiness`, antes de importar. Pasaron el límite nginx, títulos/selección/recarga y los tres ciclos de vida. El caso del editor nuevo falló en el selector de la vista previa de referencia tras recargar (`notes-editor.spec.ts:64`), aunque la captura al fallo mostraba el texto de la referencia. |
| `STARTER_E2E_PROJECT=starter-e2e-t103-review106-retry bash scripts/e2e.sh --grep 'notes editor:\|free-notes: (lists support\|code blocks)' --project desktop` | 1, 2/3. Pasaron el editor unificado completo, incluida la referencia tras recargar, y la restauración de código. Listas volvió a agotar el plazo de 30 s y quedó sin acreditar. Ambos proyectos completaron cleanup por label propio. |
| `node scripts/docs-check.mjs`, `git diff --check 727f6ab4..HEAD` y `bash scripts/verify.sh --policy origin/main` | 0 en worktree aislado. Perfil informativo `policy=FULL`, `profile=APPLICATION`. |

Pendiente la corrección en el mismo PR y el gate diario de las fuentes corregidas, incluida la restauración XLSX de listas con los plazos y aserciones actuales. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-29 / `f3f94b2` | Dos fallos reproducidos en el checkout limpio de `origin/main`: el menú de cuenta quedaba fuera del proveedor del borrador y una prueba conservaba el antiguo tope de 60.000 puntos. | El proveedor incluye al menú y la prueba verifica 100.000 y 100.001 puntos según T-101. | `FreeNotesPage.test.tsx`, exit 0. |
| 2026-11-29 / `c305052` | En la regresión de títulos, el tooltip interactivo de Negrita interceptaba el clic sobre el texto seleccionado. | Tooltips informativos sin captura de puntero; se mantiene la descripción. | `free-notes: headings preserve selection, lists, code and reload` pasó en la repetición sobre `c305052`. |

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
