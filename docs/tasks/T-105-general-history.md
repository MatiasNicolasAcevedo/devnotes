---
id: T-105
status: done
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-104]
branch: codex/t-105-general-history
role: implementer
executor: frontier
pr: 108
---
# T-105 · Historial general de versiones

## Objetivo

Quinta tarea de [S-118](../specs/S-118-notes-tabs.md). Historial deja de mostrar versiones por fecha del Diario y pasa a mostrar las versiones de todas las notas del espacio, como en la [maqueta 02](../../media/design/notes-tabs/02-historial-escritorio.png). Se puede filtrar por nota, comparar con la versión actual, copiar, abrir en una pestaña de solo lectura y restaurar. El aviso deja clara la retención de 15 días. `draft` solo porque espera el MERGED de [T-104](T-104-notes-tabs-cutover.md). Siguiente: [T-106](T-106-retire-daily.md).

## Alcance y decisiones resueltas

- Contrato en [S-118 · Historial](../specs/S-118-notes-tabs.md#historial-t-105), F-10 y F-11.
- Carpeta `client/src/features/notes/history/`:
  - `NoteHistoryPage.tsx` (`/history`; `/history/:fecha` redirige a `/history`).
  - `VersionList.tsx` (grupos por día local, etiquetas «Actual», «Se borra mañana» y «Se borra el …», filtro por nota, buscador local y «Cargar más»).
  - `VersionDetail.tsx` («Cambios» y «Solo esta versión», Restaurar, Abrir en pestaña y Copiar texto).
  - `lineDiff.ts` (LCS propio sobre texto plano: un bloque o ítem por línea; sin dependencias).
  - `noteDocumentText.ts` (texto plano del documento unificado, reutilizable por Copiar y por la IA).
- Restaurar: confirmación «¿Restaurar esta versión? El contenido actual se guarda antes como versión.» Si la nota tiene una pestaña abierta con autosave pendiente, completarlo primero y usar su revisión; con 409, el aviso de S-118. Después, la pestaña muestra el contenido restaurado.
- «Abrir en pestaña» abre una pestaña de solo lectura «<título> · versión del 27 nov 18:05», no persistida (F-11), con Restaurar y Copiar. Usa `NoteEditor` con `readOnly`.
- Por debajo de 768 px, la lista ocupa la pantalla y el detalle se abre a pantalla completa con «Volver». El diseño fino del teléfono se revisa en T-107 con la maqueta 07.
- Eliminar `DailyHistoryPage` de la ruta (el archivo se borra en T-106).
- Fuera: búsqueda en el servidor y comparación entre dos versiones viejas.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md), «Historial» y AC-11.
2. `media/design/notes-tabs/html/02-historial-escritorio.html` y `07-movil-historial.html`.
3. `client/src/features/daily/DailyHistoryPage.tsx`, como antecedente de estados y accesibilidad.
4. `client/src/features/notes/` de T-104 (`notesApi.ts`, `useOpenTabs.ts` y `NotesWorkspace.tsx`).
5. `client/AGENTS.md`.

## Archivos y pasos

Archivos previstos: los cinco de la carpeta `history/` con sus pruebas (`NoteHistoryPage.test.tsx` y `lineDiff.test.ts`), `AppRoutes.tsx` y `e2e/tests/note-history.spec.ts` (prefijo `note history:`).

1. Pruebas rojas: `lineDiff` (igual, agregado, quitado, movido y 2.000 líneas en menos de 200 ms en jsdom) y la página (grupos, etiquetas con reloj fijo, filtro, restaurar con confirmación y 409, abrir en pestaña de solo lectura, copiar).
2. Implementar la lista, el detalle y la ruta.
3. E2E: guardar dos versiones de dos notas, filtrar, comparar, restaurar y comprobar que la actual quedó como versión.
4. Gate diario; captura a 1280 px comparada con la maqueta 02; PR.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-11 lista, filtro, comparación y acciones | Componente con MSW y reloj fijo | `npx vitest run src/features/notes/history` en client/ | Verde |
| Comparación | Unitaria | Incluida en la fila anterior (`lineDiff.test.ts`) | Verde |
| Tipos | Typecheck | `npx tsc -b` en client/ | Exit 0 |
| AC-11 de punta a punta | E2E contra API real | `STARTER_E2E_PROJECT=starter-e2e-t105 bash scripts/e2e.sh --grep "note history:" --project desktop` en la raíz | Verde, cleanup por label |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Checkpoint vigente

