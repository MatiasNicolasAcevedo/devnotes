---
id: T-106
status: done
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-105]
branch: codex/t-106-retire-daily
role: implementer
executor: frontier
pr: 109
---
# T-106 · Lectura lateral e IA sobre notas; retiro del Diario

## Objetivo

Sexta tarea de [S-118](../specs/S-118-notes-tabs.md). «Abrir al lado» y los fragmentos de IA ofrecen las notas y sus versiones, sin fechas de Diario. Se borra el código del Diario que quedó sin uso: páginas, providers, calendario y copia del día anterior en el cliente, y endpoints de notas diarias y de sus versiones en el servidor. Las tablas quedan. Depende de [T-105](T-105-general-history.md), conciliada en el primer commit de la rama. Siguiente: [T-107](T-107-mobile-notes.md).

## Alcance y decisiones resueltas

- **Lectura lateral (S-115)**: `ReadingSelector` muestra dos grupos, «Notas» (las del espacio menos la activa) y «Versiones guardadas» (de T-102, con título y fecha). `ReadingContent` dibuja ambas con `NoteEditor` en `readOnly`. Se conservan anchos, reflujo, «Ver consulta», guardias y el reemplazo ante un 404.
- **IA (S-116)**: `AiFragmentDialog` elige entre notas del espacio (y versiones, si ya ofrecía versiones de Diario) y usa `noteDocumentText` de T-105. Por decisión del dueño en la sesión de T-106, un solo interruptor apagado por defecto autoriza fragmentos de notas en ambos espacios para cualquier destino habilitado del piloto. El origen HTTP es `note`. Se conserva la comprobación de propietario, espacio, revisión, rango y digest y se requiere confirmación de envío.
- **Cliente que se borra**: `client/src/features/daily/` completo, salvo lo que use `NoteEditor` (mover a `features/notes/editor/` los módulos `link.ts`, `linkHref.ts`, `separator.ts`, `reference.ts`, `ReferencePicker.tsx`, `ReferencePreview.tsx`, `ReferenceView.tsx`, `LinkDialog.tsx` y `dailyDocument.ts` convertido en `noteDocument.ts`, con sus pruebas). También `features/free-notes/` salvo `api.ts` y lo que use el editor, y las importaciones que queden en `spaces`, `auth`, `side-reading`, `ai` y `app`.
- **Servidor que se borra**: `DailyNoteController`, `DailyVersionController`, sus OpenAPI y manejadores de errores, `DailyNoteService`, `DailyVersionService`, `CopyPreviousDailyNoteService` y sus pruebas (`DailyVersionApiIT`, `DailyVersionServiceIT` y `DailyVersionServiceTest`). Se conservan `DailyNote`, `DailyVersion`, sus repositorios y `DailyContent`, que sigue usando la portabilidad hasta T-108. `/api/v1/daily-notes/**` y `/api/v1/daily-versions/**` responden 404.
- **E2E**: adaptar `side-reading.spec.ts` y `ai-workspace.spec.ts` (fragmentos de notas). En `demo-tour.spec.ts`, actualizar solo los selectores de controles que ya no existen, sin volver a grabar nada. Buscar con `rg "notes/20|Diario|Libres|daily" e2e/tests` y dejar en el checkpoint los restos que no apliquen.
- Fuera: tablas de Diario, XLSX y teléfono.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md): «Retiro del Diario» y AC-12. También [S-115](../specs/S-115-side-reading.md) y [S-116](../specs/S-116-ai-workspace.md), secciones de fuentes.
2. `client/src/features/side-reading/ReadingSelector.tsx`, `ReadingContent.tsx` y `ReadingWorkspace.tsx`.
3. `client/src/features/ai/AiFragmentDialog.tsx`.
4. `server/src/main/java/com/example/devnotes/daily/` y `portability/persistence/PortabilityReadRepository.java`, para no borrar lo que la portabilidad usa.
5. `client/AGENTS.md` y `server/AGENTS.md`.

## Archivos y pasos

