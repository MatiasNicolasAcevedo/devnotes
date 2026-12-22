---
id: T-113
status: in_progress
priority: P1
size: S
milestone: M11
spec: null
depends_on: [T-112]
branch: codex/t-113-note-clipboard
role: implementer
executor: frontier
pr: null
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

Frontera implementer, Codex GPT-6, esfuerzo no expuesto. Base `6efa8ea` tras PR #117 MERGED. Sonda Git Bash, Node 24 y Docker exit 0. Pendiente reproducir y corregir el aviso en el cliente.

## Correcciones significativas

| Causa | Arreglo | Prueba |
|---|---|---|
| Aviso de pegado ambiguo | Pendiente | AC-02 |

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
