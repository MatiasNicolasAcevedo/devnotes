---
id: T-105
status: in_review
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

Frontera implementer, Codex (GPT-6), 2026-11-29. [PR #108](https://github.com/MatiasNicolasAcevedo/devnotes/pull/108). SHA técnico `8238848d7889474ba63dc7a031771218dc939760`, base `288472cf659399812b9226c07acd87c02577614c`. T-104 conciliada como done y T-105 iniciada en `4c647c2`.

`/history` muestra las versiones del espacio confirmado con retención, filtro y búsqueda local sobre páginas cargadas. La comparación usa el documento de trabajo vigente y LCS con filas tipadas. La consulta en pestaña usa el editor de solo lectura y vive en memoria de la sesión y el espacio. Restaurar usa la revisión confirmada o la revisión reconocida por el autosave propio, exige recargar y confirmar de nuevo ante 409 e invalida la nota para que el editor abra el resultado nuevo. El cambio afecta comportamiento y UI del cliente mediante el contrato vigente de API, permisos y datos.

| Comando / alcance | Resultado |
|---|---|
| `gh pr view 107 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit`, `git fetch origin main`, `git merge-base --is-ancestor $mergeOid origin/main` | Exit 0. MERGED el 2026-11-29 a las 21:05:53 UTC y squash incluido en origin/main. |
| `npx --no-install vitest run src/features/notes/history --maxWorkers 2` en client/ | Exit 1 inicial: Historial seguía consultando Diario y faltaba LCS. Exit 0 final: 7 pruebas, incluido detalle angosto con retorno de foco y LCS disjunto de 2.000 líneas en menos de 200 ms. |
| `npx --no-install vitest run src/features/notes src/app/AppRoutes.test.tsx src/features/spaces src/features/auth --maxWorkers 2` en client/ | Exit 0. 132 pruebas sobre `00c21db`, antes del ajuste de hora y altura. |
| `npx --no-install tsc -b` en client/ y ESLint dirigido | Exit 0. |
| `STARTER_E2E_PROJECT=starter-e2e-t105 bash scripts/e2e.sh --grep "note history:" --project desktop` | Exit 0. 1/1 contra PostgreSQL, OIDC y API del stack aislado. Verifica cuatro versiones de dos notas, filtro, autosave al salir, comparación, pestaña temporal, restauración y respaldo previo. Cleanup de contenedores, red y volumen del proyecto. |
| Captura ficticia de 1280 × 800, comparada con maqueta 02 | `e2e/artifacts/starter-e2e-t105/test-results/note-history-note-history--fb5a8--backup-of-the-working-note-desktop/note-history-1280.png`. Incluye aviso arriba, lista a la izquierda, comparación a la derecha y acciones completas al pie. Conserva los márgenes y el tema del shell y muestra previews como requiere la spec. |
| `node scripts/docs-check.mjs` y `git diff --check origin/main...HEAD` | Exit 0 sobre los archivos versionados. El árbol original tiene un `trailer/CLAUDE.md` local sin seguimiento fuera de T-105. |
| `bash scripts/verify.sh --policy origin/main` | Exit 0, perfil APPLICATION. FULL/STARTER: DIFERIDO POR EL DUEÑO. |

Pendiente: revisión independiente y confirmación del squash. Las comprobaciones que aún apuntan a la vista legada del Diario en `daily-helpers.ts`, `spaces.spec.ts` y `portability.spec.ts` quedan identificadas para el retiro del Diario y su portabilidad en T-106/T-108.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-29 / `00c21db` | La primera compilación E2E encontró una opción ajena a Testing Library y ESLint señaló actualizaciones locales dentro del efecto de pestañas. | Selector de rol exacto con expresión regular y reconciliación de pestañas que separa el estado del componente de la actualización del contexto. | Typecheck, ESLint, regresión de 132 casos y E2E desktop en verde. |
| 2026-11-29 / `8238848` | La captura mostraba el pie al ras del viewport y el formateador usaba 12 horas. | Ajuste de altura y horas en formato local de 24 h. El E2E exige el botón completo en el viewport antes de capturar. | 7 casos dirigidos y E2E desktop en verde. Captura final revisada a 1280 px. |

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
