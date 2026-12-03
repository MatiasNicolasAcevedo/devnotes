# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-110](tasks/T-110-refresh-product-videos.md) · tráiler compacto y demo narrada |
| Estado | `in_review` |
| Siguiente acción | Frontera reviewer independiente revisa el tráiler vertical (38,7 s), la demo narrada (7:21) con los ajustes del dueño del 2026-12-03 y el tráiler v3 de escritorio (46 s), ya publicados por el dueño, más los enlaces nuevos de `/demo`. [Checkpoint](tasks/T-110-refresh-product-videos.md#checkpoint-vigente) |
| Rama / PR | `codex/t-110-refresh-product-videos` desde `main` `9ef8006` · [PR #114](https://github.com/MatiasNicolasAcevedo/devnotes/pull/114), técnicos `4580078` (videos) y `1b76730` (enlaces de `/demo`) |

Modo `FRONTERA_CONTINUA`. [T-099](tasks/T-099-persistent-google-session.md#conciliación) done tras el [PR #101](https://github.com/MatiasNicolasAcevedo/devnotes/pull/101) MERGED (squash `bfd76c2`): la sesión de Google vive en PostgreSQL, 7 días sin actividad o 30 desde cada login. El 2026-11-28 el dueño aprobó el rediseño de Notas en pestañas ([S-118](specs/S-118-notes-tabs.md), [referencia visual](../media/design/notes-tabs/README.md)): ocho tareas, de T-101 a T-108, en [BACKLOG](BACKLOG.md#siguientes--notas-en-pestañas-s-118-i9--m10). [Configuración y evidencia del cron externo](DEPLOYMENT.md#despertador-externo-de-devnotes).

Piloto aprobado con cinco destinos: Groq 20B/120B, Workers AI 20B/120B y Gemini 3.1 Flash-Lite. Gemini 3.8 Flash y OpenRouter Free quedan diferidos. El selector y el compositor muestran disponibilidad, fallos y cuota. El usuario elige y confirma otro destino. [Decisión y cierre observable](tasks/T-094-ai-workspace.md#decisión-de-alcance-del-dueño). FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Pendientes del dueño

| Tema | Qué falta |
|---|---|
| Base productiva en Render | La base actual no tiene datos productivos y se descarta ([decisión del 2026-11-28](AUTONOMY.md#modo-y-decisiones-vigentes)). [T-109 MERGED](tasks/T-109-s118-integrated-gate.md#cierre-y-siguiente-tarea). El dueño ya puede recrear PostgreSQL 18 Free vacío en Virginia y actualizar `SPRING_DATASOURCE_*`. Después registra el SHA desplegado, el vencimiento del panel, readiness `UP` y login. Desde ahí rige el [procedimiento de respaldo y reemplazo](DEPLOYMENT.md#respaldo-y-reemplazo-de-postgresql-free) |
| Sonda interna en Render | Ensayo pendiente de autorización expresa sobre SHA y ventana. [Receta](DEPLOYMENT.md#ensayo-de-la-sonda-interna-en-render-free) |
| Sesión persistente (T-099) | Verificar en sus dispositivos, con Google real, que la sesión se conserva tras cerrar el navegador y tras un despliegue |
| SP-06 | Prueba en Android físico con teclado real y zoom nativo; en S-118 incluye la barra pegada al teclado de T-107 |
| Limpieza local | Hay decenas de worktrees en `.orchestrator/`, ramas locales ya mergeadas y siete stashes viejos. Listarlos y decidir cuáles se borran; ningún agente los elimina sin esa decisión |

Render: Auto-Deploy **On Commit** para `main`; cada merge despliega, también los documentales.

## Gates diferidos

| Dato | Valor |
|---|---|
| Último integrado válido | FULL local del 2026-11-15 sobre `398801f` ([T-069](tasks/T-069-ocr-workspace.md#evidencia-del-full-de-cierre)); STARTER de T-068 conservado |
| Mergeado desde entonces | T-070 (recorrido E2E de OCR), T-074 (navegación de Imagen), T-071 y T-092 (documentales), la adopción documental del flujo, el encadenamiento del lote hasta T-085 y T-093 a T-096 (IA Free, tráiler y demo narrada), T-101 a T-108 (Notas, versiones, Historial, móvil y XLSX v5) |
| Corte acumulado | Desde `7aa8946` hasta el HEAD de `main` que indique el dueño ([TESTING](TESTING.md#corte-acumulado-vigente)). El FULL/STARTER de I5 sigue diferido |
| Cierre S-118 | STARTER ejecutado una sola vez el 2026-11-30 sobre `868ab94` (fuentes de `16bf7b4`), exit 1 en backend. El 2026-12-01 cerraron por etapa backend y cliente completos, tooling y los 49 fallos del Playwright completo. Candidato técnico `35a5044`. [Evidencia y SHA de cada suite](tasks/T-109-s118-integrated-gate.md#checkpoint-vigente) |
| Orden del dueño | El 2026-11-28 el dueño ordenó correr el integrado STARTER (incluye FULL) **una sola vez, al terminar T-108**, sobre el corte acumulado de `main`, y corregir sus fallos en T-109 ([AUTONOMY](AUTONOMY.md#modo-y-decisiones-vigentes)). Cubre V8 a V12, Compose, Spring Session JDBC y el corte de Notas, incluidos el retiro de rutas y el permiso de fragmentos de IA de T-106. Ninguna tarea anterior lo ejecuta |

### Prompt de la siguiente sesión

```text
Frontera reviewer independiente de T-110 en MatiasNicolasAcevedo/devnotes, sesión nueva.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-110-refresh-product-videos.md (checkpoint y aceptación) media/demo/README.md con sus guiones (script.json, trailer.json, GUION.md, STORYBOARD-REDES.md, MATRIZ.md) y media/trailer-v3/README.md con su STORYBOARD.md.
PRECONDICIÓN: gh pr view 114 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,headRefOid,statusCheckRollup confirma OPEN, no draft, base main, HEAD igual a git ls-remote origin codex/t-110-refresh-product-videos y verify-required verde. Los técnicos revisables son 4580078 (videos) y 1b76730 (enlaces de /demo), más los commits documentales posteriores.
ACCIÓN: 1) Revisá el diff (e2e/tests/demo-tour.spec.ts, media/demo/, media/trailer-v3/, client/src/features/demo/ y e2e/tests/demo-page.spec.ts) y el índice sin trailer/ ni build/. 2) Corré los gates dirigidos: COMPOSE_ENV_FILES=.env.example STARTER_E2E_PROJECT=starter-e2e-t110-review bash scripts/e2e.sh --grep "demo tour|demo page" --project desktop, y desde client/ npx vitest --run src/features/demo/DemoPage.test.tsx más npm run typecheck. Comprobá que https://youtu.be/R4tetK-o4qU y https://youtu.be/vudm1yDf_rY son el tráiler v3 y la demo nueva. 3) Mirá y escuchá completos, con y sin sonido, media/demo/build/trailer-redes.mp4, demo.mp4 y media/trailer-v3/renders/devnotes-trailer-v3-16x9.mp4; si faltan, regeneralos con los comandos de cada README (el v3 con npm run check y npm run render). Confirmá en la demo la apertura elegida por el dueño y el paso de importar visible (S37 y S38). 4) Cotejá guion y storyboard, UI real, voz de Sofía, sincronía de subtítulos, dimensiones, duraciones, huellas y datos ficticios con el checkpoint, y que media/trailer-v2 siga sin cambios. 5) Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view.
SALIDA: veredicto con hallazgos o aprobación, confirmación explícita de MERGED en GitHub si corresponde y el prompt del dueño de la tarea.
```