1. Pruebas rojas de componente para las fuentes nuevas de lectura lateral e IA; después, implementación.
2. Mover los módulos del editor a `features/notes/editor/` con sus pruebas; borrar el resto de `daily/` y `free-notes/`; `npx tsc -b` limpio y `rg "features/daily|free-notes/" client/src` sin resultados, salvo `free-notes/api.ts` si se conserva.
3. Borrar los controladores y servicios del servidor; el IT de seguridad o de rutas confirma el 404.
4. E2E, gate diario y PR.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-12 fuentes de lectura lateral e IA | Componente con MSW | `npx vitest run src/features/side-reading src/features/ai src/features/notes` en client/ | Verde |
| Tipos y restos | Typecheck y búsqueda | `npx tsc -b` en client/ y `rg -n "features/daily" client/src` | Exit 0 y sin resultados |
| Endpoints retirados y portabilidad intacta | IT | `./mvnw -q verify -Dit.test='PortabilityExportApiIT,PortabilityImportApiIT,OpenApiContractIT,FreeNoteApiIT' -Djacoco.skip=true` en server/, con un caso nuevo en `FreeNoteApiIT` que pide `/api/v1/daily-notes` y `/api/v1/daily-versions` y espera 404 | Verde |
| AC-12 de punta a punta | E2E | `STARTER_E2E_PROJECT=starter-e2e-t106 bash scripts/e2e.sh --grep "side reading:\|ai workspace:" --project desktop` en la raíz | Verde, cleanup por label |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Checkpoint vigente

