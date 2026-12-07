---
id: T-111
status: done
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
| R5, H2: cambio del teclado con el aviso abierto | E2E mobile a 375 × 812 con OIDC local y nota ficticia | `STARTER_E2E_PROJECT=starter-e2e-t111h2-red-1207 bash scripts/e2e.sh --grep "ai workspace: consult tool notice follows the mobile keyboard" --project mobile` sobre `e36be67` con el nuevo spec. Repetir con el arreglo en el filtro mobile de arriba | Rojo en `e36be67` y verde con el arreglo. El mismo aviso queda por encima de la barra al pasar de 260 a 300 px, el centro de «Párrafo» recibe el toque y «Cerrar» oculta el aviso |
| Documentos y diff | Siempre | `node scripts/docs-check.mjs` y `git diff --check origin/main...HEAD` en la raíz | Exit 0 |
| Perfil del diff | Informativo | `bash scripts/verify.sh --policy origin/main` | Anotar el perfil. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| CI | Merge | `verify-required` del HEAD publicado | Verde |

`demo-tour.spec.ts` busca el botón por el mismo nombre accesible. No se corre: es producción de medios, no parte del gate. Si el E2E de un patrón supera el presupuesto, acotar el patrón y registrar la duración.

## Checkpoint vigente

**2026-12-07 · Aceptación del dueño.** Sesión distinta de la implementación excepcional, en Codex desktop (GPT-6, variante y esfuerzo no expuestos), con PowerShell, Git y GitHub CLI.

