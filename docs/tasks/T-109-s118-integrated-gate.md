---
id: T-109
status: in_progress
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-108]
branch: codex/t-109-s118-integrated-gate
role: implementer
executor: frontier
pr: null
---
# T-109 · Integrado final y ajustes de S-118

## Objetivo

Cerrar [S-118](../specs/S-118-notes-tabs.md) con evidencia del corte de Notas, Historial y XLSX v5. Después del merge y del cierre del integrado, el dueño recrea la base vacía de Render y comienza el uso productivo.

## Alcance y decisiones resueltas

STARTER autorizado una sola vez por el dueño. Incluye el FULL acumulado de aplicación y tooling. Los cambios se limitan a corregir regresiones observadas del corte y del gate, con datos ficticios. Render queda a cargo del dueño.

## Leer antes

- [S-118](../specs/S-118-notes-tabs.md) y [sus maquetas](../../media/design/notes-tabs/README.md).
- [T-108](T-108-xlsx-v5.md#checkpoint-vigente).
- [AUTONOMY](../AUTONOMY.md#modo-y-decisiones-vigentes) y [TESTING](../TESTING.md#cómo-se-ejecuta-un-integrado-ordenado-por-el-dueño).
- AGENTS de la capa que se corrija.

## Archivos y pasos

1. Conciliar T-108, crear esta tarea y congelar las fuentes del corte de main.
2. Ejecutar STARTER y registrar SHA/base, huella, exit, suites y cleanup.
3. Reproducir cada fallo antes del arreglo y validar las etapas afectadas o pendientes. Recorrer los tres destinos a ambos anchos.
4. Actualizar el registro de gates, aplicar el gate diario del diff final y publicar para revisión independiente.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (raíz) | Resultado esperado |
|---|---|---|---|
| Integrado del corte | PostgreSQL, UI, E2E con API real y tooling | `COMPOSE_ENV_FILES=.env.example COMPOSE_PROJECT_NAME=starter-verify-t109 STARTER_E2E_PROJECT=starter-e2e-t109 STARTER_SERVER_TESTS=container bash scripts/verify.sh --starter` | Exit 0 o fallo registrado y validación de las etapas correspondientes |
| Notas, Historial y Exportar a 1280 y 375 px | Navegador con stack propio | Recorrido visual contra las maquetas y el contrato de S-118 | Resultado por vista y ancho |
| Entrega | Gate diario | `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD`, `bash scripts/verify.sh --policy origin/main` | Exit 0 y clasificación registrada |

## Checkpoint vigente

Frontera implementer de cierre, Codex desktop (GPT-6, variante y esfuerzo no expuestos), PowerShell, Git Bash, GitHub CLI y Docker 28.5.1. El contrato conserva las APIs, los permisos y el esquema de S-118. Se documentará el impacto de cada arreglo que se requiera.

`gh pr view 111 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` exit 0: MERGED el 2026-11-30 a las 22:17:32 UTC, squash `16bf7b447d499654a33dbdffa807341bd8929152`. Tras `git fetch origin main`, `git merge-base --is-ancestor <squash> origin/main` en Git Bash exit 0. Base del PR y fuentes del corte: `16bf7b447d499654a33dbdffa807341bd8929152`. Extremo histórico acumulado: `7aa8946e727cfadbd2552588eef31cbe07594f00`.

Pendiente STARTER. Worktree separado bajo `.orchestrator/t109`. Log local en `.orchestrator/t109-evidence/starter.log` del checkout original. Se verificará ausencia previa y posterior de recursos con los labels de los dos proyectos. El cleanup de recursos propios se hará por label exacto si hiciera falta.

## Correcciones significativas

| SHA | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|

## Prompts de salida

El prompt vigente se registra en [STATUS](../STATUS.md#prompt-de-la-siguiente-sesión). Tras aprobación y merge, el reviewer confirma el SHA del squash y pasa al dueño la recreación de la base vacía conforme a [AUTONOMY](../AUTONOMY.md#modo-y-decisiones-vigentes).

## Cierre y siguiente tarea

Pendientes el integrado, el recorrido visual y la revisión independiente.
