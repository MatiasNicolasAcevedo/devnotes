---
id: T-108
status: done
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-107]
branch: codex/t-108-xlsx-v5
role: implementer
executor: frontier
pr: 111
---
# T-108 · XLSX v5 sin historial y tablas del Diario eliminadas

## Objetivo

Última tarea de [S-118](../specs/S-118-notes-tabs.md). Exportar genera un XLSX v5 con referencias, voz, textos de Imagen y el contenido actual de cada nota, sin Diario ni versiones. Importar acepta solo v5. Se eliminan las tablas y las clases del Diario (F-02: la base no tiene datos productivos). El dueño obtiene archivos más chicos y un esquema limpio para empezar a usar DevNotes en serio. `draft` solo porque espera el MERGED de [T-107](T-107-mobile-notes.md). Al mergear, la iteración vuelve a frontera para el integrado final ordenado por el dueño.

## Alcance y decisiones resueltas

- Contrato en [S-118 · XLSX v5](../specs/S-118-notes-tabs.md#xlsx-v5-t-108) y [Retiro del Diario](../specs/S-118-notes-tabs.md#retiro-del-diario-t-106-y-t-108).
- `XlsxFormat`: versión 5, con las hojas `devnotes`, `referencias`, `voz`, `imagen_textos` y `notas`. `notas` tiene las columnas de `notas_libres` v4 (con `espacio`). Se quitan las listas y rutas de lectura v1–v4.
- **Exportación**: `PortabilityExportService` y `PortabilityReadRepository` dejan de leer el Diario. Se conservan los límites actuales.
- **Importación**: solo v5, con cuenta vacía como hoy y documentos validados por `FreeNoteDocument`. No crea versiones. Un archivo v1–v4 responde `IMPORT_UNSUPPORTED_FORMAT` con «Este respaldo es de una versión anterior. Exportá de nuevo desde DevNotes.».
- **Borrado**:
  - `V12__drop_daily_notes.sql` (`DROP TABLE daily_version; DROP TABLE daily_note;`).
  - Las clases `DailyNote`, `DailyVersion`, sus repositorios, `DailyContent`, `DailyContentException` y lo que quede en `com.example.devnotes.daily`.
  - Sus pruebas, incluido `DailyContentTest`. Sus casos de enlace y referencia que sigan valiendo pasan a `NoteInlineRulesTest` o a `FreeNoteDocumentTest`.
- Las pruebas de libros v1–v4 (`XlsxSpacesRoundTripTest`, `XlsxFreeNotesRoundTripTest`, `XlsxImageTextsRoundTripTest`, `XlsxWorkbookRoundTripTest` y `XlsxTestBooks`) pasan a v5 o se reducen a un caso de rechazo. Las regresiones de forma (celdas partidas, límites y ZIP) se conservan sobre v5.
- Cliente: el texto de exportación en `DataPage` dice «Incluye el contenido actual de cada nota; el historial de versiones no se exporta», y el error de formato muestra el mensaje del servidor.
- Fuera: exportar versiones e importar formatos anteriores.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md): «Retiro del Diario», «XLSX v5», AC-08 y AC-14. También [S-107](../specs/S-107-xlsx-portability.md).
2. `server/src/main/java/com/example/devnotes/portability/xlsx/XlsxFormat.java`, `XlsxWorkbookReader.java`, `XlsxWorkbookWriter.java` y `XlsxErrorCode.java`.
3. `server/src/main/java/com/example/devnotes/portability/application/PortabilityExportService.java` y `PortabilityImportService.java`.
4. `server/src/main/java/com/example/devnotes/daily/`, lo que queda después de T-106.
5. `server/AGENTS.md`.

## Archivos y pasos

1. Pruebas rojas:
   - ida y vuelta v5;
   - rechazo de un libro v4;
   - cuenta no vacía rechazada como hoy;
   - `DailyTablesDropMigrationIT` (base vacía de V1 a V12; `daily_note` y `daily_version` no existen; `free_note`, `note_version` y las demás tablas siguen).
