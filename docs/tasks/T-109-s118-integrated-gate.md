---
id: T-109
status: done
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

Frontera reviewer independiente · Codex desktop (GPT-6, variante y esfuerzo no expuestos), PowerShell, Git Bash, GitHub CLI y Docker. Base publicada `16bf7b447d499654a33dbdffa807341bd8929152`, HEAD técnico revisado `c66c9f367b0cf2f6dbc61446c9fd9b231e4a9e65`. `git fetch origin main codex/t-109-s118-integrated-gate` y `gh pr view 112 --repo MatiasNicolasAcevedo/devnotes` salieron 0. PR abierto, listo, HEAD igual al remoto, `verify-required` verde y sin conversaciones de revisión abiertas. Esta transición modifica documentación. El diff revisado cambia la UI y aísla la tarea periódica, con el contrato de API, permisos y persistencia de S-118.

Se cotejaron las huellas de STARTER y Playwright, los resultados por caso y proyecto, los logs de retoma, las capturas ficticias y el cleanup. STARTER original exit 1. El árbol técnico publicado coincide con `35a5044`, el servidor con `5ccff5b`, el harness B1 con `2b37110` y las fuentes de aplicación del recorrido visual con `dcbb7ac`. `DailyTablesDropMigrationIT` pasó 2/2 en la retoma del backend, con base vacía y actualización desde V11 preservando las demás tablas y filas.

| Gate dirigido sobre el HEAD revisado | Resultado |
|---|---|
| `docker compose --env-file .env.example --profile verify run --rm server-tests ./mvnw -B -ntp verify -Dtest=ServiceActivitySchedulerTest -Dit.test=ReferenceItemMigrationIT,ServiceActivitySchedulerIT,NoteVersionRetentionIT,*Portability*IT -Djacoco.skip=true` en `starter-verify-t109-review-cdx` | Exit 0, Surefire 20/20 y Failsafe 59/59 con PostgreSQL 18.6. Retención en scheduler propio, V1 a V12 y negativos de XLSX v5 |
| `npm run typecheck` y `npx vitest run --maxWorkers=1 src/app/AppRoutes.test.tsx src/features/notes/NotesWorkspace.test.tsx src/features/notes/history src/features/side-reading/ReadingWorkspace.test.tsx` en contenedor de revisión | Exit 0, 50/50 en 5 archivos. La comparación de Historial coincidió con la base también en 14.641 pares cortos, con y sin repetidos |
| `bash scripts/e2e.sh --grep 'notes tabs:.*(title\|rename\|save)\|header\|readiness\|portability:' --project desktop` en `starter-e2e-t109-review-cdx` | Exit 0, 3 casos verdes y 5 omisiones del proyecto móvil. Portabilidad v5, editor compacto y navegación de visitantes |
| `bash scripts/e2e.sh --grep 'keeps the active close control\|keeps the header inside\|T-050: visitor' --project mobile` en `starter-e2e-t109-review-phone-cdx` | Exit 0, 5/5. Cierre de pestaña, cabecera a 320/360/375 px y readiness real |
| `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD`, `bash scripts/verify.sh --policy origin/main` | Exit 0. Clasificación informativa `FULL/STARTER` |

Cleanup de los tres proyectos de revisión comprobado por labels exactos: 0 contenedores, 0 volúmenes, 0 redes. Pendiente al publicar esta transición: verificar CI sobre su nuevo HEAD, registrar aprobación ligada al HEAD y a la base, y confirmar el squash en GitHub. La recreación en Render corresponde al dueño después de MERGED.

### Evidencia de implementación

Frontera implementer de cierre, Codex desktop (GPT-6, variante y esfuerzo no expuestos), PowerShell, Git Bash, GitHub CLI y Docker 28.5.1. El contrato conserva las APIs, los permisos y el esquema de S-118. Se documentará el impacto de cada arreglo que se requiera.

`gh pr view 111 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` exit 0: MERGED el 2026-11-30 a las 22:17:32 UTC, squash `16bf7b447d499654a33dbdffa807341bd8929152`. Tras `git fetch origin main`, `git merge-base --is-ancestor <squash> origin/main` en Git Bash exit 0. Base del PR y fuentes del corte: `16bf7b447d499654a33dbdffa807341bd8929152`. Extremo histórico acumulado: `7aa8946e727cfadbd2552588eef31cbe07594f00`.

