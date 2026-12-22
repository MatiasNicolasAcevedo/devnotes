# Autonomía del producto

Decisión propia del dueño, **2026-10-20**, respuesta «Apruebo la política propuesta» en la sesión de T-000. No proviene de la plantilla ni del adjunto de producto.

## Repositorio y operaciones

`MatiasNicolasAcevedo/devnotes`, privado, MIT, titular Matias Nicolas Acevedo, base `main`. Remoto `https://github.com/MatiasNicolasAcevedo/devnotes.git`. Sin cambios de visibilidad/licencia/plan/settings/protecciones autorizados. Rama T-000 existente: `chore/t-000-adoption`; siguientes ramas exactas en tareas, prefijo `codex/`.

Frontera y Junie pueden leer Git/PR/CI, crear ramas, editar dentro del contrato, hacer staging explícito, commits, push normal y abrir/actualizar **un PR por tarea** en este repo, o un PR por spec cuando el dueño lo decide. Pueden ejecutar pruebas y stacks Docker propios con datos ficticios y cleanup por labels exactos. Sin push directo a main, force push, bypass, `--admin`, cambios de protecciones ni recursos ajenos. Kit `plantilla/` nunca se versiona, publica, exporta ni borra.

## Modo y decisiones vigentes

**Modo de trabajo: `FRONTERA_CONTINUA`** desde el 2026-11-13. Frontera planifica, implementa y revisa, siempre en sesiones separadas; Junie queda en pausa. «Frontera» es el modelo de máxima capacidad que el dueño abra en la sesión (Codex, Claude Code u otra superficie), sin marca ni versión fijas; se registra el realmente expuesto. Proceso en [WORKFLOW](WORKFLOW.md).

Único lugar para decisiones operativas con fecha. Al caducar se borran de aquí; Git conserva el historial.