2. Escritor y lector v5, y servicio y repositorio sin Diario.
3. V12 y borrado de las clases y pruebas del Diario; `rg -n "daily" server/src` solo debe mostrar las migraciones V3, V4, V7 y V12.
4. Cliente, E2E, gate diario y PR.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-14 codec v5 y rechazo de v1–v4 | Unitaria del codec | `./mvnw -q test -Dtest='XlsxNotesV5RoundTripTest,XlsxWorkbookReaderTest,XlsxZipInspectionTest,FreeNoteDocumentTest'` en server/ | Verde |
| AC-14 exportar, previsualizar e importar | IT con PostgreSQL | `./mvnw -q verify -Dit.test='PortabilityNotesV5ApiIT,PortabilityImportApiIT,PortabilityExportApiIT' -Djacoco.skip=true` en server/ | Verde, con negativos de dueño |
| AC-08 V12 desde una base vacía | IT de migración | `./mvnw -q verify -Dit.test='DailyTablesDropMigrationIT,FreeNoteMigrationIT,NoteVersionApiIT' -Djacoco.skip=true` en server/ | Verde |
| Texto y error en el cliente | Componente | `npx vitest run src/features/portability` y `npx tsc -b` en client/ | Verde |
| AC-14 de punta a punta: A exporta y una cuenta B vacía importa | E2E | `STARTER_E2E_PROJECT=starter-e2e-t108 bash scripts/e2e.sh --grep "portability:" --project desktop` en la raíz | Verde, cleanup por label |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