Corrida única de STARTER sobre HEAD `868ab941435c03cd598e80110a0ad754ccd5d2ca`, árbol `720e73cff5ad3c20f6a64a9c901c0e8646e7cba8`, base `16bf7b4`, congelados y con la misma huella antes y después. Docs exit 0 (8 s), backend exit 1 (1386 s). Surefire 657/657. Failsafe 260 casos, 1 falla y 21 errores: una expectativa de migración V7 y tres clases de actividad que no pudieron iniciar el contexto. STARTER exit 1. Cliente, tooling y E2E quedaron sin iniciar por el corte al primer fallo. Cleanup de `starter-verify-t109` y `starter-e2e-t109` verificado 0/0/0. Log local `.orchestrator/t109-evidence/starter.log` desde el checkout original.

El [PR #112](https://github.com/MatiasNicolasAcevedo/devnotes/pull/112) pasa a revisión independiente. Candidato técnico `35a5044d589d75f252408973cc9d47cd48f44a56`, árbol `774a5d945fcf9590a57693af4cc38e2b546ecf25`. Logs locales en `.orchestrator/t109-evidence/` desde el checkout original.

| Etapa | Exit y evidencia |
|---|---|
| Backend completo en la copia D, `tooling.log` | Sobre `5ccff5b`, con las mismas fuentes del servidor que el candidato. Maven `./mvnw -B -ntp spotless:check clean verify`, exit 0, Surefire 657/657, Failsafe 260/260 con PostgreSQL 18.6 y JaCoCo conforme. La repetición directa anterior registró timeouts de HTTP bajo carga; se detuvo su runner y limpió el proyecto. De las dos corridas directas quedaron 0 de 46 IDs de Testcontainers registrados. |
| Cliente de aplicación | `client-header.log` salió 0 en typecheck, ESLint, Prettier, 795/795 con cobertura y build. Se usó un worker para reducir la contención y se conservaron los plazos y umbrales. Después de separar las aserciones de lectura lateral, `client-tail-directed.log` pasó 21/21 sobre el candidato. |
| Cliente de la copia D | La copia inicial construyó sobre `5ccff5b` y su cliente falló. La repetición en copia limpia con un worker pasó 794/795 y agotó el plazo de un escenario largo. El cliente de la copia final `35a5044` pasó en `tooling-d-final.log`. Exit 0, 58 archivos y 797/797 casos con cobertura, typecheck, lint, Prettier y build. Un worker y el mismo plazo por escenario. Cleanup exit 0. |
| Tooling | Sonda, inicializador, guardias, fallos y señales, copia local y proxies de autenticación exit 0 en `tooling.log` y `tooling-rest.log`. Retomas nginx y Vite sobre `2b37110`, exit 0 cada una en `tooling-nginx-fixed.log` y `tooling-vite-fixed.log`. Ambas comprobaron sesión persistente tras reinicio, reconstrucción y reapertura del volumen. Vite comprobó HMR y restauró la fuente. |
| Playwright completo | `e2e-full.log` exit 1 en 6217 s, sobre `5ccff5b`, árbol `1e372b88dd2f01158b3d2ca5b46e165a15ee8f2f` verificado antes y después. 139 resultados: 78 verdes, 49 rojos y 12 omitidos por proyecto. Los 49 rojos tienen retoma verde en el mismo proyecto, cotejados en `e2e-coverage.txt`. Los últimos dos móviles, portabilidad y lectura lateral, pasaron 2/2 en `e2e-mobile-last.log`, exit 0. |
| Playwright de retoma | Colecciones de logs `e2e-desktop-*.log`, `e2e-mobile-*.log`, `e2e-ready-width-*.log` y `e2e-ai-header.log`. El tour, reinicio/revocación, recuperación de BD y respaldo v5 tuvieron verde en ambos proyectos. Pasaron la tanda de cabecera a 320, 360 y 375 px, y las sondas de layout por ancho en ambos proyectos. |

Recorrido Chromium con PostgreSQL/OIDC ficticios, `starter-e2e-t109-visual`, exit 0 en `visual-final.log` sobre `dcbb7ac` con las mismas fuentes de aplicación que el candidato. A 1280 px se cotejó la tira y el panel con la maqueta 01 y la vista de Historial en dos columnas con la 02. A 375 px se cotejaron la tira y el panel inferior, el teclado simulado y la confirmación de borrado con 03 a 06. Historial mostró lista, retención y detalle a pantalla completa al cotejar con 07. Exportar no tiene maqueta propia: a ambos anchos se cotejó AC-14, el alcance en Datos de la cuenta y la descarga exitosa `.xlsx`, sin desborde horizontal. Las capturas ficticias están en `.orchestrator/t109-evidence/visual/`. El recorrido visual usa emulación de teclado y el ensayo Android físico SP-06 corresponde al dueño.

## Correcciones significativas

| Evidencia | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| STARTER (original) | `ReferenceItemMigrationIT` exigía V7. El arranque de tres clases de actividad enviaba la limpieza periódica al scheduler de sondas de una sola ejecución | Afirmar V1 a V12, conservando identidad y checksum. Asignar scheduler propio a la retención | STARTER exit 1. Backend corregido exit 0 en la copia D |
| Cliente (diagnóstico) | ESLint detectó un argumento sobrante. Fixtures de Imagen y Voz aún consultaban Diario. El LCS hacía el recorrido cuadrático con cero o una coincidencia inequívoca | Mantener el tipo de callback, usar las rutas y esquema de Notas y resolver esos casos de comparación en tiempo lineal | Suite previa exit 1, 42 fallas. Dirigidas 108/108 y 9/9 archivos, exit 0. Cliente completo exit 0 antes de separar el último escenario |
| Visual y E2E móvil | A 375 px la tira se cortaba en x=320.20 y la × de la pestaña activa renombrada terminaba en x=425.61 | Desplazar la pestaña completa en móvil tras seleccionar o confirmar el título | Regresión E2E rojo exit 1, filtro `notes tabs:` móvil 8/8 exit 0. Recaptura exit 0, extremo de la × en x=318.61 |
| `e2e-legacy-red` / Playwright completo | Los recorridos conservaban selectores del Diario, formatos XLSX v1/v4 y una expectativa de un solo dato en almacenamiento local | Migrar los mismos escenarios a Notas, v5, rechazo v1 y las dos preferencias permitidas. Cubrir restauración, permisos, conflictos y escritura concurrente en los dos espacios | Resultados en ambos proyectos en el checkpoint |
| Playwright completo y retoma | Notas sin sesión omitía el encabezado principal, lo que impedía comprobar el layout de visitante, la expiración y la recuperación de base | Restaurar encabezado accesible y conservar el aviso de inicio de sesión | Rojo reproducido en layout de los tres flujos. Retomas de acceso, sesión y recuperación en verde en ambos proyectos |
| Playwright móvil | La cabecera de IA medía 380 px a 360 px por la suma de mínimos del selector y sus controles | Extender el selector de espacio compacto a las vistas angostas | `e2e-ai-header.log` 4/4, exit 0. Recaptura visual exit 0 |
| Tooling B1 | El navegador de nginx y Vite esperaba 401 tras reiniciar Spring, aunque V10 conserva la sesión en PostgreSQL | Exigir 200 con la sesión guardada, manteniendo el cotejo de identidad y la comprobación de recuperación | `tooling-nginx-fixed.exit` y `tooling-vite-fixed.exit`, ambos 0 |
| Playwright de layout | Una sola solicitud retenida durante seis tamaños podía agotar el plazo normal y perder el estado Conectando | Usar una solicitud real por ancho, liberarla al terminar y verificar conexión | `e2e-ready-width-desktop.exit` y `e2e-ready-width-mobile.exit`, ambos 0 |
| Portabilidad y lectura lateral | El caso móvil de portabilidad trataba la barra desplazable como fija. El E2E de lectura lateral buscaba el selector retirado. El test de componente largo alcanzaba su plazo en la copia | Verificar cada control desplazable con el helper propio de Notas, comprobar el menú vigente y separar ancho, foco y guarda del borrador en tres escenarios | Rojo en Playwright completo y copia. Componente dirigido 21/21, E2E móvil 2/2 y copia final 797/797 |

## Prompts de salida

El prompt vigente se registra en [STATUS](../STATUS.md#prompt-de-la-siguiente-sesión). Tras aprobación y merge, el reviewer confirma el SHA del squash y pasa al dueño la recreación de la base vacía conforme a [AUTONOMY](../AUTONOMY.md#modo-y-decisiones-vigentes).

## Cierre y siguiente tarea

Conciliación del 2026-12-01. `gh pr view 112 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` exit 0: MERGED el 2026-12-01 a las 13:56:22 UTC, squash `113380b8f0bd154c23b0a53f2e971d6bce30721a` en `origin/main`. El dueño ya puede recrear la base vacía. [T-110](T-110-refresh-product-videos.md) prepara los dos vídeos con un stack local independiente.

Cierre técnico del 2026-12-01. El gate diario documental pasó con `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main`, todos exit 0 y clasificación `policy=FULL`, `profile=STARTER`. El corte acumulado clasifica igual. Los proyectos Compose del cierre quedaron 0/0/0 por label exacto. El gate del corte queda documentado por etapas con el exit original y las retomas sobre los SHA indicados. La revisión y el squash corresponden a la sesión independiente.
