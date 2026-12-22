# Estado de devnotes

| Campo | Valor |
|---|---|
| Tarea y contrato | [T-114](tasks/T-114-hosting-block-notice.md) · Aviso cuando el firewall del hosting bloquea un guardado |
| Estado | `in_review` |
| Siguiente acción | Revisión independiente de la PR #119 y merge, pedido por el dueño en la sesión del 2026-12-22. |
| Rama / PR | `codex/t-114-hosting-block-notice` · [PR #119](https://github.com/MatiasNicolasAcevedo/devnotes/pull/119) · Fuentes `323c04d` sobre `7bad863`. |

Modo `FRONTERA_CONTINUA`. [T-113](tasks/T-113-note-clipboard.md#cierre-y-siguiente-tarea) quedó `done` tras PR #118 MERGED. Aceptación de T-113 y S-119 pendiente del dueño.

Piloto de IA aprobado con cinco destinos: Groq 20B/120B, Workers AI 20B/120B y Gemini 3.1 Flash-Lite. El usuario elige y confirma otro destino. [Decisión y cierre observable](tasks/T-094-ai-workspace.md#decisión-de-alcance-del-dueño). FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Pendientes del dueño

| Tema | Qué falta |
|---|---|
| Base productiva en Render | La base actual no tiene datos productivos y se descarta ([decisión del 2026-11-28](AUTONOMY.md#modo-y-decisiones-vigentes)). [T-109 MERGED](tasks/T-109-s118-integrated-gate.md#cierre-y-siguiente-tarea). El dueño ya puede recrear PostgreSQL 18 Free vacío en Virginia y actualizar `SPRING_DATASOURCE_*`. Después registra el SHA desplegado, el vencimiento del panel, readiness `UP` y login. Desde ahí rige el [procedimiento de respaldo y reemplazo](DEPLOYMENT.md#respaldo-y-reemplazo-de-postgresql-free) |
| Sonda interna en Render | Ensayo pendiente de autorización expresa sobre SHA y ventana. [Receta](DEPLOYMENT.md#ensayo-de-la-sonda-interna-en-render-free) |
| Firewall de Render | Enviar a support@render.com el [pedido de excepción](DEPLOYMENT.md#firewall-de-render). Hasta que lo acepten, los textos con `${env:…}` no se guardan en Render |
| Vídeos de T-110 | Revisar el tráiler compacto, el tráiler v3 y la demo narrada en las rutas locales de [T-110](tasks/T-110-refresh-product-videos.md). Decidir su publicación y, si cambian, los enlaces de `/demo` |
| Sesión persistente (T-099) | Verificar en sus dispositivos, con Google real, que la sesión se conserva tras cerrar el navegador y tras un despliegue |
| SP-06 | Prueba en Android físico con teclado real y zoom nativo; en S-118 incluye la barra pegada al teclado de T-107 |
| Limpieza local | Hay decenas de worktrees en `.orchestrator/`, ramas locales ya mergeadas y siete stashes viejos. Listarlos y decidir cuáles se borran; ningún agente los elimina sin esa decisión |

Render: Auto-Deploy **On Commit** para `main`; cada merge despliega, también los documentales.

## Gates diferidos

| Dato | Valor |
|---|---|
| Último integrado válido | FULL local del 2026-11-15 sobre `398801f` ([T-069](tasks/T-069-ocr-workspace.md#evidencia-del-full-de-cierre)); STARTER de T-068 conservado |
| Mergeado desde entonces | T-070 (recorrido E2E de OCR), T-074 (navegación de Imagen), T-071 y T-092 (documentales), la adopción documental del flujo, el encadenamiento del lote hasta T-085 y T-093 a T-096 (IA Free, tráiler y demo narrada), T-101 a T-108 (Notas, versiones, Historial, móvil y XLSX v5), T-109 (cierre del integrado), T-110 (vídeos y tour de demo), T-111 (herramienta de IA), T-112 (corte de línea) y T-113 (aviso de pegado) |
| Corte acumulado | Desde `7aa8946` hasta el HEAD de `main` que indique el dueño ([TESTING](TESTING.md#corte-acumulado-vigente)). El FULL/STARTER de I5 sigue diferido |
| Cierre S-118 | STARTER ejecutado una sola vez el 2026-11-30 sobre `868ab94` (fuentes de `16bf7b4`), exit 1 en backend. El 2026-12-01 cerraron por etapa backend y cliente completos, tooling y los 49 fallos del Playwright completo. Candidato técnico `35a5044`. [Evidencia y SHA de cada suite](tasks/T-109-s118-integrated-gate.md#checkpoint-vigente) |
| Orden del dueño | El 2026-11-28 el dueño ordenó correr el integrado STARTER (incluye FULL) **una sola vez, al terminar T-108**, sobre el corte acumulado de `main`, y corregir sus fallos en T-109 ([AUTONOMY](AUTONOMY.md#modo-y-decisiones-vigentes)). Cubre V8 a V12, Compose, Spring Session JDBC y el corte de Notas, incluidos el retiro de rutas y el permiso de fragmentos de IA de T-106. Ninguna tarea anterior lo ejecuta |

### Prompt de la siguiente sesión

```text
Actuá como frontera reviewer de T-114 en MatiasNicolasAcevedo/devnotes. Sesión nueva, independiente de la autora.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-114-hosting-block-notice.md y client/AGENTS.md.
PRECONDICIÓN: gh pr view 119 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefOid,headRefOid,statusCheckRollup muestra OPEN, lista, base 7bad863, fuentes 323c04d con solo documentación posterior y verify-required SUCCESS.
ACCIÓN: 1) Auditar el diff, en especial que un 403 del servidor conserve la renovación de CSRF. 2) Repetir las pruebas dirigidas según riesgo. 3) Si aprueba, publicar la transición a mergeable, esperar la CI del HEAD final, comentar APROBADO con ambos SHA, hacer squash ligado al HEAD y confirmar MERGED. Si hay hallazgos, devolverlos al implementer.
GATE: diario. FULL y STARTER diferidos por el dueño.
SALIDA: veredicto y estado verificado del PR. Terminar con el prompt siguiente de STATUS completo.
```
