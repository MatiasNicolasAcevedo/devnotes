---
id: T-106
status: changes_requested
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

Reviewer frontera independiente, ronda 1, Codex (GPT-6, variante no expuesta). [PR #109](https://github.com/MatiasNicolasAcevedo/devnotes/pull/109), HEAD revisado `5038f986365576eedbecf9c7c8cb5abe07a14768` y base publicada `da5ad92c60b8762b5cb48fc29fa65cde40588edc`. Veredicto **CAMBIOS REQUERIDOS**. Sigue el mismo PR. Impacto revisado: lectura lateral y navegación, contrato y autorización de IA, retiro de rutas del Diario y portabilidad XLSX.

| Hallazgo | Causa y evidencia | Condición de cierre |
|---|---|---|
| P2 · La nota en consulta conserva el texto anterior al refrescar | `ReadingContent.tsx:79` pasa el documento mediante `initialContent` al editor que sigue montado. Una prueba de revisión con MSW actualizó el título del panel a «Consulta revisión 2», pero el cuerpo siguió en «Texto de revisión 1». Copiar toma el documento nuevo | Un refetch de la misma nota actualiza juntos título, cuerpo de solo lectura y texto copiado. El borrador principal conserva su contenido |
| P2 · El selector muestra versiones indistinguibles el mismo día | `sideReadingContext.ts:8` solo incluye fecha y título. Dos guardados a las 16:10 y 19:35 UTC devolvieron «Consulta ficticia · 29/11/2026» para ambas opciones | Dos versiones de una nota, incluso del mismo minuto, se distinguen en el selector y «Ver consulta» abre el ID y cuerpo elegidos |

El servidor exige cuenta piloto, permiso global de fragmentos apagado por defecto, y destino habilitado antes de inferir. Resuelve la nota por propietario y espacio y valida revisión, rango y digest. Los IT confirman los 404 con sesión, la omisión en OpenAPI y la portabilidad XLSX con filas de Diario. Las migraciones y las consultas de portabilidad quedan fuera del diff.

| Comando | Resultado |
|---|---|
| `git fetch origin main codex/t-106-retire-daily` y `gh pr view 109 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup` | Exit 0. OPEN, listo, HEAD y base coinciden con los refs de origen. El último `verify-required` del HEAD revisado terminó en SUCCESS |
| `npm exec -- vitest run src/features/side-reading src/features/ai src/features/notes --maxWorkers=2`, repetido con `--maxWorkers=1` | Primer intento en paralelo con el arranque del stack, exit 1, 166/173. Repetición exit 0, 173/173 en 13 archivos con los plazos originales |
| `STARTER_E2E_PROJECT=starter-e2e-t106-review-5038f98 bash scripts/e2e.sh --grep "side reading:\|ai workspace:" --project desktop` | Exit 0, 7/7, incluye la navegación al ID elegido y aislamiento entre cuentas y espacios. Cleanup de contenedores, red y volumen del namespace |
| `npm exec -- tsc -b`; `rg -n "features/daily" client/src` | Typecheck exit 0. Búsqueda exit 1, sin resultados |
| `./mvnw -q verify -Dit.test=PortabilityExportApiIT,PortabilityImportApiIT,PortabilitySpacesApiIT,OpenApiContractIT,FreeNoteApiIT,AiMessageApiIT -Djacoco.skip=true` | Exit 0, 36 IT en PostgreSQL 18.6. El primer intento terminó con exit 1 en el parseo de PowerShell. Se repitió con ambos argumentos `-D` entre comillas |
| `node scripts/docs-check.mjs`; `git diff origin/main HEAD --check`; `bash scripts/verify.sh --policy origin/main` | Exit 0 en el worktree limpio. Perfil informativo `policy=FULL`, `profile=STARTER` |
| Sondas temporales del refetch y de `readingVersionTitle` en el HEAD revisado | Exit 1 en ambas aserciones de regresión |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

Restos fuera del filtro tras buscar `notes/20|Diario|Libres|daily` en `e2e/tests`: `daily-notes.spec.ts`, `daily-helpers.ts`, `editor-ergonomics.spec.ts`, `free-notes.spec.ts`, `notes-editor.spec.ts`, `ocr.spec.ts`, `portability.spec.ts`, `reference-preview.spec.ts`, `spaces.spec.ts`, `voice.spec.ts` y las escenas legadas de `demo-tour.spec.ts`. En el demo solo se ajustaron selectores con equivalentes. Las escenas que dependen del calendario, copia del día anterior o guardado de Libres requieren adaptar el recorrido. No se ejecutó ni se regrabó el demo.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| `bc9e1b3` | La navegación angosta necesitaba cargar la versión por ID y comenzar en lectura. Los escenarios iniciales usaban controles legados y fixtures sin una nota activa | Entrada directa en Historial y fixtures de Notas. Se trasladaron además los seis casos de referencias al lector de versiones | E2E r2, 6/7. Caso pendiente: readiness tras un segundo reinicio del proveedor |
| `a41e93c` | El caso de dos cuentas reconfiguraba OIDC tras el reset automático del fixture | Usar el modo interactivo existente desde la preparación del caso | E2E r3, 7/7. Los tres stacks de T-106 limpiaron por namespace |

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

No está done hasta comprobar el MERGED. El implementer de T-107 la concilia.
