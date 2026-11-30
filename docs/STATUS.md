# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-107](tasks/T-107-mobile-notes.md) · séptima de [S-118](specs/S-118-notes-tabs.md) |
| Estado | `changes_requested` |
| Siguiente acción | Frontera implementer corrige B3 y B4 en el PR #110. El dueño conserva la aceptación y el cierre |
| Rama / PR | `codex/t-107-mobile-notes` desde `main` · [PR #110](https://github.com/MatiasNicolasAcevedo/devnotes/pull/110) |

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
Actuá como frontera implementer de corrección de T-107 en MatiasNicolasAcevedo/devnotes. Sesión nueva en codex/t-107-mobile-notes, mismo PR #110.
LEER: AGENTS.md, client/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/AUTONOMY.md, docs/specs/S-118-notes-tabs.md (Teléfono) y docs/tasks/T-107-mobile-notes.md (checkpoint y hallazgos de ronda 2).
PRECONDICIÓN: ejecutá git fetch origin main codex/t-107-mobile-notes y gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,headRefOid,baseRefOid. Confirmá OPEN, HEAD igual a origin/codex/t-107-mobile-notes, base igual a origin/main y STATUS remoto con este prompt. Confirmá que git merge-base --is-ancestor 617b21ba5e2de2582c1c3c46b7b228f252ff1ba3 origin/codex/t-107-mobile-notes sale 0.
ACCIÓN: agregá regresiones dirigidas y demostralas rojas antes de corregir. B3: desde «Todas las notas → Acciones → Renombrar», enfocar el título de la nota activa, editarlo, guardar y comprobar que el título persiste. Conservá el recorrido de la nota inicialmente cerrada. B4: con IA habilitada en Personal y una nota abierta, verificá a 320, 360 y 375 px que la cabecera entra sin desborde del documento, Cuenta y acciones son accesibles, los objetivos miden al menos 44 × 44 px e IA abre el selector de proveedor y modelo. Limitá el cambio de producto a B3 y B4.
GATE: repetí las pruebas de componentes, typecheck y los filtros E2E de ronda 2 con namespaces propios. Incorporá las sondas temporales de renombrado y cabecera como regresiones permanentes y repetí SP-06 y el filtro de Historial. Ejecutá docs-check, git diff --check y verify.sh --policy origin/main como clasificación informativa. Confirmá verify-required en SUCCESS para el HEAD publicado que entregás al dueño. FULL/STARTER: DIFERIDO POR EL DUEÑO.
SALIDA: publicá en el mismo PR, registrá comandos, resultados, HEAD y base, y dejá en STATUS el prompt de aceptación final del dueño, con el squash sujeto a gate verde sobre el SHA exacto del PR. El dueño conserva el cierre en una sesión distinta. El ciclo de revisión independiente terminó en la ronda 2. T-108 queda pendiente hasta que gh pr view 110 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirme MERGED con fecha y SHA válidos.
```