H2 aceptado según R5. A 375 × 812, la regresión verifica que el mismo aviso sigue abierto y por encima de la barra con el teclado simulado de 260 a 300 px. El centro de «Párrafo» recibe el toque y «Cerrar» oculta el aviso. El cierre automático a los 6 s se conserva. H1 sigue cerrado. [Evidencia de la corrección](#evidencia-de-la-corrección-excepcional-de-h2) · [Segunda revisión](#evidencia-de-la-segunda-revisión)

| Verificación | Comando | Exit | Resultado |
|---|---|---|---|
| PR, referencias y CI de entrega | `gh pr view 116 --repo MatiasNicolasAcevedo/devnotes`, `git ls-remote origin refs/heads/codex/t-111-ai-tool-in-toolbar refs/heads/main`, `gh run view 47865736006 --repo MatiasNicolasAcevedo/devnotes` | 0 / 0 / 0 | PR abierto, listo y `CLEAN`. HEAD `2eee5730de529c85f3d04e34f1eaf6aed996e84b`, base `main` `d288f72f9802b5e8c548532897a7f2257443512f` y `verify-required` en `SUCCESS` |
| Alcance | `git merge-base --is-ancestor d6c03eb17b3ee1eb645d8f373e05770fe74f2081 2eee5730de529c85f3d04e34f1eaf6aed996e84b`, `git diff --name-status d6c03eb..2eee573` y `git diff --check d6c03eb..2eee573` | 0 / 0 / 0 | Solo documentación desde las fuentes probadas de `d6c03eb`; esta transición también es documental |
| Conversaciones | `gh api graphql` para `reviewThreads` y `gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json comments,reviews` | 0 / 0 | Cero hilos de revisión. Los hallazgos de las rondas se cierran con la evidencia de H1 y H2 |
| Gate diario registrado | Comandos y salidas de la [corrección de H2](#evidencia-de-la-corrección-excepcional-de-h2) | 0 en las pruebas de entrega | 19 de componente, tipos, lint y formato, 6 E2E móvil, 5 desktop, docs-check del árbol publicado y diff |

El [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116) quedó `MERGED`. [Consulta de conciliación y siguiente tarea](#cierre-y-siguiente-tarea). FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Evidencia de la corrección excepcional de H2

**2026-12-07 · Corrección excepcional de H2.** Frontera implementer en Codex desktop (GPT-6, variante y esfuerzo no expuestos), con PowerShell, Git, GitHub CLI, Git Bash, Node 24.21.0 y Docker Linux. El dueño autorizó aplicar el arreglo en esta sesión y se reservó la aceptación y el squash en una sesión distinta. [Decisión vigente](../AUTONOMY.md#modo-y-decisiones-vigentes)

El [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116) partió OPEN, listo, con HEAD `17cd743c4f39c01e5c7c3ed73aaf3f4cc9b3be2a` y base `main` `d288f72f9802b5e8c548532897a7f2257443512f`. `17cd743` solo agrega el registro de la revisión a `e36be67`. Las fuentes y la regresión de la corrección están en `d6c03eb17b3ee1eb645d8f373e05770fe74f2081`. El HEAD de entrega es el último commit de `docs/STATUS.md` en `origin/codex/t-111-ai-tool-in-toolbar`.

El `Snackbar` vuelve a medir la barra cuando cambia el `keyboardInset` que usa el acople. Conserva el mismo aviso abierto, el margen de 8 px, los textos, el cierre automático a los 6 s y la acción «Cerrar». Impacto en comportamiento y posición del aviso en la UI móvil del cliente; sin cambios de API, permisos ni datos. [H1 se cerró en la segunda revisión](#evidencia-de-la-segunda-revisión).

| Verificación | Comando | Exit | Resultado |
|---|---|---|---|
| PR y referencias | `gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,baseRefOid,headRefOid,statusCheckRollup` y `git ls-remote origin refs/heads/codex/t-111-ai-tool-in-toolbar refs/heads/main` | 0 / 0 | HEAD y base iniciales coinciden. La consulta GraphQL de `reviewThreads` devolvió cero conversaciones |
| Rojo de H2 | `STARTER_E2E_PROJECT=starter-e2e-t111h2-red-1207 bash scripts/e2e.sh --grep "ai workspace: consult tool notice follows the mobile keyboard" --project mobile` sobre `e36be67` con el nuevo spec | 1 | Al pasar de 260 a 300 px, el aviso sigue con borde inferior en `y=495` y el dock sube a `y=463`. El centro de «Párrafo» deja de recibir el toque. Se retiró el worktree temporal luego del cleanup |
| Componente y estáticos | En `client/`, `npx.cmd --no-install vitest run src/features/notes/editor/NoteEditor.test.tsx`, `npx.cmd --no-install tsc -b`, `npm.cmd run lint` y `npm.cmd run format:check` | 0 / 0 / 0 / 0 | 19 pruebas verdes, tipos correctos, cero warnings y formato conforme |
| E2E móvil | `STARTER_E2E_PROJECT=starter-e2e-t111h2-mobile-1207 bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|notes tabs: phone with AI" --project mobile` | 0 | 6 verdes, incluida la regresión H2. El aviso sigue abierto, queda por encima de la barra, «Párrafo» recibe el toque y «Cerrar» oculta el aviso. Una omisión prevista de escritorio |
| E2E escritorio | `STARTER_E2E_PROJECT=starter-e2e-t111h2-desktop-1207 bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:\|compact layout: first line" --project desktop` | 0 | 5 verdes, incluidos H1, la primera línea y el caso de `ABC-1279` tras recargar. Dos omisiones previstas de móvil |
| Documentos y diff | `node scripts/docs-check.mjs` en el checkout y en una exportación del árbol de entrega, `git diff --check origin/main...HEAD` | 1 / 0 / 0 | El checkout incluye `trailer/CLAUDE.md`, un archivo local preexistente y no versionado. La validación del árbol de entrega pasó |
| Perfil | `bash scripts/verify.sh --policy origin/main` | 0 | `FULL` / `APPLICATION`, clasificación informativa |

Los tres proyectos Compose quedaron sin contenedores, redes ni volúmenes bajo sus etiquetas. El cierre corresponde al dueño sobre el HEAD publicado y su `verify-required` verde. T-112 queda pendiente hasta confirmar `MERGED` con fecha y OID. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Evidencia de la segunda revisión

**2026-12-07 · Revisión independiente, ronda 2 de 2. CAMBIOS REQUERIDOS.** Frontera reviewer en Codex desktop (GPT-6), en sesión distinta de la autora. PowerShell, Git Bash, Node 24.21.0, Docker 28.5.1, `gh` 2.96.0 y Edge 158.0.4370.61. Impacto en el comportamiento y la disposición de la UI del cliente. Sin cambios de API, permisos ni datos.

HEAD revisado `e36be67bf5b081000ad8fef89ca5eea0b9ee2100`, base publicada `main` `d288f72f9802b5e8c548532897a7f2257443512f`. `gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,baseRefOid,headRefOid,statusCheckRollup` y `git ls-remote origin refs/heads/codex/t-111-ai-tool-in-toolbar refs/heads/main` devolvieron exit 0 y coincidieron. PR OPEN, listo, con `verify-required` SUCCESS en el HEAD de entrega. `git fetch origin codex/t-111-ai-tool-in-toolbar` y `git rev-parse FETCH_HEAD "FETCH_HEAD^"` devolvieron exit 0, el mismo HEAD y el padre `0a8169646a54b8df885cb6b31470be0fd669f53c`.

H1 queda cerrado. El caso de Chromium con sesión piloto confirma una sola fila en los anchos de la primera revisión y el límite de 110 px para la primera línea a 768 × 559. AC-01 y AC-02 se confirmaron en Edge con una nota ficticia y selección por teclado. El delta máximo de posición y tamaño de la barra, el área de escritura, la pestaña activa y el acople móvil fue 0 px a 1280 × 800 y a 375 × 812. El botón pasó de deshabilitado a habilitado y volvió a deshabilitarse. El recorrido de la vista previa exacta cubre AC-03. Los 19 casos de componente cubren AC-04 y AC-05, incluidos los avisos sin insertar filas y las condiciones de presencia. R5 falla cuando cambia la altura del teclado con un aviso visible.

| ID | Evidencia y causa | Corrección suficiente y condición de cierre |
|---|---|---|
| H2 · El aviso de IA tapa la barra al cambiar el teclado | Edge a 375 × 812 con OIDC local y nota ficticia. Con el teclado simulado a 260 px, poner el navegador offline, editar, seleccionar y pulsar «Consultar con IA». El guardado falla y el Snackbar se abre: borde inferior `y=495`, barra `y=503`. Sin cerrar el aviso, aumentar a 300 px con un `resize` de `visualViewport`. La barra sube a `y=463`, el aviso conserva `y=495`, cubre 32 px de la barra y recibe el hit test en el centro de «Párrafo». `show()` en [ConsultAiButton.tsx](../../client/src/features/ai/ConsultAiButton.tsx) mide y guarda `bottom` una sola vez. La barra sigue el `keyboardInset` en cada cambio. | Mantener la posición del aviso vinculada al acople mientras el aviso esté visible. Agregar una regresión que falle en `e36be67` y pase tras el arreglo. En el mismo aviso abierto, al pasar de 260 a 300 px a 375 px de ancho, el borde inferior del Snackbar debe quedar por encima de la barra sin intersección y «Párrafo» debe seguir alcanzable. Conservar el cierre a los 6 s o mediante «Cerrar» y el gate de la tarea. |

| Paso | Comando | Exit | Resultado |
|---|---|---|---|
| Componente | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx` (client/) | 0 | 19/19 |
| Estático | `npx tsc -b`, `npm run lint` y `npm run format:check` (client/) | 0 / 0 / 0 | Sin warnings de lint |
| E2E desktop | `STARTER_E2E_PROJECT=starter-e2e-t111r2-d-01a2512f bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:\|compact layout: first line" --project desktop` | 1 | Cuatro verdes, incluido H1. «notes editor: formats, numbers and reloads a unified free note» agotó 10 s al buscar el enlace ABC-1279 después de recargar. Una omisión prevista y cleanup por label. |
| E2E desktop, repetición | `STARTER_E2E_PROJECT=starter-e2e-t111r2-dr-01a2512f bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:\|compact layout: first line" --project desktop` | 0 | Cinco verdes, incluido el caso de recarga. Una omisión prevista y cleanup por label |
| E2E mobile | `STARTER_E2E_PROJECT=starter-e2e-t111r2-m-01a2512f bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|notes tabs: phone with AI\|compact notes:\|notes tabs: phone can edit" --project mobile` | 0 | Siete verdes, incluida la disposición a 375 px, el acople con teclado simulado, y la cabecera a 320, 360 y 375 px. Una omisión prevista y cleanup por label |
| Edge | `bash scripts/dev-auth.sh nginx starter-dev-auth-t111r2-01a2512f session`, `rebuild` con el piloto ficticio y `stop`; comprobación por teclado y medición en Edge | 0 para el harness; 1 para la aserción de R5 | Delta de 0 px al seleccionar y quitar selección en ambos tamaños. En el primer intento, `Shift+Home` en el viewport de 375 px solo seleccionó el último renglón visual. La repetición usó `Control+Home` y `Control+Shift+End` para abarcar el párrafo lógico. H2 se reprodujo simulando el cambio del teclado. Cleanup por label |
| Documentos y diff | `node scripts/docs-check.mjs` y `git diff --check d288f72...HEAD` en el worktree aislado | 0 / 0 | 183 Markdown, 107 tareas, HANDOFF 22/22 |
| Perfil | `bash scripts/verify.sh --policy origin/main` | 0 | `FULL` / `APPLICATION`. FULL/STARTER: DIFERIDO POR EL DUEÑO |

La segunda ronda agotó el ciclo ordinario de revisión y elevó H2 al dueño.

## Evidencia de la corrección de H1

**2026-12-07 · Corrección de H1, ronda 1 de 2.** Frontera implementer en Codex desktop (GPT-6), con PowerShell, Git Bash, Node 24.21.0, Docker 28.5.1 y `gh` 2.96.0. `gh pr view 116 --repo MatiasNicolasAcevedo/devnotes` y `git ls-remote origin` devolvieron exit 0. El [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116) estaba OPEN, listo, en `ec410643938717a208de8e40f7b4ec74c28d4259`, hijo directo de `433f408`, sobre `main` `d288f72f9802b5e8c548532897a7f2257443512f`.

Impacto en la UI del cliente. El CSS reduce márgenes y espacios entre grupos en los tramos del hallazgo y oculta el divisor entre 600 y 639,98 px. Conserva los tamaños de 32/44 px, el orden y la presencia de los controles. API, permisos y datos sin cambios. El E2E se agregó en `074a6e7e756a257dc0e6231348177c1623de8534`. Candidato técnico `0a8169646a54b8df885cb6b31470be0fd669f53c`. El HEAD de entrega es el commit documental inmediatamente posterior.

**H1 corregido.** Con la sesión piloto, a 600, 608, 624, 632, 767, 768, 792, 800 y 1280 px con puntero fino, la altura de la barra coincide con la de 1280 px, y «Consultar con IA», «Más herramientas» y «Copiar nota» quedan en la fila de «Párrafo», dentro de 0,5 px. Con `hasTouch: true`, la altura a 936, 960 y 983 px coincide con la de 1280 px táctil dentro de 0,5 px. A 768 × 559, la primera línea cumple `lineTop - tabsHeight ≤ 110 px`.

| Paso | Comando | Exit | Resultado |
|---|---|---|---|
| Rojo de H1 | `STARTER_E2E_PROJECT=starter-e2e-t111h1-red-01a2511f bash scripts/e2e.sh --grep "ai workspace: consult tool keeps the inline toolbar on one row" --project desktop` en un worktree de `433f408` con el nuevo spec | 1 | Puntero fino, 79 px a 600/608/624 y 85,5 px a 768/792 frente a 47 px a 1280. «Copiar nota» baja de fila. Táctil, 105 px a 936/960 frente a 59 px a 1280. A 768 × 559, primera línea a 143,5 px frente al límite de 110. Cleanup por label |
| Componente | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx` (client/) | 0 | 19/19 |
| Estático | `npx tsc -b`, `npm run lint` y `npm run format:check` (client/) | 0 / 0 / 0 | Sin warnings de lint |
| E2E desktop | `STARTER_E2E_PROJECT=starter-e2e-t111h1-desktop-01a2511f bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:\|compact layout: first line" --project desktop` | 0 | 5 verdes, incluido H1 y la primera línea. `compact notes:` se omite en este proyecto por diseño. 311 s y cleanup por label |
| E2E mobile | `STARTER_E2E_PROJECT=starter-e2e-t111h1-mobile-01a2511f bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|notes tabs: phone with AI\|compact notes:\|notes tabs: phone can edit" --project mobile` | 0 | 7 verdes, incluida la barra acoplada y la cabecera a 320, 360 y 375 px. El nuevo caso de barra en línea se omite por diseño. 344,4 s y cleanup por label |
| Documentos y diff | `node scripts/docs-check.mjs` en worktree limpio del SHA técnico y `git diff --check origin/main...HEAD` | 0 / 0 | 183 Markdown, 107 tareas, HANDOFF 22/22 |
| Perfil | `bash scripts/verify.sh --policy origin/main` | 0 | `FULL` / `APPLICATION`. FULL/STARTER: DIFERIDO POR EL DUEÑO |

## Revisión independiente · ronda 1

**Revisión independiente, ronda 1 de 2, 2026-12-05: CAMBIOS REQUERIDOS.** Frontera reviewer en Claude Code desktop (Opus 5.5, `claude-opus-5-5`), sesión distinta de la autora. Git Bash, Node 24.21.0, Docker 28.5.1, `gh` 2.96.0 y Edge 158 vía Playwright. HEAD revisado `433f408a8340defebb3dca4100b70b1c20fe7614`, base `main` `d288f72f9802b5e8c548532897a7f2257443512f`. `gh pr view 116` y `git ls-remote origin` devolvieron exit 0 y el mismo HEAD. [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116): OPEN, no draft, `verify-required` en SUCCESS sobre ese HEAD; una corrida previa del mismo SHA quedó cancelada por concurrencia. Impacto revisado: solo UI del cliente, sin API, permisos ni datos.

R1 a R6 y AC-01 a AC-05 se cumplen en el código y en las pruebas. La herramienta queda en la barra con selección y sin ella. Seleccionar o quitar la selección no mueve la barra, el área de escritura ni la pestaña: 0 px de diferencia a 1280 y a 375 px, con capturas en Edge. Los avisos van en un `Snackbar` portado al `body`. La acción y sus guardias no cambian.

Hallazgo (lista cerrada):

| ID | Evidencia | Corrección suficiente | Condición de cierre observable |
|---|---|---|---|
| H1 · La herramienta fija parte la barra en línea en dos filas | Edge sobre el harness efímero `dev-auth` con IA activada para la identidad ficticia. Barrido de 600 a 1280 px cada 8 px. Con puntero fino, `main` mide una fila (47 px) en todo el rango. La PR mide dos filas en 600–624 px (79 px) y en 768–792 px (86 px): «Guardado», «Copiar nota» y «Guardar versión» bajan a otra fila. Con puntero táctil, `main` vuelve a una fila desde 936 px y la PR recién desde 984 px (59 → 105 px en 936–976). A 768×559 con IA, la primera línea queda 143,5 px debajo de las pestañas; el límite de densidad de [T-081](T-081-compact-daily-notes.md) en `editor-ergonomics.spec.ts` es 110, y a 800 px da 105. El test de densidad no lo detecta porque su identidad no tiene IA. 768 px es media pantalla de un monitor de 1536 px CSS | Solo CSS en `noteEditor.css`, sin cambiar el tamaño (32/44 px), el orden ni la presencia de las herramientas. Verificado por el reviewer inyectando estas reglas después de las existentes: `@media (min-width: 600px) and (max-width: 799.98px), (pointer: coarse) and (min-width: 600px) and (max-width: 983.98px) { .note-toolbar { gap: 0; padding-inline: 4px } .note-toolbar-actions { gap: 2px } }` y `@media (min-width: 600px) and (max-width: 639.98px) { .note-toolbar { padding-inline: 2px } .note-toolbar-actions { gap: 0 } .note-toolbar-divider { display: none } }`. Con ellas, el puntero fino mide 47 px en todo 600–1280 y el táctil coincide con `main`. Vale otra regla equivalente que cumpla la condición | E2E desktop nuevo en `ai-workspace.spec.ts`, «ai workspace: consult tool keeps the inline toolbar on one row», con la sesión piloto. Rojo sobre `433f408` antes del CSS. Después, con puntero fino a 600, 608, 624, 632, 767, 768, 792, 800 y 1280 px: la barra mide lo mismo que a 1280 (±0,5 px), y «Consultar con IA», «Más herramientas» y «Copiar nota» quedan en la fila de «Párrafo» (`y` ±0,5 px). Con `hasTouch: true` a 936, 960 y 983 px, la barra mide lo mismo que a 1280 táctil. A 768×559, `lineTop - tabsHeight` ≤ 110. Siguen verdes el componente, los E2E desktop y mobile de la tarea, `compact notes:` y «compact layout: first line and reflow». Por debajo de 600 px nada cambia |

| Control | Exit | Resultado |
|---|---|---|
| `npx vitest run src/features/notes/editor/NoteEditor.test.tsx` (client/) | 0 | 19/19 |
| Vecinos: `ReferenceInsertion`, `NotesWorkspace` y `AiWorkspace` (client/) | 0 | 25/25 |
| `npx tsc -b`, `npm run lint` y `npm run format:check` (client/) | 0 / 0 / 0 | Sin warnings |
| `STARTER_E2E_PROJECT=starter-e2e-t111r bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|compact notes:\|notes editor:" --project desktop` | 0 | 175 s. Pasaron 3; `compact notes:` se omite en desktop por diseño. Cleanup por label |
| `STARTER_E2E_PROJECT=starter-e2e-t111rm bash scripts/e2e.sh --grep "ai workspace: (consult tool\|previews saved note fragments)\|notes tabs: phone with AI\|compact notes:\|notes tabs: phone can edit" --project mobile` | 1 | 239 s. Pasaron 6 de 7. Falló `notes tabs: phone with AI at 360px` por timeout, fuera del diff (O1). Cleanup por label |
| Mismo patrón `notes tabs: phone with AI`, proyecto `starter-e2e-t111rm2` | 0 | 111 s. 3/3 a 320, 360 y 375 px |
| Edge sobre `bash scripts/dev-auth.sh nginx starter-dev-auth-t111r session`, con `DEVNOTES_AI_ENABLED=true`, sin proveedores, y `rebuild` con el id ficticio como `DEVNOTES_AI_PILOT_ID` | 0 | 1280 y 375 px: delta máximo 0 px al seleccionar y al quitar la selección; la herramienta pasa de deshabilitada a habilitada y vuelve. Barridos de H1 sobre `main` y sobre la PR. `stop` borró contenedores, volumen y red |
| `node scripts/docs-check.mjs` en un worktree limpio de `433f408`, y `git diff --check origin/main...HEAD` | 0 / 0 | 183 Markdown, 107 tareas, HANDOFF 22/22. Worktree eliminado |
| `bash scripts/verify.sh --policy origin/main` | 0 | `FULL` / `APPLICATION`. FULL/STARTER: DIFERIDO POR EL DUEÑO |

Observaciones previas al diff, no bloqueantes y fuera del alcance de T-111:
- **O1 · Test intermitente.** En `notes-phone-ai.spec.ts`, después de `toHaveURL(/\/ai/)`, `expectBannerFits` toma `.all()` mientras la cabecera todavía puede tener los controles de la nota. Luego espera para siempre un control que ya no existe. Conviene esperar a que «Acciones de la nota» desaparezca antes de medir. Queda para el planner o el dueño.
- **O2 · Cabecera a 768 px.** Con IA disponible, el documento mide 791 px de ancho a 768 px, en `main` y en la PR: el botón «Cuenta de…» termina en 791 px. No lo cambia este diff.

## Evidencia de la primera implementación

**2026-12-05: primera entrega para el [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116).** Frontera implementer en Claude Code desktop (Opus 5.5, `claude-opus-5-5`), con Git Bash, Node 24.21.0, Docker 28.5.1 y `gh`. Precondición: `gh pr view 115` devolvió `state` MERGED, `mergedAt` 2026-12-05T23:02:30Z y `mergeCommit.oid` `d288f72`. Rama `codex/t-111-ai-tool-in-toolbar` desde `main` `d288f72`. Commits: `9503808` (inicio), `af46c43` (E2E rojo), `0f25d4a` (herramienta), `458e914` (pruebas del teléfono) y `433f408` (entrega documental).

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

En esta entrega se midió la disposición con E2E. La comprobación visual a 1280 y 375 px quedó para la revisión independiente. El tráiler y la demo de T-110 siguen mostrando la ubicación anterior, según S-119.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-12-07 / `0a81696` | H1. La herramienta de IA hacía saltar las acciones de guardado a una segunda fila a ciertos anchos | Reducir el espacio horizontal entre controles en los tramos del hallazgo y ocultar el divisor en el tramo más angosto de la barra en línea | E2E piloto rojo en `433f408` (exit 1), verde en `0a81696` (exit 0) y confirmado por el reviewer en `e36be67`. [Evidencia](#evidencia-de-la-corrección-de-h1) |
| 2026-12-07 / `d6c03eb` | H2. El aviso conservaba la posición inicial cuando el teclado movía la barra | Medir la barra con cada cambio de inset mientras el aviso esté abierto | E2E móvil rojo en `e36be67` y verde en `d6c03eb`. [Evidencia](#evidencia-de-la-corrección-excepcional-de-h2) |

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
PRECONDICIÓN: gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit muestra MERGED, con mergedAt y mergeCommit.oid válidos. Si no se cumple, informar el estado real y entregar el prompt corregido.
ACCIÓN: 1) Crear codex/t-112-line-cut desde main actualizado. 2) Primer commit: conciliar T-111 como done con la respuesta de gh, pasar T-112 a in_progress y actualizar BACKLOG y STATUS. 3) Seguir los pasos de T-112: rojo del E2E «line cut:», función pura lineCut con sus unitarios, extensión en noteExtensions y gate diario. 4) Publicar el PR y registrar SHA y comandos con exit en el checkpoint.
GATE: diario (dirigidos, E2E filtrado, docs-check). FULL y STARTER están diferidos: no ejecutarlos sin orden expresa del dueño.
SALIDA: PR de T-112 abierto con gate diario verde. Terminar con el prompt del reviewer en STATUS y completo en la respuesta final.
```

## Cierre y siguiente tarea

Conciliación del 2026-12-07. `gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` (exit 0) devolvió `MERGED`, `mergedAt` `2026-12-07T20:02:59Z` y `mergeCommit.oid` `5b973ae01d73f4a5466d9ab30de7b8aaa1af6455`. El squash está en `origin/main`. [T-112](T-112-line-cut.md) pasa a `in_progress` en este commit.