FULL/STARTER: DIFERIDO POR EL DUEÑO hasta la sesión siguiente, que lo corre por orden expresa ([AUTONOMY](../AUTONOMY.md#modo-y-decisiones-vigentes)).

## Checkpoint vigente

Frontera reviewer independiente, ronda 1 de 2, Codex desktop (GPT-6, variante y esfuerzo no expuestos). PowerShell, Git/GitHub CLI, Git Bash, Java 21, Node 24.21.0 y Docker 28.5.1. [PR #111](https://github.com/MatiasNicolasAcevedo/devnotes/pull/111), HEAD de fuentes `b4e92a6eda09eb95fbfd624aa9e5f587d27e1e93` y base `06eb02eed2b5eeb5e12e9aab63408e378d1ad1e7`. La evidencia de implementación queda en el checkpoint de ese HEAD.

AC-08 y AC-14 conformes. El libro contiene `devnotes`, `referencias`, `voz`, `imagen_textos` y `notas`. El lector rechaza v1–v4 con `IMPORT_UNSUPPORTED_FORMAT`, valida los documentos con `FreeNoteDocument` y la importación vuelve a comprobar la cuenta vacía bajo el bloqueo del propietario. Las notas y referencias conservan su espacio, con IDs nuevos y remapeo de átomos limitado al mismo espacio. El respaldo contiene solo documentos actuales y la importación deja el historial vacío. V12 es la única migración del diff, borra `daily_version` y `daily_note`, y las referencias de persistencia a esas tablas se limitan a las migraciones. La UI de Datos muestra el alcance del respaldo y el mensaje de formato anterior.

| Comando del gate | Exit y evidencia |
|---|---|
| `git fetch origin main codex/t-108-xlsx-v5`, `gh pr view 111 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup`, `git rev-parse`, `git log -1 --format=%H origin/codex/t-108-xlsx-v5 -- docs/STATUS.md` y `gh run view 46517104286 --repo MatiasNicolasAcevedo/devnotes --json headSha,status,conclusion` | Exit 0. OPEN, listo, HEAD igual a la rama remota y al último commit de STATUS, base igual a `origin/main`, `verify-required` COMPLETED/SUCCESS para el HEAD. Cero conversaciones de revisión. |
| `./mvnw -q test -Dtest=XlsxNotesV5RoundTripTest,XlsxWorkbookReaderTest,XlsxZipInspectionTest,FreeNoteDocumentTest` | Exit 0, 257 pruebas. |
| `./mvnw -q verify -Dit.test=PortabilityNotesV5ApiIT,PortabilityImportApiIT,PortabilityExportApiIT -Djacoco.skip=true` | Exit 0, 20 IT con PostgreSQL 18.6. |
| `./mvnw -q verify -Dit.test=DailyTablesDropMigrationIT,FreeNoteMigrationIT,NoteVersionApiIT -Djacoco.skip=true` | Exit 0, 7 IT. V1–V12 desde base vacía y actualización desde V11 con filas ficticias. |
| `./mvnw -q verify -Dtest=XlsxSpacesRoundTripTest,XlsxImageTextsRoundTripTest,XlsxWorkbookRoundTripTest,PortabilityExportServiceTest -Dit.test=PortabilityImportServiceIT,PortabilityImageTextsApiIT -Djacoco.skip=true` | Exit 0, 37 unitarias y 26 IT adicionales de espacios, concurrencia e Imagen. |
| `npx vitest run src/features/portability` y `npx tsc -b` | Exit 0 y 0, 93 pruebas de cliente. |
| `STARTER_E2E_PROJECT=starter-e2e-t108-review-b4e92a6 bash scripts/e2e.sh --grep "portability:" --project desktop` | Exit 0, 1 recorrido con dos cuentas ficticias, API, OIDC y base reales de prueba. Cero contenedores, redes y volúmenes con el label del proyecto tras el cleanup. |
| `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` | Exit 0 en checkout aislado. `policy=FULL`, `profile=APPLICATION`, solo clasificación. FULL/STARTER: DIFERIDO POR EL DUEÑO. |

Conciliación en el primer commit de [T-109](T-109-s118-integrated-gate.md): `gh pr view 111 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` exit 0, MERGED el 2026-11-30 a las 22:17:32 UTC, squash `16bf7b447d499654a33dbdffa807341bd8929152`. Tras el fetch, la comprobación de ancestro en `origin/main` salió 0 en Git Bash.

## Correcciones significativas

| SHA | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| `245c4fa` | Al pasar las pruebas de la API a notas actuales, los intentos ficticios usaban UUIDv4 y el doble del escritor apuntaba al índice de salida de v4 | Usar intentos UUIDv7 y apuntar al parámetro de salida de v5 | IT de portabilidad exit 0 |
| `5a31e07` | La alerta de un respaldo v4 incluye título y detalle en el mismo nodo. El selector de texto exacto no encontraba el detalle aislado | Seleccionar la alerta por rol y afirmar el texto del servidor | E2E desktop exit 0 |
| `245c4fa` | La eliminación de DailyContent rompía dos enlaces históricos | Enlazar al archivo en el SHA base | docs-check del checkout de Git exit 0 |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-108 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, server/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Retiro del Diario y XLSX v5) y docs/tasks/T-108-xlsx-v5.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: revisá que v5 no exporta diarias ni versiones, que v1–v4 se rechaza con IMPORT_UNSUPPORTED_FORMAT, que se valida con FreeNoteDocument, que la cuenta no vacía sigue rechazada, que V12 solo borra daily_version y daily_note y que no quedan clases ni referencias al Diario. Las regresiones de forma deben haber pasado a v5. Repetí el codec, los IT y el E2E «portability:» desktop con un namespace propio. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (integrado final de S-118, orden del dueño del 2026-11-28):
```text
Frontera de cierre de S-118 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, docs/STATUS.md, docs/AUTONOMY.md (orden del 2026-11-28 sobre FULL/STARTER), docs/TESTING.md (Gates diferidos y Cómo se ejecuta un integrado ordenado por el dueño), docs/specs/S-118-notes-tabs.md y docs/tasks/T-108-xlsx-v5.md. PRECONDICIÓN: gh pr view codex/t-108-xlsx-v5 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: crea desde la plantilla la tarea T-109 (integrado final y ajustes de S-118) en codex/t-109-s118-integrated-gate desde main, concilia T-108 y pasá T-109 a in_progress en el primer commit. Por orden expresa del dueño corré una vez el integrado STARTER, que incluye el FULL de aplicación: COMPOSE_ENV_FILES=.env.example COMPOSE_PROJECT_NAME=starter-verify-t109 STARTER_E2E_PROJECT=starter-e2e-t109 STARTER_SERVER_TESTS=container bash scripts/verify.sh --starter, con log y exit. Corregí cada fallo en T-109 (rojo antes del arreglo) y repetí lo que falló. Recorré Notas, Historial y Exportar a 1280 y 375 px contra media/design/notes-tabs, actualizá el registro de gates de STATUS y publicá el PR para revisión independiente. SALIDA: PR con la evidencia del integrado y prompt del reviewer. Después del merge, el dueño recrea la base vacía de Render y empieza el uso productivo.
```

## Cierre y siguiente tarea

Done con MERGED verificado. La implementación de I9 / M10 da paso al [integrado final T-109](T-109-s118-integrated-gate.md).
