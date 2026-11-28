---
id: T-101
status: done
priority: P1
size: S
milestone: M10
spec: S-118
depends_on: [T-099]
branch: codex/t-101-unified-note-document
role: implementer
executor: frontier
pr: 104
---
# T-101 · Las notas aceptan separadores, enlaces, referencias y negrita

## Objetivo

Primera tarea de [S-118](../specs/S-118-notes-tabs.md). El servidor acepta en las notas (`free_note`) las estructuras de Libres y Diario, dentro de los límites del documento unificado. Así, el editor único de T-103 puede guardar los formatos de ambos editores. Siguiente tarea: [T-102](T-102-note-versions-api.md), habilitada por el MERGED de esta.

## Alcance y decisiones resueltas

- Contrato completo en [S-118 · Documento de nota](../specs/S-118-notes-tabs.md#documento-de-nota-t-101): bloques, marcas, átomos y límites.
- Extraer de `DailyContent` las reglas de enlace (href HTTP/HTTPS absoluto, sin credenciales, 2.048 caracteres) y del átomo `reference` a una clase final del paquete `com.example.devnotes.freenote.domain`, por ejemplo `NoteInlineRules`. `DailyContent` delega en ella y conserva sus mensajes y su comportamiento. Ninguna prueba de `DailyContentTest` cambia de resultado.
- `FreeNoteDocument` admite además: `separator` con `attrs.width` ∈ {25, 50, 75, 100}; la marca `link` junto a `bold` en el texto de párrafos, títulos e ítems; y `reference` en párrafos e ítems de lista. `codeBlock` sigue sin marcas.
- Límites de S-118: 2.000 bloques de primer nivel, 100.000 puntos de código de texto, 100 referencias, 100.000 caracteres sumando los href y 1 MiB absoluto de JSON compacto del documento en UTF-8. El dueño confirmó el 2026-11-28 que este tope acota AC-02. Los excesos que llegan a Spring responden 400 `ProblemDetail`.
- Cliente: `documentSchema` de `client/src/features/free-notes/api.ts` acepta los mismos nodos, para que leer una nota con separador no falle. La UI de Libres no cambia en esta tarea.
- Fuera: versiones, rutas, migración y UI.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md), secciones «Documento de nota» y AC-01/AC-02.
2. `server/src/main/java/com/example/devnotes/daily/domain/DailyContent.java`, en particular las validaciones de enlace y referencia.
3. `server/src/main/java/com/example/devnotes/freenote/domain/FreeNoteDocument.java`.
4. `server/AGENTS.md` y `client/AGENTS.md`.
5. `server/src/test/java/com/example/devnotes/daily/domain/DailyContentTest.java`, de donde salen los fixtures de AC-02.

## Archivos y pasos

Archivos previstos: `freenote/domain/NoteInlineRules.java` (nuevo), `freenote/domain/FreeNoteDocument.java`, `daily/domain/DailyContent.java`, `FreeNoteDocumentTest.java`, `FreeNoteApiIT.java` y `client/src/features/free-notes/api.ts` con su prueba.

