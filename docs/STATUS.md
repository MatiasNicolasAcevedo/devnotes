# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-111](tasks/T-111-ai-tool-in-toolbar.md) · «✦ Consultar con IA» en la barra, sin mover el editor |
| Estado | `changes_requested` |
| Siguiente acción | Decisión del dueño tras la ronda 2 de 2. H1 cerrado. H2 reproduce un aviso que tapa la barra al cambiar el teclado. [Checkpoint](tasks/T-111-ai-tool-in-toolbar.md#checkpoint-vigente) |
| Rama / PR | `codex/t-111-ai-tool-in-toolbar` · [PR #116](https://github.com/MatiasNicolasAcevedo/devnotes/pull/116). HEAD revisado `e36be67` sobre `main` `d288f72` |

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
Actuá como dueño de T-111 en MatiasNicolasAcevedo/devnotes. Sesión nueva. Se agotaron las dos rondas de revisión.

LEER: AGENTS.md, docs/STATUS.md, docs/AUTONOMY.md, docs/tasks/T-111-ai-tool-in-toolbar.md (checkpoint vigente, H2 y cierre de H1) y R5 de docs/specs/S-119-editor-ergonomics.md.
PRECONDICIÓN: gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,baseRefOid,headRefOid muestra OPEN, listo y base main en d288f72f9802b5e8c548532897a7f2257443512f. El HEAD coincide con git ls-remote origin refs/heads/codex/t-111-ai-tool-in-toolbar. Si cambió, comprobar el estado real y actualizar el prompt.
ACCIÓN: 1) Resolver esta pregunta: ¿autorizás una corrección excepcional de H2 en el mismo PR por frontera implementer en otra sesión, con cierre a cargo del dueño? 2) Si la autorizás, entregar un contrato acotado a mantener el Snackbar por encima de la barra cuando cambia el teclado mientras el aviso está visible. Exigir una regresión roja en e36be67bf5b081000ad8fef89ca5eea0b9ee2100 y verde con el arreglo, con el mismo aviso abierto al pasar el teclado simulado de 260 a 300 px, sin intersección y con «Párrafo» alcanzable. 3) Mantener T-112 pendiente hasta confirmar MERGED.
GATE: diario (dirigidos, E2E desktop y mobile filtrados, docs-check y verify-required del HEAD que se integre). FULL y STARTER están diferidos: no ejecutarlos sin orden expresa del dueño.
SALIDA: decisión explícita del dueño y prompt de la próxima sesión en STATUS y completo en la respuesta final.
```
