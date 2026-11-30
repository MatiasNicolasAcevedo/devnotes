# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-106](tasks/T-106-retire-daily.md) · sexta de [S-118](specs/S-118-notes-tabs.md) |
| Estado | `changes_requested` |
| Siguiente acción | Frontera implementer corrige los dos hallazgos de lectura lateral en el PR #109 |
| Rama / PR | `codex/t-106-retire-daily` desde `main` · [PR #109](https://github.com/MatiasNicolasAcevedo/devnotes/pull/109) |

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
Actuá como frontera implementer de corrección de T-106 en MatiasNicolasAcevedo/devnotes, en una sesión nueva. Primera ronda de correcciones. Conservá la rama codex/t-106-retire-daily y el PR #109.
LEER: AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Retiro del Diario), docs/specs/S-115-side-reading.md y el checkpoint de docs/tasks/T-106-retire-daily.md.
PRECONDICIÓN: después de git fetch origin main codex/t-106-retire-daily, gh pr view 109 --repo MatiasNicolasAcevedo/devnotes --json state,headRefOid,baseRefOid debe confirmar OPEN, headRefOid igual a git rev-parse origin/codex/t-106-retire-daily y baseRefOid igual a git rev-parse origin/main. El checkpoint y el comentario CAMBIOS REQUERIDOS deben corresponder a la revisión de 5038f986365576eedbecf9c7c8cb5abe07a14768.
ACCIÓN: corregí los dos hallazgos de lectura lateral. (1) Con una nota abierta al lado, un refetch que devuelve una revisión nueva debe actualizar juntos título, texto de solo lectura y texto copiado, sin cambiar el borrador que se está escribiendo. (2) El selector debe distinguir versiones de una misma nota guardadas el mismo día, incluidas dos del mismo minuto, y cada opción debe abrir su propio versionId y contenido en «Ver consulta». Agregá evidencia de regresión roja y verde para ambos casos.
GATE: repetí componentes, typecheck, IT dirigido y E2E «side reading:|ai workspace:» desktop con namespace propio, docs-check, diff-check y verify-required sobre el HEAD publicado. FULL/STARTER: DIFERIDO POR EL DUEÑO.
SALIDA: correcciones publicadas en el mismo PR y prompt para una segunda revisión independiente con HEAD, base y gate comprobables.
```
