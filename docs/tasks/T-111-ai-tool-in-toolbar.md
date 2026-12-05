---
id: T-111
status: in_review
priority: P1
size: S
milestone: M11
spec: S-119
depends_on: [T-110]
branch: codex/t-111-ai-tool-in-toolbar
role: implementer
executor: frontier
pr: 116
---
# T-111 · «Consultar con IA» en la barra, sin mover el editor

## Objetivo

Al seleccionar texto en una nota, nada se mueve. «✦ Consultar con IA» deja de aparecer en una fila nueva entre la barra y el área de escritura. Pasa a ser una herramienta fija de la barra del editor, deshabilitada sin selección y habilitada con ella. Sus avisos se superponen y no empujan el editor. Cubre las reglas R1 a R6 de [S-119](../specs/S-119-editor-ergonomics.md#herramienta-de-ia-t-111).

Siguiente tarea: [T-112](T-112-line-cut.md), que queda `ready` al comprobar el MERGED de esta. Al cerrar T-112 la iteración vuelve al dueño para la aceptación.

## Alcance y decisiones resueltas

- **Incluye.** Herramienta `✦`, con nombre accesible y tooltip «Consultar con IA». Va en la barra en línea, después de «Insertar referencia» y antes de «Más herramientas». En el teléfono va en el extremo fijo de la barra acoplada. Los avisos se muestran en un `Snackbar` con `role="status"`. Incluye las pruebas de componente y el E2E de disposición en desktop y mobile.
- **Presencia.** Aparece con el editor editable, `saveAiSource` presente y `ai.options` cargado, igual que hoy pero sin depender de la selección. Selección vacía: `disabled`. Guardando: `loading` y `disabled`, con el mismo tamaño.
- **Acción.** Se conservan sin cambios `onMouseDown` con `preventDefault`, `saveAiSource`, la comparación `editor.state.doc.eq(original)`, `stageExcerpt`, la navegación a `/ai` y los textos de los dos avisos.
- **Aviso.** `Snackbar` de MUI abajo y al centro, `autoHideDuration` de 6000 ms y acción «Cerrar». En menos de 600 px se separa del borde inferior lo suficiente para no tapar la barra acoplada. No se agrega ninguna dependencia nueva.
- **Teléfono.** La barra acoplada (`.note-toolbar-dock`) tiene un extremo fijo. Ahí van la herramienta de IA y, cuando existe, «Ocultar teclado», en ese orden. El degradado `::after` termina donde termina el área desplazable, sin tapar los botones fijos, también con los dos botones.
- **Excluye.** El aviso de pegado inválido, otros avisos de la nota, el corte de línea (T-112), el backend y los vídeos de T-110.

## Leer antes

- [S-119](../specs/S-119-editor-ergonomics.md): reglas R1 a R6, criterios AC-01 a AC-05 y fuera de alcance.
- [client/AGENTS.md](../../client/AGENTS.md).
- [NoteEditor.tsx](../../client/src/features/notes/editor/NoteEditor.tsx), donde se monta hoy `ConsultAiButton`, y [NoteToolbar.tsx](../../client/src/features/notes/editor/NoteToolbar.tsx), con `Tool` y la barra acoplada.
- [ConsultAiButton.tsx](../../client/src/features/ai/ConsultAiButton.tsx) y [noteEditor.css](../../client/src/features/notes/editor/noteEditor.css), reglas de `.note-toolbar-dock`.
- [ai-workspace.spec.ts](../../e2e/tests/ai-workspace.spec.ts): sesión piloto, `selectEditorLine` y el test «previews saved note fragments».

## Archivos y pasos

Archivos previstos:
- `client/src/features/ai/ConsultAiButton.tsx`
- `client/src/features/notes/editor/NoteToolbar.tsx`
- `client/src/features/notes/editor/NoteEditor.tsx`
- `client/src/features/notes/editor/noteEditor.css`
- `client/src/features/notes/editor/NoteEditor.test.tsx`
- `e2e/tests/ai-workspace.spec.ts`

1. **Rojo.** Escribir el E2E «ai workspace: consult tool keeps the editor still», con la nota ficticia creada por API como en el test de fragmentos. Medir con `boundingBox` la barra (`toolbar` «Herramientas del editor»), `.daily-editor-viewport` y la pestaña activa. Luego:
   - herramienta deshabilitada;
   - `selectEditorLine`: habilitada y medidas iguales (±0,5 px);
   - quitar la selección con `End`: deshabilitada y medidas iguales;
   - en el proyecto mobile, comprobar además que la herramienta está completa dentro de `innerWidth`.

   Correrlo en desktop antes del arreglo y registrar el rojo.
2. **Herramienta.** `ConsultAiButton` pasa a ser una herramienta: `IconButton` con el estilo de `Tool`, sin texto visible y con el `Snackbar` de los avisos. `NoteToolbar` recibe una prop nueva, `aiTool?: ReactNode`. La renderiza en línea, después de «Insertar referencia», o en el extremo fijo de la barra acoplada si `docked`. `NoteEditor` pasa la herramienta a la barra y quita el montaje entre la barra y `.daily-editor-viewport`.
3. **CSS del teléfono.** Agrupar el extremo fijo de la barra acoplada y ajustar el degradado a uno o dos botones fijos. Mantener 44 px por botón y la barra sin desbordar a 320, 360 y 375 px.
4. **Componentes y gate.** Agregar los casos de AC-04 y AC-05 en `NoteEditor.test.tsx`, con `AiContext.Provider` y un valor ficticio. Comprobar:
   - la herramienta está en la barra con selección y sin ella;
   - `previousElementSibling` de `.daily-editor-viewport` sigue siendo la barra al seleccionar y al mostrar un aviso (en el teléfono, que no aparece ningún nodo antes del área de escritura);
   - no hay herramienta sin opciones, en solo lectura ni sin `saveAiSource`.

   Correr el gate diario de abajo.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-04 y AC-05: presencia, estado y avisos sin insertar filas | Componente: estructura y estados sin depender de la red | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx` en client/ | Verde, con los casos nuevos y los existentes |
| Tipos, lint y formato del cliente | Estático: el typecheck incluye los tests | `npx tsc -b && npm run lint && npm run format:check` en client/ | Exit 0 y cero warnings |
| AC-01 y AC-03 a 1280 px. Regresión de la barra y del editor | E2E: la disposición real solo se mide en el navegador | `STARTER_E2E_PROJECT=starter-e2e-t111 bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:" --project desktop` en la raíz, Git Bash | Rojo del paso 1 antes del arreglo; después exit 0 y cleanup por label |
| AC-02 a 375 px y cabecera con IA a 320, 360 y 375 px | E2E mobile: la queja principal es en el teléfono | `STARTER_E2E_PROJECT=starter-e2e-t111m bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|notes tabs: phone with AI" --project mobile` en la raíz, Git Bash | Exit 0 y cleanup por label |
| Documentos y diff | Siempre | `node scripts/docs-check.mjs` y `git diff --check origin/main...HEAD` en la raíz | Exit 0 |
| Perfil del diff | Informativo | `bash scripts/verify.sh --policy origin/main` | Anotar el perfil. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| CI | Merge | `verify-required` del HEAD publicado | Verde |

`demo-tour.spec.ts` busca el botón por el mismo nombre accesible. No se corre: es producción de medios, no parte del gate. Si el E2E de un patrón supera el presupuesto, acotar el patrón y registrar la duración.

## Checkpoint vigente

**2026-12-05: listo para revisión en el [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116).** Frontera implementer en Claude Code desktop (Opus 5.5, `claude-opus-5-5`), con Git Bash, Node 24.21.0, Docker 28.5.1 y `gh`. Precondición: `gh pr view 115` devolvió `state` MERGED, `mergedAt` 2026-12-05T23:02:30Z y `mergeCommit.oid` `d288f72`. Rama `codex/t-111-ai-tool-in-toolbar` desde `main` `d288f72`. Commits: `9503808` (inicio), `af46c43` (E2E rojo), `0f25d4a` (herramienta), `458e914` (pruebas del teléfono). Encima solo va el commit documental de este checkpoint.

Impacto: solo UI del cliente, en la barra del editor de Notas y en los avisos de IA. Sin cambios de API, permisos ni datos.

Hecho:
- **Herramienta.** `ConsultAiButton` es un `IconButton` `✦` con nombre y tooltip «Consultar con IA», en `AI_ACCENT` mediante `--note-tool-color`. Se monta con editor editable, `saveAiSource` y `ai.options`. La selección solo la habilita. Al guardar muestra `loading`, con el mismo tamaño. Acción, guardias, `stageExcerpt`, navegación y textos sin cambios.
- **Avisos.** `Snackbar` en un `Portal`, abajo y al centro, con `role="status"`, 6 s y «Cerrar». Un clic fuera no lo cierra. En el teléfono, su `bottom` se calcula desde el borde superior de `.note-toolbar-dock`, más 8 px.
- **Ubicación.** `NoteToolbar` recibe `aiTool`. En línea va después de «Insertar referencia» y antes de «Más herramientas». Con `docked` va en el extremo fijo, antes de «Ocultar teclado». `NoteEditor` ya no monta nada entre la barra y `.daily-editor-viewport`.
- **CSS del teléfono.** Los botones fijos siguen siendo hijos directos de `.note-toolbar-dock`, sin contenedor nuevo, porque `NotesWorkspace.test.tsx` comprueba `hide.parentElement` con el `bottom` del teclado. El degradado `::after` se corre 44 u 88 px según haya uno o dos botones fijos.

| Paso | Comando (directorio) | Exit | Resultado |
|---|---|---|---|
| Rojo desktop, antes del arreglo | `STARTER_E2E_PROJECT=starter-e2e-t111 bash scripts/e2e.sh --grep "ai workspace: consult tool" --project desktop` (raíz, Git Bash, sobre `9503808` más el spec de `af46c43`) | 1 | `toBeDisabled` falla con «element(s) not found» en la línea 309, a los 10 s: sin selección la herramienta no existe. Cleanup por label |
| Componente | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx` (client/) | 0 | 19/19, 8 casos nuevos de AC-04 y AC-05 |
| Componentes vecinos | `npx vitest run src/features/notes/editor/ReferenceInsertion.test.tsx src/features/notes/editor/NoteEditor.test.tsx src/features/notes/NotesWorkspace.test.tsx src/features/ai/AiWorkspace.test.tsx` (client/) | 0 | 44/44 |
| Mutación del aviso en el teléfono | Sin el `bottom` calculado, el caso del teléfono recibe 8 px en vez de 57 px. Restaurado con `git checkout` | 1 → 0 | La prueba detecta el defecto |
| Estático | `npx tsc -b && npm run lint && npm run format:check` (client/) | 0 | Cero warnings |
| E2E desktop | `STARTER_E2E_PROJECT=starter-e2e-t111 bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:" --project desktop` (raíz) | 0 | 217 s. Pasaron 3; `compact notes:` se omite en desktop por diseño. Cleanup por label |
| E2E mobile | `STARTER_E2E_PROJECT=starter-e2e-t111m bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|notes tabs: phone with AI" --project mobile` (raíz) | 0 | 201 s. Pasaron 5, con la cabecera a 320, 360 y 375 px |
| E2E mobile dirigido, barra acoplada | `STARTER_E2E_PROJECT=starter-e2e-t111m bash scripts/e2e.sh --grep "ai workspace: consult tool\|compact notes:\|notes tabs: phone can edit" --project mobile` (raíz, spec de `458e914`) | 0 | 155 s. Pasaron 3: los dos botones fijos con teclado simulado, foco de herramientas y teclado de `notes-tabs` |
| Documentos | `node scripts/docs-check.mjs` en un worktree limpio de HEAD | 0 | En la copia de trabajo falla solo por `trailer/CLAUDE.md`, material local sin versionar que no se toca |
| Diff | `git diff --check origin/main...HEAD` | 0 | Sin errores |
| Perfil | `bash scripts/verify.sh --policy origin/main` | 0 | `FULL` / `APPLICATION`. FULL/STARTER: DIFERIDO POR EL DUEÑO |

Pendiente: `verify-required` del HEAD publicado y la revisión independiente, con la comprobación en el navegador a 1280 y a 375 px. No hubo revisión visual manual en esta sesión: la disposición se acredita con las medidas de los E2E. El tráiler y la demo de T-110 siguen mostrando la ubicación anterior, según S-119.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):