Frontera reviewer independiente, ronda 2 de 2, Codex (GPT-6), 2026-11-29. Veredicto técnico: APROBADO sobre el HEAD de entrada `49250f0d404d614ffbd3213e778fa7c9434eeb0f` y la base `288472cf659399812b9226c07acd87c02577614c` del PR #108. El SHA técnico es `d3defc9400b7cfd0cb1a78d49102a6ec384d8efb`. Impacto en comportamiento y UI del cliente. API, datos y permisos mantienen el contrato vigente. Pendientes al escribir este checkpoint: publicar la transición documental, verificar CI de ese HEAD y confirmar el squash en GitHub.

| Comando / alcance | Resultado |
|---|---|
| `gh pr view 108 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefName,headRefOid,baseRefOid,statusCheckRollup`, `git fetch origin main codex/t-105-general-history` y `git diff --name-only d3defc9400b7cfd0cb1a78d49102a6ec384d8efb 49250f0d404d614ffbd3213e778fa7c9434eeb0f` | Exit 0. OPEN, listo, HEAD/base verificados, verify-required SUCCESS. Solo cambiaron STATUS y la tarea desde el SHA técnico. GitHub reportó cero conversaciones de revisión sin resolver. |
| `npx --no-install vitest run src/features/notes/history` y `npx --no-install vitest run src/features/notes/NotesWorkspace.test.tsx` | Exit 0 en ambos, 10/10 y 8/8. El 409 conserva ambas copias, el autosave reconocido aporta revisión 9 y Recargar exige confirmar otra vez antes de enviar la revisión 12. Dos listas válidas de 10.000 ítems permiten alternar vistas durante el cálculo y acceder a la fila 19.999. |
| `npx --no-install tsc -b` | Exit 0. |
| Sonda independiente del LCS, con Node | Exit 0. Longitud exacta frente a una tabla de referencia y reconstrucción de ambas entradas en 16.129 pares de secuencias cortas. La ruta del worker llama al mismo LCS sobre las líneas aplanadas. |
| `STARTER_E2E_PROJECT=starter-e2e-t105-review2-49250f0 bash scripts/e2e.sh --grep "note history:" --project desktop` | Exit 0, 1/1 contra API real con worker compilado. Cero contenedores, redes y volúmenes por etiqueta tras el cleanup. Captura a 1280 px contrastada con la maqueta 02: dos paneles, selector de vistas, colores y marcas del diff, y las tres acciones completas. |
| `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0. Perfil APPLICATION. FULL/STARTER: DIFERIDO POR EL DUEÑO. |

El sandbox inicial bloqueó la conexión de `gh`, la resolución de npm y el arranque de Git Bash. La repetición autorizada permitió completar las tres comprobaciones en el worktree aislado.

### Hallazgos de la ronda 1

1. **P2 · «Copiar mi texto» entrega el contenido histórico tras un 409.** En `VersionDetail.tsx:194–203`, ambos botones de copia usan `version.document`. Preservar el texto de trabajo previo a la operación, con la revisión reconocida por el autosave si terminó, y usarlo en el aviso de conflicto antes de recargar. Cierre observable: en la prueba 409 con textos distintos, «Copiar mi texto» copia el trabajo, «Copiar texto» copia la versión histórica y Recargar sigue exigiendo una confirmación nueva.
2. **P2 · Comparar listas válidas largas bloquea el hilo de la interfaz.** `noteDocumentText.ts:9–17` expande cada ítem, pero los 2.000 bloques del contrato se cuentan en el primer nivel y una lista es un bloque. `VersionDetail.tsx:91–94` calcula el LCS cuadrático durante render y monta todas las filas. Mantener el LCS exacto y hacer que el cálculo y la presentación mantengan el panel interactivo con listas válidas cercanas a 1 MiB. Cierre observable: regresión con documentos válidos de 10.000 ítems que comprueba que se puede cambiar de vista durante el cálculo y que la comparación completa conserva las filas esperadas. Mantener la prueba existente de 2.000 líneas en menos de 200 ms.

En la ronda 1, el caso de 2.000 líneas quedó verde. La sonda independiente de 10.000 ítems por lista (930.060 bytes por documento) tardó 574 ms en aplanar y calcular el LCS en el hilo principal, antes de montar las 20.000 filas. El caso se reprodujo en el SHA técnico de la ronda 1.

Las comprobaciones que aún apuntan a la vista legada del Diario en `daily-helpers.ts`, `spaces.spec.ts` y `portability.spec.ts` siguen identificadas para T-106/T-108.


## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-29 / `00c21db` | La primera compilación E2E encontró una opción ajena a Testing Library y ESLint señaló actualizaciones locales dentro del efecto de pestañas. | Selector de rol exacto con expresión regular y reconciliación de pestañas que separa el estado del componente de la actualización del contexto. | Typecheck, ESLint, regresión de 132 casos y E2E desktop en verde. |
| 2026-11-29 / `8238848` | La captura mostraba el pie al ras del viewport y el formateador usaba 12 horas. | Ajuste de altura y horas en formato local de 24 h. El E2E exige el botón completo en el viewport antes de capturar. | 7 casos dirigidos y E2E desktop en verde. Captura final revisada a 1280 px. |
| 2026-11-29 / `d3defc9` | El 409 ofrecía la versión histórica en ambas copias. | La confirmación preserva el trabajo y su revisión. El autosave reconocido actualiza ambos juntos. Si el guardado da 409, se ofrece el borrador local válido. | Tres escenarios comprueban el portapapeles, la revisión 9 del autosave exitoso y la confirmación nueva con revisión 12 tras Recargar. |
| 2026-11-29 / `d3defc9` | Aplanado y LCS exacto en render, seguidos de un montaje simultáneo de todas las filas. | Web Worker cancelable y páginas de hasta 100 filas, con acceso al resultado completo y al editor histórico. | Dos listas válidas de 10.000 ítems, cambio de modo mientras se calcula, coincidencia exacta, 19.999 filas y navegación hasta la última. Se conserva el umbral previo para 2.000 líneas. |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-105 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Historial), media/design/notes-tabs/README.md y docs/tasks/T-105-general-history.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: compará con la maqueta 02, revisá las etiquetas de vencimiento con reloj fijo, el LCS y su costo, restaurar con confirmación, autosave previo y 409, la pestaña de solo lectura no persistida y Copiar. Repetí los componentes y el E2E «note history:» desktop con un namespace propio. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-106 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, client/AGENTS.md, server/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Retiro del Diario) y docs/tasks/T-106-retire-daily.md. PRECONDICIÓN: gh pr view codex/t-105-general-history --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-106-retire-daily desde main, concilia T-105 como done y pasá T-106 a in_progress en el primer commit. Pasá la lectura lateral y la IA a notas y versiones, y retirá el código y los endpoints del Diario. GATE: diario con E2E «side reading:|ai workspace:» desktop. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

No está done hasta comprobar el MERGED. El implementer de T-106 la concilia.

## Conciliación

PR #108 verificado como MERGED el 2026-11-29T22:15:54Z, squash `da5ad92c60b8762b5cb48fc29fa65cde40588edc`. El OID es ancestro de `origin/main` después de `git fetch origin main`.