1. Escribir primero las pruebas de AC-01 y AC-02 (rojas): documentos válidos de Diario y de Libres, más los negativos (nodo desconocido, marca `italic`, `javascript:`, separador de 30, referencia en un título, marca en código, límites +1).
2. Extraer `NoteInlineRules` y hacer que `DailyContent` delegue (DailyContentTest verde sin cambios).
3. Ampliar `FreeNoteDocument` y el esquema del cliente.
4. Gate diario y PR.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-01 aceptación y rechazos del documento | Unitaria: es una regla pura | `./mvnw -q test -Dtest='FreeNoteDocumentTest,DailyContentTest'` en server/ | Verde; los negativos devuelven la excepción con mensaje |
| AC-01 400 por HTTP sin cambios en la fila | IT con PostgreSQL: valida el contrato y la persistencia | `./mvnw -q verify -Dit.test=FreeNoteApiIT -Djacoco.skip=true` en server/ | Verde |
| AC-02 compatibilidad dentro de los límites y caso de Diario excedido | Unitaria con fixtures de ambos formatos y regresión sintética | Incluida en el primer comando | Diario acepta el fixture de 1.054.026 bytes y Libres lo rechaza por tamaño |
| AC-01 límite del documento detrás de nginx | E2E con nginx, Spring, sesión/CSRF y PostgreSQL 18 del stack aislado | `bash scripts/e2e.sh --grep "free-notes: nginx document size boundary" --project desktop` en la raíz con `STARTER_E2E_PROJECT` propio | POST 201 y PUT 200 a 1.048.576 bytes. POST y PUT 400 `application/problem+json` a 1.048.577 bytes, sin crear ni modificar una nota |
| Esquema del cliente | Unitaria del cliente | `npx vitest run src/features/free-notes/api.test.ts` y `npx tsc -b` en client/ | Verde |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` en la raíz | Exit 0; anotar el perfil |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

### Corrección de la ronda 1

1. En `FreeNoteDocumentTest`, reproducir el fixture descrito en la evidencia de la ronda 1. Comprobar que son 1.054.026 bytes compactos en UTF-8, que `DailyContent` lo acepta y que `FreeNoteDocument` lo rechaza por tamaño. Mantener los fixtures positivos de ambos formatos dentro del límite.
2. En `e2e/tests/free-notes.spec.ts`, agregar el caso `free-notes: nginx document size boundary` y correrlo primero contra la configuración actual para reproducir el 413. Usar el origen nginx y los fixtures existentes de login y CSRF. Medir los bytes del documento compacto y distinguirlos del cuerpo HTTP. Comprobar POST 201 y PUT 200 al límite y recuperar el documento y la revisión guardados. Con documentos válidos en las demás reglas y de exactamente 1.048.577 bytes, comprobar POST y PUT 400 con `application/problem+json` y cuerpo `ProblemDetail`. Comparar el listado antes y después del POST fallido y verificar por GET que título, documento y revisión quedan intactos tras el PUT fallido.
3. En `client/nginx.conf`, acotar un margen finito para el envoltorio a POST de colección y PUT de recurso en `work` y `personal`. Justificar el tamaño con los campos admitidos por la API, el título de hasta 160 puntos de código, los escapes JSON y el caso de 1.048.577 bytes. Conservar el reenvío de cabeceras de sesión, CSRF y origen, y la política de cuerpo del resto de la API. Ejecutar el gate diario de la tabla y publicar en el mismo PR.

## Checkpoint vigente

2026-11-28 · Frontera reviewer independiente, ronda 2 de 2 · Codex (GPT-6, variante y esfuerzo sin exponer). Herramientas: PowerShell, Git Bash, Git, gh, JDK 21, Maven Wrapper, Docker Desktop y Node 24. Revisión sobre `8b77bd1e180e5222a815eb7b10b716298e55a896` y base `615c481c35e702cff494993d944e9f3b1ef5c49e`. Fuentes probadas iguales a `e08d6801330c59c5cda4dfaeb0c2dbe1a19ca820`. Sin hallazgos pendientes. Se verificó el formato de API/JSONB y la política de cuerpo de nginx. La corrección conserva sesión, CSRF, origen, datos fuera de la nota y aspecto de la UI. Esta sesión solo modifica la documentación de cierre.

| Comando o revisión | Resultado |
|---|---|
| `gh pr view 104 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup`, `git fetch origin main codex/t-101-unified-note-document` y `git diff --name-only e08d6801330c59c5cda4dfaeb0c2dbe1a19ca820 origin/codex/t-101-unified-note-document` | 0 con acceso de red. PR abierto y listo, HEAD y base coincidentes, `verify-required` SUCCESS. El diff desde las fuentes probadas solo lista STATUS y T-101. La primera consulta a GitHub en sandbox salió 1 por conexión. La consulta GraphQL de conversaciones salió 0 y no devolvió hilos. |
| `./mvnw -q test -Dtest='FreeNoteDocumentTest,DailyContentTest'` | 0. 164 unitarias (68 de Libres y 96 de Diario). Los fixtures válidos de ambos formatos se conservan. Diario acepta el fixture de 1.054.026 bytes y Libres lo rechaza por el tope de 1 MiB. |
| `./mvnw -q verify -Dit.test=FreeNoteApiIT -Djacoco.skip=true` | 0. Cinco IT con PostgreSQL 18.6. El documento mixto se guarda y los negativos HTTP devuelven 400 sin modificar la nota. |
| `bash scripts/e2e.sh --grep "free-notes: nginx document size boundary" --project desktop` | 0. Un caso desktop en `starter-e2e-t101-r2-8b77bd1`. En `work` y `personal`, POST 201 y PUT 200 con documentos de 1.048.576 bytes. A 1.048.577, ambos devuelven 400 ProblemDetail, con listado, título, documento y revisión intactos. Los métodos cruzados, la ruta vecina y el exceso del tope de nginx dieron 413. |
| Revisión de `client/nginx.conf` | El límite de cuerpo de 1 MiB + 4 KiB se aplica al POST de colección y al PUT de recurso UUID v7 de ambos espacios. El margen cubre el título escapado de hasta 160 puntos de código y los campos del envoltorio. La ubicación interna hereda la lista de cabeceras de la API. |
| `npx vitest run src/features/free-notes/api.test.ts` y `npx tsc -b` | Ambos 0. 45 pruebas y typecheck. |
| `node scripts/docs-check.mjs`, `git diff --check`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` | 0 en el worktree aislado. Git Bash en sandbox salió `-1073741502`; se repitió fuera del sandbox. `policy=FULL`, `profile=STARTER`, clasificación informativa. |

Pendiente al publicar este checkpoint: verificar los dos únicos cambios documentales y `verify-required` en el nuevo HEAD, publicar el veredicto y confirmar MERGED por consulta explícita. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Evidencia de la ronda 1