```text
Actuá como frontera reviewer de T-111 en MatiasNicolasAcevedo/devnotes. Sesión nueva, distinta de la autora.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-111-ai-tool-in-toolbar.md, docs/specs/S-119-editor-ergonomics.md y client/AGENTS.md.
PRECONDICIÓN: gh pr view <número del PR registrado en T-111> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,headRefOid,statusCheckRollup muestra OPEN, listo, base main, el HEAD registrado en el checkpoint y verify-required en SUCCESS. Si no se cumple, informar el estado real y entregar el prompt corregido.
ACCIÓN: 1) Revisar el diff contra R1-R6 y AC-01 a AC-05. 2) Repetir el componente de NoteEditor.test.tsx y el E2E desktop de la tarea; agregar el mobile si el diff de CSS lo justifica. 3) Comprobar en el navegador, a 1280 y a 375 px, que seleccionar y quitar la selección no mueve nada. 4) Si aprueba: transición documental a mergeable con el prompt de T-112 en STATUS, esperar CI del nuevo HEAD, squash ligado a ese HEAD y confirmar MERGED con state, mergedAt y mergeCommit.oid. Si no: hallazgos con su condición de cierre.
GATE: diario (dirigidos, E2E filtrado, docs-check). FULL y STARTER están diferidos: no ejecutarlos sin orden expresa del dueño.
SALIDA: veredicto APROBADO con MERGED confirmado, o hallazgos. Terminar con el prompt de la sesión siguiente en STATUS y completo en la respuesta final.
```

