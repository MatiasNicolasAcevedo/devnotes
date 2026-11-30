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
pr: 112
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

Corrida única de STARTER sobre HEAD `868ab941435c03cd598e80110a0ad754ccd5d2ca`, árbol `720e73cff5ad3c20f6a64a9c901c0e8646e7cba8`, base `16bf7b4`, congelados y con la misma huella antes y después. Docs exit 0 (8 s), backend exit 1 (1386 s). Surefire 657/657. Failsafe 260 casos, 1 falla y 21 errores: una expectativa de migración V7 y tres clases de actividad que no pudieron iniciar el contexto. STARTER exit 1. Cliente, tooling y E2E quedaron sin iniciar por el corte al primer fallo. Cleanup de `starter-verify-t109` y `starter-e2e-t109` verificado 0/0/0. Log local `.orchestrator/t109-evidence/starter.log` desde el checkout original.

El [PR #112](https://github.com/MatiasNicolasAcevedo/devnotes/pull/112) está en borrador. Logs por etapa en `.orchestrator/t109-evidence/` desde el checkout original.

| Etapa o reproducción | Exit y evidencia |
|---|---|
| Backend separado, `server-fix.log` | Exit 1. Durante la superposición de etapas, dos IT de OIDC agotaron tiempos de HTTP. Se detuvo solo el runner de esa repetición. Cleanup exit 0; 46 IDs de Testcontainers de las dos corridas directas, cero restantes. |
| Tooling, `tooling.log` | En ejecución sobre `5ccff5b`. Las sondas de stack y de inicializador pasaron. La copia D repite Maven completo con PostgreSQL sobre fuentes backend idénticas al candidato. Ya pasaron `ReferenceItemMigrationIT` y 10/10 de `ServiceActivityApiIT`. |
| Cliente en host | `client-selected.log` 108/108 en los 9 archivos del primer diagnóstico. `client-host-full.log` 792/795 antes de acotar las consultas de tres tests con fallos al buscar controles asíncronos. `client-narrow.log` 22/22 para esos archivos tras el ajuste. Typecheck, ESLint y Prettier exit 0 en la repetición final. Cobertura y build en ejecución. |
| E2E completo, `e2e-full.log` | En ejecución sobre `5ccff5b`, worktree `.orchestrator/t109` congelado. Completa la etapa que no alcanzó la única invocación STARTER. |
| E2E heredado, `e2e-legacy-red.log` | Exit 1, 5 fallos reproducidos en escritorio: tour, Imagen, referencia, Voz y rechazo de v1. |
| E2E escritorio, `e2e-desktop-fixes.log`, `e2e-desktop-retake.log` | 16/19 y 5/8, exits 1. Pasaron Imagen, Voz, vista previa de referencias, aislamiento, preservación del guardado, rechazo v1, portabilidad y las tres restauraciones de formatos en XLSX v5. Los tres casos que faltaron en la segunda corrida motivaron la retoma de visitante, sesión y tour. `e2e-desktop-guest.log` está en ejecución junto a la recuperación de PostgreSQL. |

Recorrido Chromium con PostgreSQL/OIDC ficticios, `starter-e2e-t109-visual`, exit 0 final. A 1280 px se cotejó la tira y el panel con la maqueta 01 y la vista de Historial en dos columnas con la 02. A 375 px se cotejaron la tira y el panel inferior, el teclado simulado y la confirmación de borrado con 03 a 06. Historial mostró lista, retención y detalle a pantalla completa al cotejar con 07. Exportar no tiene maqueta propia: a ambos anchos se cotejó AC-14, el alcance en Datos de la cuenta y la descarga exitosa `.xlsx`, sin desborde horizontal. Las capturas ficticias están en `.orchestrator/t109-evidence/visual/`. El recorrido visual usa emulación de teclado y el ensayo Android físico SP-06 corresponde al dueño.

## Correcciones significativas

| Evidencia | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| STARTER (original) | `ReferenceItemMigrationIT` exigía V7. El arranque de tres clases de actividad enviaba la limpieza periódica al scheduler de sondas de una sola ejecución | Afirmar V1 a V12, conservando identidad y checksum. Asignar scheduler propio a la retención | STARTER exit 1. Repetición backend en ejecución |
| Cliente (diagnóstico) | ESLint detectó un argumento sobrante. Fixtures de Imagen y Voz aún consultaban Diario. El LCS hacía el recorrido cuadrático con cero o una coincidencia inequívoca | Mantener el tipo de callback, usar las rutas y esquema de Notas y resolver esos casos de comparación en tiempo lineal | Suite previa exit 1, 42 fallas. Dirigidas 108/108 y 9/9 archivos, exit 0. Repetición completa en ejecución |
| Visual y E2E móvil | A 375 px la tira se cortaba en x=320.20 y la × de la pestaña activa renombrada terminaba en x=425.61 | Desplazar la pestaña completa en móvil tras seleccionar o confirmar el título | Regresión E2E rojo exit 1, filtro `notes tabs:` móvil 8/8 exit 0. Recaptura exit 0, extremo de la × en x=318.61 |
| `e2e-legacy-red` / Playwright completo | Los recorridos conservaban selectores del Diario, formatos XLSX v1/v4 y una expectativa de un solo dato en almacenamiento local | Migrar los mismos escenarios a Notas, v5, rechazo v1 y las dos preferencias permitidas. Cubrir restauración, permisos, conflictos y escritura concurrente en los dos espacios | Escritorio dirigido con resultados por caso arriba. Móvil y retoma de tour pendientes |
| Playwright completo y retoma | Notas sin sesión omitía el encabezado principal, lo que impedía comprobar el layout de visitante, la expiración y la recuperación de base | Restaurar encabezado accesible y conservar el aviso de inicio de sesión | Rojo reproducido en layout de los tres flujos. Retoma de los tres en ejecución |

## Prompts de salida

El prompt vigente se registra en [STATUS](../STATUS.md#prompt-de-la-siguiente-sesión). Tras aprobación y merge, el reviewer confirma el SHA del squash y pasa al dueño la recreación de la base vacía conforme a [AUTONOMY](../AUTONOMY.md#modo-y-decisiones-vigentes).

## Cierre y siguiente tarea

Pendientes la comprobación de las etapas corregidas o que STARTER no alcanzó, el cierre del gate diario y la revisión independiente.
