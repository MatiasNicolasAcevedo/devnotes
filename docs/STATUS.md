# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-111](tasks/T-111-ai-tool-in-toolbar.md) · «✦ Consultar con IA» en la barra, sin mover el editor |
| Estado | `ready` |
| Siguiente acción | El dueño revisa el plan de [S-119](specs/S-119-editor-ergonomics.md) en el [PR #115](https://github.com/MatiasNicolasAcevedo/devnotes/pull/115). Con su conformidad expresa se hace el squash. Después, frontera implementer de T-111 en sesión nueva |
| Rama / PR | Plan: `codex/plan-s119-editor-ergonomics` · [PR #115](https://github.com/MatiasNicolasAcevedo/devnotes/pull/115), abierto. Tarea: `codex/t-111-ai-tool-in-toolbar` desde `main` cuando el plan esté MERGED |

Modo `FRONTERA_CONTINUA`. [T-110](tasks/T-110-refresh-product-videos.md#cierre-y-siguiente-tarea) quedó done tras el [PR #114](https://github.com/MatiasNicolasAcevedo/devnotes/pull/114) MERGED (squash `5d9d219`). S-119, del 2026-12-05, tiene dos tareas solo de cliente. [T-111](tasks/T-111-ai-tool-in-toolbar.md) evita que el editor salte al seleccionar. [T-112](tasks/T-112-line-cut.md) corta la fila con Ctrl+X sin selección y espera el MERGED de T-111. [Cola](BACKLOG.md#siguientes--editor-sin-saltos-y-corte-de-línea-s-119-i10--m11).

Piloto de IA aprobado con cinco destinos: Groq 20B/120B, Workers AI 20B/120B y Gemini 3.1 Flash-Lite. El usuario elige y confirma otro destino. [Decisión y cierre observable](tasks/T-094-ai-workspace.md#decisión-de-alcance-del-dueño). FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Pendientes del dueño

| Tema | Qué falta |
|---|---|
| Base productiva en Render | La base actual no tiene datos productivos y se descarta ([decisión del 2026-11-28](AUTONOMY.md#modo-y-decisiones-vigentes)). [T-109 MERGED](tasks/T-109-s118-integrated-gate.md#cierre-y-siguiente-tarea). El dueño ya puede recrear PostgreSQL 18 Free vacío en Virginia y actualizar `SPRING_DATASOURCE_*`. Después registra el SHA desplegado, el vencimiento del panel, readiness `UP` y login. Desde ahí rige el [procedimiento de respaldo y reemplazo](DEPLOYMENT.md#respaldo-y-reemplazo-de-postgresql-free) |
| Sonda interna en Render | Ensayo pendiente de autorización expresa sobre SHA y ventana. [Receta](DEPLOYMENT.md#ensayo-de-la-sonda-interna-en-render-free) |
| Vídeos de T-110 | Revisar el tráiler compacto, el tráiler v3 y la demo narrada en las rutas locales de [T-110](tasks/T-110-refresh-product-videos.md). Decidir su publicación y, si cambian, los enlaces de `/demo` |
| Sesión persistente (T-099) | Verificar en sus dispositivos, con Google real, que la sesión se conserva tras cerrar el navegador y tras un despliegue |
| SP-06 | Prueba en Android físico con teclado real y zoom nativo; en S-118 incluye la barra pegada al teclado de T-107 |
| Limpieza local | Hay decenas de worktrees en `.orchestrator/`, ramas locales ya mergeadas y siete stashes viejos. Listarlos y decidir cuáles se borran; ningún agente los elimina sin esa decisión |

Render: Auto-Deploy **On Commit** para `main`; cada merge despliega, también los documentales.

## Gates diferidos

| Dato | Valor |
|---|---|
| Último integrado válido | FULL local del 2026-11-15 sobre `398801f` ([T-069](tasks/T-069-ocr-workspace.md#evidencia-del-full-de-cierre)); STARTER de T-068 conservado |
| Mergeado desde entonces | T-070 (recorrido E2E de OCR), T-074 (navegación de Imagen), T-071 y T-092 (documentales), la adopción documental del flujo, el encadenamiento del lote hasta T-085 y T-093 a T-096 (IA Free, tráiler y demo narrada), T-101 a T-108 (Notas, versiones, Historial, móvil y XLSX v5), T-109 (cierre del integrado) y T-110 (vídeos y tour de demo) |
| Corte acumulado | Desde `7aa8946` hasta el HEAD de `main` que indique el dueño ([TESTING](TESTING.md#corte-acumulado-vigente)). El FULL/STARTER de I5 sigue diferido |
| Cierre S-118 | STARTER ejecutado una sola vez el 2026-11-30 sobre `868ab94` (fuentes de `16bf7b4`), exit 1 en backend. El 2026-12-01 cerraron por etapa backend y cliente completos, tooling y los 49 fallos del Playwright completo. Candidato técnico `35a5044`. [Evidencia y SHA de cada suite](tasks/T-109-s118-integrated-gate.md#checkpoint-vigente) |
| Orden del dueño | El 2026-11-28 el dueño ordenó correr el integrado STARTER (incluye FULL) **una sola vez, al terminar T-108**, sobre el corte acumulado de `main`, y corregir sus fallos en T-109 ([AUTONOMY](AUTONOMY.md#modo-y-decisiones-vigentes)). Cubre V8 a V12, Compose, Spring Session JDBC y el corte de Notas, incluidos el retiro de rutas y el permiso de fragmentos de IA de T-106. Ninguna tarea anterior lo ejecuta |

### Prompt de la siguiente sesión

```text
Actuá como frontera implementer de T-111 en MatiasNicolasAcevedo/devnotes. Sesión nueva.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/tasks/T-111-ai-tool-in-toolbar.md, docs/specs/S-119-editor-ergonomics.md y client/AGENTS.md.
PRECONDICIÓN: gh pr view 115 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit muestra MERGED con mergedAt y mergeCommit.oid válidos, y docs/tasks/T-111-ai-tool-in-toolbar.md figura status: ready en origin/main. Si el PR 115 sigue abierto, pedir al dueño su conformidad y el merge antes de empezar, y entregar el prompt corregido.
ACCIÓN: 1) Crear codex/t-111-ai-tool-in-toolbar desde main actualizado. Primer commit: T-111 a in_progress, y STATUS al día. 2) Escribir el E2E «ai workspace: consult tool keeps the editor still» y registrar su rojo en desktop. 3) Convertir ConsultAiButton en herramienta de NoteToolbar: en línea tras «Insertar referencia»; en el teléfono, en el extremo fijo de la barra acoplada. Avisos en Snackbar, y quitar el montaje entre la barra y el área de escritura. 4) Agregar los casos de componente de AC-04 y AC-05, correr el gate diario de la tarea (desktop y mobile) y publicar el PR con el checkpoint, los SHA y los comandos con exit.
GATE: diario (dirigidos, E2E filtrado, docs-check). FULL y STARTER están diferidos: no ejecutarlos sin orden expresa del dueño.
SALIDA: PR de T-111 abierto con gate diario verde. Terminar con el prompt del reviewer en STATUS y completo en la respuesta final.
```
