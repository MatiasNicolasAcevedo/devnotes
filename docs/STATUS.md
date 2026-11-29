# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-103](tasks/T-103-unified-note-editor.md) · tercera de [S-118](specs/S-118-notes-tabs.md) |
| Estado | `changes_requested` |
| Siguiente acción | Frontera implementer ejecuta la corrección excepcional de Copiar nota y del E2E en el mismo PR |
| Rama / PR | `codex/t-103-unified-note-editor` desde `main` · [PR #106](https://github.com/MatiasNicolasAcevedo/devnotes/pull/106) |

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
| Mergeado desde entonces | T-070 (recorrido E2E de OCR), T-074 (navegación de Imagen), T-071 y T-092 (documentales), la adopción documental del flujo, el encadenamiento del lote hasta T-085 y T-093 a T-096 (IA Free, tráiler y demo narrada), T-101 y T-102 (documento de nota y versiones) |
| Corte acumulado | Desde `7aa8946` hasta el HEAD de `main` que indique el dueño ([TESTING](TESTING.md#corte-acumulado-vigente)). El FULL/STARTER de I5 sigue diferido |
| Orden del dueño | El 2026-11-28 el dueño ordenó correr el integrado STARTER (incluye FULL) **una sola vez, al terminar T-108**, sobre el corte acumulado de `main`, y corregir sus fallos en T-109 ([AUTONOMY](AUTONOMY.md#modo-y-decisiones-vigentes)). Cubre V8 a V12, Compose, Spring Session JDBC y el corte de Notas. Ninguna tarea anterior lo ejecuta |

### Prompt de la siguiente sesión

```text
Actuá como frontera implementer de la corrección excepcional de T-103 en MatiasNicolasAcevedo/devnotes. Sesión nueva.
LEER: AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/AUTONOMY.md, docs/agents/implementer.md, docs/tasks/T-103-unified-note-editor.md (checkpoint vigente) y docs/specs/S-118-notes-tabs.md (Editor único).
PRECONDICIÓN: gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, base 727f6ab4b01863b66ee657f4fd9ff3c682f7a227 y verify-required verde. Confirmá que el HEAD publicado es el commit de decisión documental, hijo de cf2fcf4a0ef34738f0f288fce6672bbe5931973c, en codex/t-103-unified-note-editor. Si difiere, conciliá el estado vigente antes de editar.
ACCIÓN: en el PR #106, agregá una prueba de componente que falle con la nota que contiene solo una referencia visible. Hacé que «Copiar nota» copie @Título y use [Referencia no disponible] si no se puede resolver. Verificá en verde ambos casos. Diagnosticá los dos vencimientos de notes-editor.spec.ts: el botón de vista previa tras recargar y el campo URL tras Ctrl+K. Usá la evidencia del E2E y el antecedente de selección asíncrona en Diario para elegir la corrección mínima. Conservá aserciones, plazos y reintentos.
GATE: diario dirigido de T-103 con el caso de portapapeles, typecheck, E2E «notes editor:|free-notes:» desktop completo, docs-check, diff-check, perfil informativo y verify-required verde del HEAD publicado. FULL/STARTER: DIFERIDO POR EL DUEÑO.
SALIDA: publicá la corrección y registrá las causas y los resultados. Dejá en STATUS el único prompt para una sesión frontera reviewer independiente, a cargo de validar los dos pendientes sobre el HEAD/base publicados, repetir el gate dirigido y, si se cumplen las condiciones de AUTONOMY, hacer squash y confirmar MERGED. Si persiste un bloqueo, devolvé la evidencia a frontera o al dueño. T-104 sigue pendiente hasta confirmar MERGED del PR #106.
```