2026-11-28 · Frontera reviewer independiente · Codex (GPT-6, variante y esfuerzo sin exponer). Herramientas: PowerShell, Git Bash, Git, gh, JDK 21, Maven Wrapper, Docker Desktop y Node 24. Ronda 1: **CAMBIOS REQUERIDOS** para `adc933f1bf2b6b899c2d1356bdf26dc41c6ce720` sobre `615c481c35e702cff494993d944e9f3b1ef5c49e`. El padre `555e9d5ca427cb69bfde3a46a55d407dce4ff706` contiene las fuentes probadas por el implementer. Se revisó el cambio de formatos de API y almacenamiento, la delegación de Diario y el esquema del cliente. El diff no incluye migraciones, cambios de permisos ni cambios de interfaz.

| Comando | Resultado |
|---|---|
| `gh pr view 104 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup` y `git fetch origin main codex/t-101-unified-note-document` | Ambos 0. OPEN, listo, HEAD y padre coincidentes. La [última corrida del HEAD](https://github.com/MatiasNicolasAcevedo/devnotes/actions/runs/46197894327) tiene verify-required SUCCESS. La anterior fue cancelada. |
| `./mvnw -q test -Dtest='FreeNoteDocumentTest,DailyContentTest'` | 0. 163 pruebas, 96 de Diario sin cambios. Los fixtures cubiertos de Diario y Libres se conservan. |
| `./mvnw -q verify -Dit.test=FreeNoteApiIT -Djacoco.skip=true` | 0. 5 IT con PostgreSQL 18.6. La API directa acepta el documento mixto y el de 1 MiB. Los negativos dan 400 y el GET conserva la fila anterior. |
| `npx vitest run src/features/free-notes/api.test.ts` y `npx tsc -b` | Ambos 0. 45 pruebas y typecheck. |
| `node scripts/docs-check.mjs`, `git diff --check`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` | Todos 0 en el worktree aislado. `policy=FULL`, `profile=APPLICATION`, clasificación informativa. |
| Sonda `jshell` con las clases compiladas del HEAD | 0. Un documento de 2.000 párrafos, 4.000 nodos de texto de 25 U+0001 y un href de 25 caracteres por nodo (`https://example.test/aaaa`) pasa Diario. Tiene 100.000 unidades UTF-16, 100.000 caracteres de href y 1.054.026 bytes compactos. Libres lo rechaza por el tope de 1 MiB. |
| Sonda de `client/nginx.conf` en nginx 1.30.5, contenedor aislado sin red | 0 en la tercera invocación. El POST a `/api/spaces/work/free-notes` con documento de 1.048.576 bytes y cuerpo de 1.048.661 devolvió 413. El control de cuerpo pequeño atravesó el filtro de tamaño y llegó al intento de conexión al upstream deliberadamente ausente (502). Las primeras dos invocaciones no alcanzaron la prueba HTTP por arranque del contenedor y resolución IPv6, respectivamente. |

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-28 / `555e9d5` | Libres rechazaba el documento mixto y aplicaba límites de 60.000 puntos y 512 KiB. | Reglas compartidas con Diario y validadores unificados en servidor y cliente. | Unitarias Java y cliente e IT HTTP de AC-01/AC-02 verdes. |
| 2026-11-28 / `e08d680` | Faltaba una regresión para el documento de Diario que supera el tope unificado. | Fixture de 2.000 párrafos con 4.000 textos de 25 U+0001 y 100.000 caracteres de href. | 1.054.026 bytes compactos verificados. Diario lo acepta y Libres lo rechaza por tamaño. |
| 2026-11-28 / `e08d680` | El límite HTTP predeterminado de nginx cortaba el cuerpo aun cuando el documento cumplía 1 MiB. | Margen de 4 KiB en la ubicación interna de escrituras de notas, con el reenvío heredado de la API. | E2E rojo con 413 y luego verde al límite y a +1 byte en ambos espacios. |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-101 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer, ronda 2 de 2. Leé AGENTS.md, server/AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (D-10, AC-01, AC-02 y Documento de nota) y docs/tasks/T-101-unified-note-document.md. PRECONDICIÓN: gh pr view 104 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha>, base 615c481c35e702cff494993d944e9f3b1ef5c49e y verify-required verde. Si no se cumple, devolvé el estado vigente. ACCIÓN: revisá los dos hallazgos de la ronda 1. Comprobá que Diario acepta el fixture de 1.054.026 bytes y el documento unificado lo rechaza por tamaño, que los fixtures dentro de los límites siguen válidos y que DailyContent conserva su comportamiento. Repetí la tabla de aceptación y verificá el margen acotado en nginx, POST y PUT exitosos al límite y el 400 ProblemDetail a +1 sin mutación. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view 104 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Si quedan hallazgos, devolvé al dueño o a frontera con evidencia. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-102 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, server/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Versiones) y docs/tasks/T-102-note-versions-api.md. PRECONDICIÓN: gh pr view codex/t-101-unified-note-document --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED con fecha y oid, y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-102-note-versions-api desde main, concilia T-101 como done y pasá T-102 a in_progress en el primer commit. Implementá V11, la API de versiones, la retención y las pruebas de AC-03 a AC-06. GATE: diario. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

2026-11-28 · PR #104 MERGED (2026-11-28T23:26:13Z), squash 6741e0b5e46a3d568ecb253aadee53117614be15. La consulta explícita a GitHub y git merge-base --is-ancestor contra origin/main salieron 0. T-102 concilia el cierre.
