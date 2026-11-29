# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-104](tasks/T-104-notes-tabs-cutover.md) · cuarta de [S-118](specs/S-118-notes-tabs.md) |
| Estado | `in_review` |
| Siguiente acción | Frontera reviewer independiente revisa la corrección del PR #107 en ronda 2 |
| Rama / PR | `codex/t-104-notes-tabs-cutover` desde `main` · [PR #107](https://github.com/MatiasNicolasAcevedo/devnotes/pull/107) |

Modo `FRONTERA_CONTINUA`. [T-099](tasks/T-099-persistent-google-session.md#conciliación) done tras el [PR #101](https://github.com/MatiasNicolasAcevedo/devnotes/pull/101) MERGED (squash `bfd76c2`): la sesión de Google vive en PostgreSQL, 7 días sin actividad o 30 desde cada login. El 2026-11-28 el dueño aprobó el rediseño de Notas en pestañas ([S-118](specs/S-118-notes-tabs.md), [referencia visual](../media/design/notes-tabs/README.md)): ocho tareas, de T-101 a T-108, en [BACKLOG](BACKLOG.md#siguientes--notas-en-pestañas-s-118-i9--m10). [Configuración y evidencia del cron externo](DEPLOYMENT.md#despertador-externo-de-devnotes).

Piloto aprobado con cinco destinos: Groq 20B/120B, Workers AI 20B/120B y Gemini 3.1 Flash-Lite. Gemini 3.8 Flash y OpenRouter Free quedan diferidos. El selector y el compositor muestran disponibilidad, fallos y cuota. El usuario elige y confirma otro destino. [Decisión y cierre observable](tasks/T-094-ai-workspace.md#decisión-de-alcance-del-dueño). FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Pendientes del dueño

| Tema | Qué falta |
|---|---|
| Base productiva en Render | La base actual no tiene datos productivos y se descarta ([decisión del 2026-11-28](AUTONOMY.md#modo-y-decisiones-vigentes)). Al cerrar S-118, después del integrado final de T-109, el dueño borra la base de Render, crea una PostgreSQL 18 Free vacía en Virginia y actualiza `SPRING_DATASOURCE_*`. Luego registra el vencimiento del panel (30 días), readiness `UP` y login. Desde ahí rige el [procedimiento de respaldo y reemplazo](DEPLOYMENT.md#respaldo-y-reemplazo-de-postgresql-free). Si la base Free actual vence antes (alrededor del 2026-12-23), se recrea vacía sin respaldo |
| Sonda interna en Render | Ensayo pendiente de autorización expresa sobre SHA y ventana. [Receta](DEPLOYMENT.md#ensayo-de-la-sonda-interna-en-render-free) |
| Sesión persistente (T-099) | Verificar en sus dispositivos, con Google real, que la sesión se conserva tras cerrar el navegador y tras un despliegue |
| SP-06 | Prueba en Android físico con teclado real y zoom nativo; en S-118 incluye la barra pegada al teclado de T-107 |
| Limpieza local | Hay decenas de worktrees en `.orchestrator/`, ramas locales ya mergeadas y siete stashes viejos. Listarlos y decidir cuáles se borran; ningún agente los elimina sin esa decisión |

Render: Auto-Deploy **On Commit** para `main`; cada merge despliega, también los documentales.

## Gates diferidos

| Dato | Valor |
|---|---|
| Último integrado válido | FULL local del 2026-11-15 sobre `398801f` ([T-069](tasks/T-069-ocr-workspace.md#evidencia-del-full-de-cierre)); STARTER de T-068 conservado |
| Mergeado desde entonces | T-070 (recorrido E2E de OCR), T-074 (navegación de Imagen), T-071 y T-092 (documentales), la adopción documental del flujo, el encadenamiento del lote hasta T-085 y T-093 a T-096 (IA Free, tráiler y demo narrada), T-101 a T-103 (documento de nota, versiones y editor unificado) |
| Corte acumulado | Desde `7aa8946` hasta el HEAD de `main` que indique el dueño ([TESTING](TESTING.md#corte-acumulado-vigente)). El FULL/STARTER de I5 sigue diferido |
| Orden del dueño | El 2026-11-28 el dueño ordenó correr el integrado STARTER (incluye FULL) **una sola vez, al terminar T-108**, sobre el corte acumulado de `main`, y corregir sus fallos en T-109 ([AUTONOMY](AUTONOMY.md#modo-y-decisiones-vigentes)). Cubre V8 a V12, Compose, Spring Session JDBC y el corte de Notas. Ninguna tarea anterior lo ejecuta |

### Prompt de la siguiente sesión

```text
Actuá como frontera reviewer independiente de T-104, ronda 2, en MatiasNicolasAcevedo/devnotes. Sesión nueva y distinta de la implementer.
LEER: AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md y el checkpoint de docs/tasks/T-104-notes-tabs-cutover.md.
PRECONDICIÓN: gh pr view 107 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, isDraft false, base 64ceacf28139029db99387de04fd190b53080715 y verify-required SUCCESS. Hacé git fetch origin main codex/t-104-notes-tabs-cutover. Guardá el headRefOid en $reviewHead y comprobá que coincide con origin/codex/t-104-notes-tabs-cutover, que origin/main coincide con la base y que git show -s --format=%P $reviewHead devuelve 44376c2ad5249a0126f192dff80287cc746523b2. El diff entre ese commit de corrección y $reviewHead debe contener solo docs/STATUS.md y docs/tasks/T-104-notes-tabs-cutover.md.
ACCIÓN: revisá los dos hallazgos en el diff de la ronda 2. Comprobá que el DELETE conserva la nota y sus versiones ante una edición concurrente, que exige ver y volver a confirmar la nota actualizada y que funciona con el ACK del autosave propio. Comprobá que Reintentar tras un logout 500 usa la guardia de Cuenta, conserva el borrador con PUT 409 y pospone el segundo POST hasta guardar o descartar. Si aprobás, hacé squash ligado al HEAD revisado según AUTONOMY y confirmá MERGED con gh pr view 107 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit.
GATE: repetí los componentes dirigidos, typecheck, E2E «notes tabs:» desktop con namespace propio, docs-check y diff check. FULL/STARTER: DIFERIDO POR EL DUEÑO.
SALIDA: veredicto de la segunda revisión, estado comprobado del PR y prompt vigente según docs/agents/reviewer.md.
```
