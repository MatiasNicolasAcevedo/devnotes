# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-103](tasks/T-103-unified-note-editor.md) · tercera de [S-118](specs/S-118-notes-tabs.md) |
| Estado | `changes_requested` |
| Siguiente acción | Frontera implementer corrige la pérdida de contenido con Enter y verifica la restauración XLSX de listas en el mismo PR |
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
Frontera implementer de corrección de T-103 en MatiasNicolasAcevedo/devnotes, sesión nueva, para los hallazgos de la primera revisión del PR #106. Leé AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Editor único), media/design/notes-tabs/README.md y el checkpoint de docs/tasks/T-103-unified-note-editor.md.
PRECONDICIÓN: gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid confirma OPEN, isDraft=false y base 727f6ab4b01863b66ee657f4fd9ff3c682f7a227. Comprobá que el HEAD coincide con la rama remota codex/t-103-unified-note-editor y contiene el cierre documental de esta revisión sobre 0aa40d4579491ea6cba0ffd941f7294494a03044. Si cambiaron las fuentes o la base, devolvé el estado vigente.
ACCIÓN: agregá primero pruebas rojas para Enter al final de un párrafo que contiene una referencia seguida de tres guiones y al final de un párrafo con «constructor». Corregí el conversor compartido para que solo reconozca un comando exacto de texto sin marcas ni átomos. Conservá los cuatro anchos y sus regresiones en Diario y Libres. Diagnosticá el vencimiento del recorrido XLSX de listas y verificá las tres restauraciones del checkpoint con API, PostgreSQL y OIDC ficticio. Conservá los plazos, reintentos y aserciones. Registrá evidencia y publicá la corrección en la misma rama y el mismo PR.
GATE: diario, con las pruebas de componente, typecheck, E2E «notes editor:|free-notes:» desktop en proyecto propio, docs-check y verify-required del nuevo HEAD. FULL/STARTER: DIFERIDO POR EL DUEÑO.
SALIDA: HEAD/base verificados, resultados y prompt de frontera reviewer independiente para la segunda y última ronda.
```
