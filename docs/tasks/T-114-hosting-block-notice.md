---
id: T-114
status: done
priority: P1
size: S
milestone: M11
spec: null
depends_on: [T-113]
branch: codex/t-114-hosting-block-notice
role: implementer
executor: frontier
pr: 119
---
# T-114 · Aviso cuando el firewall del hosting bloquea un guardado

## Objetivo

El dueño no pudo guardar en Render una nota con comandos de PowerShell. Encontrar la causa y dar un aviso que permita resolverlo.

## Causa

El borde de Render (Cloudflare) rechaza la petición por su contenido. Medido el 2026-12-22 con POST anónimos, sin cookie ni CSRF, a `/api/spaces/work/free-notes` de `devnotes-v2dx.onrender.com`:

| Cuerpo | Respuesta |
|---|---|
| Texto inocuo | 403 `application/problem+json` de Spring. La petición llega al servidor |
| Texto del dueño | 403 `text/html`, página «Blocked» del firewall. Ray ID `a6df120d781952c9-EZE` y `a6df12833cd31a7a` |
| Cada línea por separado | Solo se bloquea la que contiene `${env:ProgramFiles(x86)}`. `$env:TEMP` y las demás llegan |

`${env:…}` coincide con la firma de los ataques Log4Shell. Que la regla sea esa es una inferencia: la página no nombra la regla. El stack local no tiene ese firewall, por eso el texto técnico de T-113 se guarda en su E2E.

El cliente agravaba el problema. `withCsrfRenewal` tomaba el 403 por un token vencido y pedía reintentar.

## Decisión del dueño

En la sesión del 2026-12-22 el dueño eligió aviso claro y pedido de excepción a Render. Descartó codificar el cuerpo al enviarlo, porque dejaría al firewall sin ver el contenido. En la misma sesión pidió llegar a `main` con el merge.

Después del merge, ese mismo día, el dueño descartó el pedido a Render. La limitación queda aceptada.

## Alcance