| Fecha | Decisión | Vigencia |
|---|---|---|
| 2026-12-22 | T-115. El dueño encarga a una sola sesión todo el proceso: implementación, revisión, PR y merge. Se mantienen el gate diario, `verify-required` verde del HEAD publicado y la base comprobada | Hasta el cierre de T-115 |
| 2026-12-22 | Firewall de Render. El dueño acepta que los textos con `${env:…}` no se guarden en Render y se queda con el aviso de T-114. No se consulta a Render ni se pide una excepción, y no se codifica el cuerpo para esquivar el firewall ([detalle](DEPLOYMENT.md#firewall-de-render)) | Hasta nueva decisión |
| 2026-12-07 | T-112, PR #117. Agotadas las dos rondas, el dueño autoriza a frontera a decidir y aplicar en la misma rama la corrección excepcional de H3. El cierre corresponde a frontera reviewer independiente, en otra sesión y acotado a H3. Exige AC-06 con teclado y portapapeles reales, gate diario sobre las fuentes a integrar, `verify-required` del HEAD publicado, base comprobada y conversaciones bloqueantes resueltas. H1, H2 y las variantes ya verificadas conservan su evidencia | Hasta el cierre del PR #117 |
| 2026-12-07 | T-111, PR #116. Agotadas las dos rondas, el dueño autoriza aplicar la corrección excepcional de H2 en la sesión actual, en el mismo PR. El alcance es mantener el aviso por encima de la barra durante el cambio del teclado, con regresión roja y verde. El dueño acepta y cierra en una sesión distinta, con gate diario verde sobre las fuentes a integrar, `verify-required` del HEAD publicado, base comprobada y conversaciones bloqueantes resueltas | Hasta el cierre del PR #116 |
| 2026-11-30 | T-107, PR #110. Agotadas las dos rondas, el dueño autoriza a frontera implementer a corregir B3 y B4 en el mismo PR. El dueño acepta y cierra en otra sesión, con regresiones dirigidas, gate diario y `verify-required` verde sobre el HEAD a integrar, SHA de base verificado y conversaciones bloqueantes resueltas. El ciclo de revisión independiente concluyó en la ronda 2 | Hasta el cierre del PR #110 |
| 2026-11-16 | Flujo de tres roles: planner, implementer y reviewer que mergea. Correcciones en sesión implementer nueva sobre el mismo PR | Hasta nueva decisión |
| 2026-11-16 | Gate diario con pruebas unitarias y E2E dirigidas. FULL, suite Playwright completa, STARTER, tooling, workflow remoto y cualquier corrida de más de 20–30 minutos quedan diferidos: permiso previo expreso del dueño en la sesión, también en hitos, cierres de lote y revisiones. Los agentes pueden recomendarlos, no iniciarlos ([TESTING](TESTING.md#gates-diferidos)) | Hasta nueva decisión |
| 2026-11-16 | Toda sesión termina con el prompt de la siguiente en STATUS y completo en la respuesta final | Permanente |
| 2026-11-28 | La base PostgreSQL de Render **todavía no tiene datos productivos** y se puede descartar. S-118 no migra ni recupera datos anteriores: las notas diarias se descartan y sus tablas se eliminan (T-108). Al cerrar S-118, después del integrado final, el dueño borra la base de Render y crea una PostgreSQL 18 Free vacía (opera el panel y `SPRING_DATASOURCE_*`). Desde esa base empieza el uso productivo y rige el [procedimiento de respaldo](DEPLOYMENT.md#respaldo-y-reemplazo-de-postgresql-free). Reemplaza la decisión del 2026-11-23 | Hasta crear la base productiva o nueva decisión |
| 2026-11-28 | Orden expresa del dueño: el integrado **FULL y STARTER corre una sola vez, al terminar T-108** (cierre de S-118), sobre el corte acumulado de `main`, y en esa sesión se corrigen sus fallos. Antes de eso ninguna tarea de S-118 lo ejecuta ni lo recomienda como paso intermedio | Hasta el cierre de S-118 |
| 2026-11-29 | El dueño autorizó un solo permiso para compartir fragmentos de Notas con los proveedores habilitados del piloto de IA, en Trabajo y Personal. El interruptor `DEVNOTES_AI_NOTE_EXCERPTS_ENABLED` viene apagado. La activación en un entorno con datos reales requiere que el dueño configure ese entorno | Hasta nueva decisión |
| 2026-11-22 | El cron externo de DevNotes queda autorizado de 07:00 a 01:00 hora argentina | Hasta nueva decisión (confirmado por el dueño el 2026-11-23) |
| 2026-11-16 | Render Auto-Deploy **On Commit** para `main`, incluidos los merges documentales. Los merges no autorizan enviar datos reales, configurar proveedores o secretos, cambiar planes ni disparar deploys manuales | Hasta nueva decisión |
| 2026-11-16 | El plan de un lote se publica en un PR solo documental; el planner lo mergea con la conformidad expresa del dueño en la sesión | Hasta nueva decisión |

### Política general

- Frontera define producto, arquitectura y contratos. Modelo, herramienta y esfuerzo se registran según lo realmente expuesto, sin inventar versión.
- `POR_SESION`: el dueño abre cada sesión con el único prompt de STATUS. Sin dispatcher, instalación, autenticación, delegación ni lanzamiento automático de otro agente. Cada tarea y cada revisión usan sesión nueva; las correcciones vuelven a un implementer en otra sesión.
- Una tarea y un PR en vuelo; máximo cinco ready. Una tarea draft solo por dependencia se habilita al comprobar MERGED y conciliar la anterior. No comenzar otra implementación en la sesión que cierra la anterior.
- Máximo dos rondas de revisión y tres correcciones distintas por bloqueo; después, checkpoint al dueño. Herramienta no expuesta: alternativa local autorizada si demuestra lo mismo; si es indispensable, bloquear sin instalar ni autenticar.
- Si el dueño vuelve a `LOTES_JUNIE`, se registra aquí con fecha y rige el ciclo de lote de WORKFLOW. El proveedor real de voz conserva la habilitación específica de [VOICE-RELEASE](VOICE-RELEASE.md).

## Revisión y merge

`AUTOMATICO_ELEGIBLE`: sesión revisora independiente, nunca autora. Exige PR contra main, diff conforme, HEAD/base publicados, veredicto `APROBADO` ligado a ambos SHA, docs-check, CI `verify-required` success del HEAD vigente, [gate diario](TESTING.md#gate-diario) válido para las mismas fuentes/base y conversaciones bloqueantes resueltas. Ausente/pending/cancelled/skipped no son verde. FULL remoto manual no se requiere por rutina ni está autorizado lanzarlo automáticamente.

Squash ligado al SHA revisado; borrar solo la rama de tarea mergeada. Confirmar `MERGED`, merge SHA y fecha antes de habilitar la siguiente. Cambiar HEAD/base invalida aprobación. Reviewer publica transición documental, espera CI del nuevo HEAD, comenta el veredicto y hace el squash en la misma sesión; no commitea tras aprobar. El siguiente implementer concilia done en su rama nueva. Detalle: [reviewer](agents/reviewer.md), [merger](agents/merger.md) y [TESTING](TESTING.md).

## Configuración efectiva y límites

Consulta propia de frontera 2026-10-20 con gh: privado/MIT/main, permiso push y squash habilitados, sin PR abiertos. Consultar rulesets y protección de main devuelve **HTTP 403**, mensaje de GitHub que exige Pro o repo público para esa función. No hay protección del servidor acreditada ni settings modificados. Las condiciones anteriores son controles obligatorios de agentes; no se anuncian como enforcement de GitHub. Un actor con escritura podría eludirlos; protección futura requiere decisión específica del dueño. La política permite continuar con comprobación explícita, sin reglas heredadas.

El gh y Docker/Git Bash de frontera se comprueban en T-000; no acreditan MCP, shell o permisos Junie. Su siguiente sesión registra modelo/herramienta/esfuerzo expuestos, `/mcp`, `/skills` y sondas saneadas en TOOLS/T-000. No necesita instalar todo el catálogo para comenzar.

## Reservado al dueño

Despliegue/producción, datos reales, Google real, pagos/costos, nuevos permisos, configuración GitHub y herramientas globales requieren decisión específica. Google pendiente externo permite desarrollo local ficticio; no significa Google validado. Nunca leer/imprimir `.env` real, tokens, cookies, claims completos ni datos personales. [ORCHESTRATION](ORCHESTRATION.md) completa la continuidad.