Al aprobar y mergear (para la tarea siguiente):

```text
Actuá como frontera implementer de T-112 en MatiasNicolasAcevedo/devnotes. Sesión nueva.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/tasks/T-112-line-cut.md, docs/specs/S-119-editor-ergonomics.md y client/AGENTS.md.
PRECONDICIÓN: gh pr view <número del PR de T-111> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit muestra MERGED, con mergedAt y mergeCommit.oid válidos. Si no se cumple, informar el estado real y entregar el prompt corregido.
ACCIÓN: 1) Crear codex/t-112-line-cut desde main actualizado. 2) Primer commit: conciliar T-111 como done con la respuesta de gh, pasar T-112 a in_progress y actualizar BACKLOG y STATUS. 3) Seguir los pasos de T-112: rojo del E2E «line cut:», función pura lineCut con sus unitarios, extensión en noteExtensions y gate diario. 4) Publicar el PR y registrar SHA y comandos con exit en el checkpoint.
GATE: diario (dirigidos, E2E filtrado, docs-check). FULL y STARTER están diferidos: no ejecutarlos sin orden expresa del dueño.
SALIDA: PR de T-112 abierto con gate diario verde. Terminar con el prompt del reviewer en STATUS y completo en la respuesta final.
```

## Cierre y siguiente tarea

No pasa a done hasta comprobar el MERGED. El implementer de T-112 concilia esta tarea en el primer commit de su rama y la pasa de `draft` a en curso.
