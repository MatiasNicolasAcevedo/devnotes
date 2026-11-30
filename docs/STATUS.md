# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-108](tasks/T-108-xlsx-v5.md) · octava de [S-118](specs/S-118-notes-tabs.md) |
| Estado | `in_review` |
| Siguiente acción | Frontera reviewer verifica el gate diario y revisa el PR en otra sesión |
| Rama / PR | `codex/t-108-xlsx-v5` desde `main` · [PR #111](https://github.com/MatiasNicolasAcevedo/devnotes/pull/111) |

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
| Orden del dueño | El 2026-11-28 el dueño ordenó correr el integrado STARTER (incluye FULL) **una sola vez, al terminar T-108**, sobre el corte acumulado de `main`, y corregir sus fallos en T-109 ([AUTONOMY](AUTONOMY.md#modo-y-decisiones-vigentes)). Cubre V8 a V12, Compose, Spring Session JDBC y el corte de Notas, incluidos el retiro de rutas y el permiso de fragmentos de IA de T-106. Ninguna tarea anterior lo ejecuta |

### Prompt de la siguiente sesión

```text
Frontera reviewer independiente de T-108 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer.
LEER: AGENTS.md, server/AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Retiro del Diario y XLSX v5) y docs/tasks/T-108-xlsx-v5.md.
PRECONDICIÓN: ejecutá git fetch origin main codex/t-108-xlsx-v5 y gh pr view 111 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup. Confirmá OPEN, listo, HEAD igual a origin/codex/t-108-xlsx-v5 y a git log -1 --format=%H origin/codex/t-108-xlsx-v5 -- docs/STATUS.md, base 06eb02eed2b5eeb5e12e9aab63408e378d1ad1e7 igual a origin/main y verify-required COMPLETED/SUCCESS para ese HEAD.
ACCIÓN: revisá las cinco hojas de v5, el rechazo de v1–v4 con IMPORT_UNSUPPORTED_FORMAT, la validación con FreeNoteDocument, el rechazo de la cuenta no vacía y el aislamiento entre cuentas y espacios. Comprobá que V12 elimina solo daily_version y daily_note, que no queda persistencia activa del Diario y que exportar e importar excluyen el historial. Repetí el codec, los IT y el E2E «portability:» desktop con un namespace propio. Si aprobás, hacé squash ligado al HEAD revisado y confirmá MERGED con gh pr view 111 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas.
GATE: gate diario. FULL/STARTER: DIFERIDO POR EL DUEÑO en esta sesión.
SALIDA: veredicto ligado a HEAD/base y prompt vigente. Tras confirmar MERGED, entregá el prompt de cierre de S-118 para T-109 de la tarea.
```
