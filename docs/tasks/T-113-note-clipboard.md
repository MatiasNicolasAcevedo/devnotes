---
id: T-113
status: done
priority: P1
size: S
milestone: M11
spec: null
depends_on: [T-112]
branch: codex/t-113-note-clipboard
role: implementer
executor: frontier
pr: 118
---
# T-113 · Diagnóstico del pegado en Notas

## Objetivo

El dueño recibió un aviso rojo al pegar texto de Sublime Text en una nota abierta. Verificar la secuencia con datos ficticios e identificar el motivo en los rechazos, sin atribuirlo a un carácter que no se pueda reproducir.

## Alcance y decisiones resueltas

Mantener el texto plano literal, incluidos espacios, entidades, escapes, URLs y saltos de línea. Distinguir el primer carácter no almacenable (código Unicode, línea y columna del portapapeles) de un exceso de los límites de la nota resultante. No exponer contenido en el diagnóstico, truncar ni cambiar los límites. Sin cambios de API, datos, permisos o dependencias. El dueño autorizó para esta tarea convocar una sesión independiente que audite y haga squash si aprueba y la CI está verde.

## Leer antes

[Cliente](../../client/AGENTS.md), [S-118, D-10](../specs/S-118-notes-tabs.md), [NoteEditor](../../client/src/features/notes/editor/NoteEditor.tsx) y [validación](../../client/src/features/free-notes/api.ts).

## Archivos y pasos

1. Reproducir el aviso ambiguo en NoteEditor.test.tsx. Probar el texto técnico en editor-ergonomics.spec.ts con una nota existente.
2. Reutilizar la validación de la nota y dar un diagnóstico en NoteEditor. No despachar transacciones inválidas.
3. Comprobar el reintento y el recorrido de guardado, recarga y copia en Chromium.

## Aceptación y pruebas

- AC-01. Pegar y copiar conserva cada línea. Desde la raíz en Git Bash, `STARTER_E2E_PROJECT=starter-e2e-t113 bash scripts/e2e.sh --grep "technical clipboard|multiline clipboard" --project desktop`. El script limpia el proyecto propio.
- AC-02. Un rechazo deja intacto el contenido, distingue Unicode de tamaño y se limpia al reintentar. En client, `npx vitest run src/features/notes/editor/NoteEditor.test.tsx src/features/free-notes/api.test.ts` y `npx tsc -b`.
- Desde la raíz, `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main`. CI verify-required. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Checkpoint vigente