Un 403 sin ProblemDetail es un bloqueo del hosting. No renueva CSRF y se explica en Notas, Referencias, Imagen, Voz e IA, con el texto intacto en pantalla. Sin cambios de API, datos, permisos ni dependencias. Queda fuera la extracción de OCR, que envía una imagen y conserva su mensaje. El texto bloqueado sigue sin poder guardarse en Render, [limitación aceptada](../DEPLOYMENT.md#firewall-de-render).

## Aceptación y pruebas

- AC-01. Ante un 403 HTML, cada pantalla muestra la causa y conserva el texto. En Notas, quitar el fragmento y pulsar **Reintentar** guarda. En client, `npx vitest run src/shared src/services src/features/auth src/features/portability src/features/notes src/features/ai src/features/reference src/features/serviceActivity src/features/voice src/features/ocr`.
- AC-02. Un 403 con ProblemDetail conserva la renovación de CSRF y el reintento explícito. Mismo comando.
- AC-03. El guardado de texto técnico sigue funcionando en el stack real. `STARTER_E2E_PROJECT=starter-e2e-t114 bash scripts/e2e.sh --grep "technical clipboard" --project desktop`.
- `npx tsc -b`, `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main`. CI verify-required. FULL/STARTER: DIFERIDO POR EL DUEÑO.

El bloqueo no se reproduce en E2E: el stack no tiene ese firewall y la API propia no se mockea allí.

## Checkpoint vigente

Frontera reviewer independiente, Claude Code con Opus 5.6. Aprobado sin hallazgos bloqueantes sobre `c2c6f21` contra `main` `7bad863`.

| Verificación independiente | Resultado |
|---|---|
| 403 del servidor | Siempre con ProblemDetail: CSRF y permisos pasan por `SecurityExceptionHandler`, IA y OCR usan el suyo. Sin `sendError`, y `nginx.conf` no responde 403 en las rutas de API. `SecurityConfigTest` ya exige ese formato sin CSRF. Se conserva la renovación |
| Pruebas nuevas con las fuentes de `main` | Exit 1, los seis casos en rojo |
| AC-01 y AC-02 | 690/690 en dos corridas (465 y 225), exit 0 en ambas |
| `npx tsc -b`, ESLint, Prettier, docs-check, `git diff --check` y clasificación del diff | Exit 0. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| AC-03 | Evidencia del implementer, sin repetir |

Observación no bloqueante. Al salir de Voz con cambios pendientes, **Guardar y continuar** (`VoiceDraftNavigation`) avisa que no se guardó y conserva el borrador, pero no explica el bloqueo. El mensaje es el mismo que antes de esta tarea y la causa aparece al volver a Voz y pulsar **Guardar**. Corrección suficiente: mostrar allí `HOSTING_BLOCK_MESSAGE` cuando el resultado sea `blocked`, con su prueba.

## Evidencia del implementer

Frontera implementer, Claude Code con Opus 5.6, esfuerzo no expuesto. Base `7bad863`, pruebas en `4efc4f5`, fuentes en `323c04d`, [PR #119](https://github.com/MatiasNicolasAcevedo/devnotes/pull/119).

| Comprobación | Resultado |
|---|---|
| Pruebas nuevas antes del arreglo | Exit 1. Seis casos en rojo |
| AC-01 y AC-02 | 690/690 en dos corridas paralelas (211 y 479), exit 0 |
| AC-03 | Primer intento sin ejecutar pruebas: Docker no tenía subredes libres. Segundo intento, Chromium desktop 1/1, exit 0. Sin contenedores, redes ni volúmenes residuales por etiqueta |
| `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0. APPLICATION, política FULL. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| `npx tsc -b`, ESLint con cero warnings y Prettier sobre lo tocado | Exit 0 |

Cuatro casos existentes en tres archivos usaban un 403 sin cuerpo para representar un rechazo del servidor. Ahora usan ProblemDetail, que es lo que el servidor envía, y conservan el resultado esperado.

## Correcciones significativas

| Causa | Arreglo | Prueba |
|---|---|---|
| Un 403 del firewall se trataba como CSRF vencido | `isHostingBlock` en `services/http.ts`, excluido de `withCsrfRenewal` | AC-01 y AC-02 en `323c04d` |
| La prueba nueva de Notas hacía clic en ProseMirror y jsdom no tiene `elementFromPoint`: 686/686 con exit 1 | Foco directo en el editor | Exit 0 en `323c04d` |
| Docker agotó el pool de redes al crear el stack E2E, como en T-113 | Subred temporal `10.253.113.0/27` en `docker-compose.e2e.yml` del worktree, restaurada al terminar. Sin cambios en el repositorio ni en redes ajenas | AC-03 |

## Cierre y siguiente tarea

[PR #119](https://github.com/MatiasNicolasAcevedo/devnotes/pull/119) MERGED el 2026-12-22T12:40:47Z, squash `4d91dd33aa88fe4e2bbbdffca8ee2bc10913e719`, confirmado con gh pr view. A las 12:43 UTC Render servía el bundle con el aviso y readiness `UP`. El aviso no se probó con una sesión real en Render. Sin tarea siguiente: [STATUS](../STATUS.md) espera el próximo pedido del dueño.

## Prompts de salida

Revisión.

```text
Actuá como frontera reviewer de T-114 en MatiasNicolasAcevedo/devnotes. Sesión nueva, independiente de la autora.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-114-hosting-block-notice.md y client/AGENTS.md.
PRECONDICIÓN: gh pr view 119 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefOid,headRefOid,statusCheckRollup muestra OPEN, lista, base 7bad863, fuentes 323c04d con solo documentación posterior y verify-required SUCCESS.
ACCIÓN: 1) Auditar el diff, en especial que un 403 del servidor conserve la renovación de CSRF. 2) Repetir las pruebas dirigidas según riesgo. 3) Si aprueba, publicar la transición a mergeable, esperar la CI del HEAD final, comentar APROBADO con ambos SHA, hacer squash ligado al HEAD y confirmar MERGED. Si hay hallazgos, devolverlos al implementer.
GATE: diario. FULL y STARTER diferidos por el dueño.
SALIDA: veredicto y estado verificado del PR. Terminar con el prompt siguiente de STATUS completo.
```
