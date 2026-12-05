---
id: T-111
status: in_progress
priority: P1
size: S
milestone: M11
spec: S-119
depends_on: [T-110]
branch: codex/t-111-ai-tool-in-toolbar
role: implementer
executor: frontier
pr: null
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

En curso desde el 2026-12-05. Frontera implementer en Claude Code desktop (Opus 5.5, `claude-opus-5-5`), con lectura/edición, terminal, Git y `gh`. Plan [PR #115](https://github.com/MatiasNicolasAcevedo/devnotes/pull/115) MERGED (`gh pr view 115`: `state` MERGED, `mergedAt` 2026-12-05T23:02:30Z, `mergeCommit.oid` `d288f72`). Rama `codex/t-111-ai-tool-in-toolbar` desde `main` `d288f72`.

Impacto: solo UI del cliente (barra del editor de Notas y avisos de IA). Sin cambios de API, permisos ni datos.

Pendiente: rojo del E2E, herramienta en la barra, casos de componente y gate diario.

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