Frontera reviewer independiente, Codex GPT-6, esfuerzo no expuesto. Sin hallazgos en el diff publicado de la [PR #118](https://github.com/MatiasNicolasAcevedo/devnotes/pull/118) en `f485d8d8c9708f94e66674a32e8af32955aa1edd` contra `main` `6efa8ea8c04c6722906bf3a353b120fa08fbc9b6`. Solo cambia el aviso de la UI. Las reglas de almacenamiento, los límites, la API, los permisos y los datos se conservan.

| Verificación independiente | Resultado |
|---|---|
| `git fetch origin main codex/t-113-note-clipboard`, `git rev-parse origin/main origin/codex/t-113-note-clipboard` y `gh pr view 118 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,baseRefOid,headRefOid,statusCheckRollup` | Exit 0. SHA coincidentes, PR abierta y lista, [verify-required SUCCESS](https://github.com/MatiasNicolasAcevedo/devnotes/actions/runs/50945568674/job/157272041121). Sin hilos ni comentarios |
| AC-01, revisión del gate del implementer | Chromium desktop 3/3 y 1/1. Desde `6970b13` solo cambió el selector de copia en el E2E y desde `fed33e7` solo documentación. El test compara cada línea, recarga, copia y verifica que el rechazo deje el texto intacto |
| AC-02, repetición en checkout aislado | `npm ci --offline --no-audit --no-fund`, Vitest y TypeScript de AC-02, exit 0. 70/70 verdes, incluidos NUL, sustitutos aislados, posición tras emoji y CRLF, límites, reintento y 1 MiB de S-118 D-10. El rechazo precede al dispatch y el aviso no incluye el texto |
| `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` | Exit 0 en los tres. La clasificación requirió Git Bash en el host tras exit 1 en sandbox. APPLICATION, política FULL. FULL/STARTER: DIFERIDO POR EL DUEÑO |

Pendiente verificar la transición documental, la CI y las conversaciones del HEAD final, publicar el veredicto, hacer squash y confirmar el resultado con `gh pr view 118 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit`. El dueño tiene pendiente la aceptación con su portapapeles.

## Evidencia del implementer

Frontera implementer, Codex GPT-6, esfuerzo no expuesto. Base `6efa8ea` tras PR #117 MERGED. Pruebas en `6f60fae`, fuentes en `6970b13`, [PR #118](https://github.com/MatiasNicolasAcevedo/devnotes/pull/118). Solo cambia el diagnóstico del editor. Se preservan validaciones, privacidad y contenido.

| Comprobación | Resultado |
|---|---|
| Sonda Git Bash / Node 24 / Docker y consulta de PR #117 | Exit 0, base y squash coinciden |
| En client, `npx vitest run src/features/notes/editor/NoteEditor.test.tsx -t "explica el rechazo"` | Exit 1 antes del arreglo. Cinco rechazos distintos con el mismo aviso |
| Sonda temporal de componente con la secuencia completa anonimizada, texto previo y CRLF sobre `6f60fae` | Exit 0. Se conservaron todas las líneas. La prueba permanente de navegador usa una muestra mínima. La causa original sigue sin determinarse porque se desconoce el documento de destino y el portapapeles original |
| AC-02 y tipos | Vitest 70/70 y TypeScript exit 0. ESLint con cero warnings y Prettier sobre los tres archivos del cliente, exit 0 |
| AC-01 | Exit 0, Chromium desktop 3/3 sobre `6970b13`. Ajustado el selector de copia del test para el menú móvil en `fed33e7`. Repetido `STARTER_E2E_PROJECT=starter-e2e-t113-final bash scripts/e2e.sh --grep "technical clipboard" --project desktop`, 1/1 exit 0. Ambos proyectos sin contenedores, redes ni volúmenes residuales por etiqueta exacta. Móvil sin ejecutar |
| Documentación, diff y perfil | `node scripts/docs-check.mjs` exit 1 en el checkout por el archivo ajeno sin seguimiento `trailer/CLAUDE.md`. Exit 0 en worktree limpio de `6970b13`. `git diff --check origin/main...HEAD` y clasificación exit 0, APPLICATION y policy FULL. FULL/STARTER: DIFERIDO POR EL DUEÑO |

CI verify-required SUCCESS sobre `fed33e7`. En PowerShell, el parser detectó una expresión faltante tras el operador & de la entidad literal al inicio de una instrucción. Bash -n devolvió 2 con la entidad y 0 con espacio. Eso afecta la ejecución de comandos y no reproduce el rechazo en Notas.

## Correcciones significativas

| Causa | Arreglo | Prueba |
|---|---|---|
| Aviso de pegado ambiguo | Mostrar el código y posición en el portapapeles o el límite de la nota resultante, sin insertar parcialmente | AC-02 verde en `6970b13` |
| Docker agotó el pool automático de redes al crear el stack, exit 1 | Asignar solo al proyecto de prueba la subred privada temporal `10.253.113.0/27` en networks.default.ipam.config de docker-compose.e2e.yml del worktree aislado. Restaurar al finalizar. Sin cambios en el repositorio ni en Docker global | AC-01 |

## Cierre y siguiente tarea

[PR #118](https://github.com/MatiasNicolasAcevedo/devnotes/pull/118) MERGED el 2026-12-22T01:36:55Z, squash `7bad8638dbb7fbbea3e7860a09c6d17ae277b03e`, confirmado con gh pr view en [T-114](T-114-hosting-block-notice.md). Esa tarea encontró la causa del error que el dueño veía en Render.

## Prompts de salida

Revisión tras publicar (completar número y SHA de fuentes).

```text
Actuá como frontera reviewer de T-113 en MatiasNicolasAcevedo/devnotes. Sesión nueva, independiente de la autora.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-113-note-clipboard.md, client/AGENTS.md y S-118 D-10.
PRECONDICIÓN: gh pr view <PR> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,baseRefOid,headRefOid,statusCheckRollup muestra OPEN, lista, base main 6efa8ea, HEAD desde <SHA> con solo documentación posterior y verify-required SUCCESS.
ACCIÓN: 1) Auditar el diff y la evidencia, incluidos Unicode, límites y preservación de la nota. 2) Repetir las pruebas dirigidas según riesgo. 3) Si aprueba, publicar transición a mergeable, comprobar CI y conversaciones del HEAD final, comentar APROBADO ligado a ambos SHA, hacer squash ligado al HEAD y confirmar MERGED con fecha y SHA. Si hay hallazgos, devolverlos al implementer.
GATE: diario. FULL y STARTER diferidos por el dueño.
SALIDA: veredicto y estado verificado del PR. Terminar con el prompt siguiente de STATUS completo.
```

Tras el merge, completar el número de PR.

```text
Dueño de DevNotes, aceptación de T-113 y S-119 en MatiasNicolasAcevedo/devnotes. Sesión nueva.

LEER: docs/STATUS.md, docs/tasks/T-113-note-clipboard.md y docs/specs/S-119-editor-ergonomics.md.
PRECONDICIÓN: gh pr view <PR> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit muestra MERGED con fecha y SHA válidos. Confirmar el despliegue antes de probar en Render.
ACCIÓN: 1) Pegar desde Sublime Text una copia sin secretos en una nota abierta, recargar y comprobar la copia. Si se rechaza, registrar solo el aviso. 2) Verificar en escritorio y móvil la selección y la herramienta de IA. 3) Comprobar Ctrl+X sin selección, Ctrl+V y Ctrl+Z.
SALIDA: aceptación o ajustes para frontera planner. La próxima rama habilitada concilia T-113 como done.
```