Frontera reviewer independiente, ronda 2 de 2, Codex desktop (GPT-6, variante y esfuerzo no expuestos). [PR #109](https://github.com/MatiasNicolasAcevedo/devnotes/pull/109), HEAD revisado `2a4a5e5de185d973aeeb439781ebd6b0b2c9fed4`, corrección `a48103d9621150b4cea58aa45236b3054db9e831` y base publicada `da5ad92c60b8762b5cb48fc29fa65cde40588edc`. Revisión desde worktree aislado con PowerShell, Git/GitHub CLI, Git Bash, Node 24, JDK 21 y Docker. El diff afecta la UI y el comportamiento de lectura lateral, el contrato HTTP de Diario e IA y el permiso global de fragmentos. Las migraciones y la persistencia de portabilidad se conservaron.

Veredicto técnico: APROBADO. Tras el refetch, título, cuerpo y copia reflejan la revisión recibida y el editor principal conserva el mismo borrador. Dos versiones de la misma nota a un microsegundo de distancia tienen etiquetas distintas y «Ver consulta» abre el ID y el cuerpo elegidos. AC-12 conserva aislamiento por cuenta y espacio, guardia, reflujo y recuperación ante 404. IA usa notas guardadas y exige permiso y envío deliberado. Las rutas autenticadas del Diario devuelven 404 y la portabilidad conserva su lectura. Pendiente al registrar este checkpoint: CI de la transición documental, aprobación publicada y confirmación del squash.

| Comando | Resultado |
|---|---|
| `git fetch origin main codex/t-106-retire-daily`; `gh pr view 109 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup`; `git rev-parse` de refs y padre; `git log -1 --format=%H` para STATUS | Exit 0. PR abierto y listo, HEAD igual al remoto y al último commit de STATUS, padre y base esperados, `verify-required` en SUCCESS. Cero conversaciones de revisión |
| `npm.cmd ci --no-audit --no-fund`; `npx.cmd vitest run src/features/side-reading src/features/ai src/features/notes --maxWorkers=1`; `npx.cmd tsc -b`, en client/ | Exit 0. 176/176 componentes en 13 archivos y typecheck limpio. El primer npm ci en sandbox salió 1 por DNS y pasó al repetir con acceso autorizado |
| `npx.cmd vitest run src/app/AppRoutes.test.tsx src/features/spaces/SpaceApiContext.test.ts src/features/spaces/SpaceNavigation.test.tsx --maxWorkers=1`, en client/ | Exit 0, 54/54 en tres archivos |
| `./mvnw.cmd -q verify '-Dit.test=PortabilityExportApiIT,PortabilityImportApiIT,PortabilitySpacesApiIT,OpenApiContractIT,FreeNoteApiIT,AiMessageApiIT' '-Djacoco.skip=true'`, en server/ | Exit 0. Failsafe 36 IT sobre PostgreSQL 18.6, cero fallos, errores u omitidos |
| `STARTER_E2E_PROJECT=starter-e2e-t106-review-r2 bash scripts/e2e.sh --grep "side reading:\|ai workspace:" --project desktop` | Exit 0, 7/7. Informe saneado con cero fallos. Verificación por label exacto: cero contenedores, redes y volúmenes |
| `node scripts/docs-check.mjs`; `git diff origin/main HEAD --check`; `bash scripts/verify.sh --policy origin/main`; `rg -n "features/daily" client/src` | Docs-check y diff-check exit 0. Política informativa exit 0 (`policy=FULL`, `profile=STARTER`) con Git Bash fuera del sandbox tras error de permisos de MSYS. Búsqueda exit 1, sin coincidencias |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

Restos fuera del filtro tras buscar `notes/20|Diario|Libres|daily` en `e2e/tests`: `daily-notes.spec.ts`, `daily-helpers.ts`, `editor-ergonomics.spec.ts`, `free-notes.spec.ts`, `notes-editor.spec.ts`, `ocr.spec.ts`, `portability.spec.ts`, `reference-preview.spec.ts`, `spaces.spec.ts`, `voice.spec.ts` y las escenas legadas de `demo-tour.spec.ts`. En el demo solo se ajustaron selectores con equivalentes. Las escenas que dependen del calendario, copia del día anterior o guardado de Libres requieren adaptar el recorrido. No se ejecutó ni se regrabó el demo.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| `bc9e1b3` | La navegación angosta necesitaba cargar la versión por ID y comenzar en lectura. Los escenarios iniciales usaban controles legados y fixtures sin una nota activa | Entrada directa en Historial y fixtures de Notas. Se trasladaron además los seis casos de referencias al lector de versiones | E2E r2, 6/7. Caso pendiente: readiness tras un segundo reinicio del proveedor |
| `a41e93c` | El caso de dos cuentas reconfiguraba OIDC tras el reset automático del fixture | Usar el modo interactivo existente desde la preparación del caso | E2E r3, 7/7. Los tres stacks de T-106 limpiaron por namespace |
| `a48103d` | Tras refetch, Tiptap seguía mostrando el documento con el que se montó | Montar la consulta de solo lectura con la clave de la revisión recibida | Rojo: título de revisión 2 con cuerpo de revisión 1. Verde: título, cuerpo de solo lectura y portapapeles de revisión 2 con el mismo borrador en el editor principal |
| `a48103d` | Dos versiones de una misma nota tenían la misma etiqueta. La primera iteración usó `sourceRevision`, disponible en el detalle pero ausente del listado. Componentes, typecheck y build E2E iniciales salieron con exit 1 | Formatear `savedAt` del listado con segundos y conservar su fracción original sin perder precisión de microsegundos al convertir a `Date` | Rojo: dos etiquetas iguales. Verde: dos etiquetas distintas para guardados a un microsegundo de distancia y dos navegaciones con comprobación de ID y texto |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-106 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, server/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Retiro del Diario) y docs/tasks/T-106-retire-daily.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: comprobá que lectura lateral e IA usan notas y versiones aplican el permiso único de fragmentos de Notas autorizado por el dueño, que no quedan imports de features/daily, que la portabilidad conserva lo que lee, que los endpoints daily responden 404 y que las tablas siguen intactas. Repetí los componentes, el IT y el E2E «side reading:|ai workspace:» desktop con un namespace propio. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-107 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Teléfono), media/design/notes-tabs/README.md y docs/tasks/T-107-mobile-notes.md. PRECONDICIÓN: gh pr view codex/t-106-retire-daily --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-107-mobile-notes desde main, concilia T-106 como done y pasá T-107 a in_progress en el primer commit. Llevá Notas e Historial en el teléfono a las maquetas 03 a 07. GATE: diario con E2E «notes tabs: phone|note history: phone» mobile. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

Conciliada por T-107. El [PR #109](https://github.com/MatiasNicolasAcevedo/devnotes/pull/109) devolvió `MERGED`, `mergedAt: 2026-11-30T02:20:53Z` y squash `627c388e148beda64baa81fd4584ea8df85f8877`, ancestro de `origin/main`.
