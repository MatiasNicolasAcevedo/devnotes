# Despliegue económico de varias aplicaciones

**Pendiente de decisión del dueño para cada aplicación.** Esta guía es una propuesta técnica: completar contexto, carga prevista, capacidad, presupuesto, proveedor, región y dominio propios antes de aprobar despliegue o gastos. Las decisiones del mantenimiento del starter no autorizan ni aceptan la operación de una copia.

## Piloto de DevNotes en Render Free

Alcance acordado con el dueño el 2026-11-10. Orden decidido ese mismo día: primero la activación y las pruebas de M2-RC1 ([T-039](tasks/T-039-voice-activation.md)), después la portabilidad `.xlsx` ([S-107](specs/S-107-xlsx-portability.md)) y al final este piloto ([S-108](specs/S-108-render-pilot.md), tareas T-046 y T-047). RP-03 usa una nota ficticia en la instancia del piloto. En RP-04 el dueño opera en privado con su exportación local. La creación de recursos, los accesos a GitHub y Render y la configuración de Google se confirman con el dueño al iniciar la prueba.

### Empaquetado

- Un Web Service Docker con React compilado, nginx y Spring Boot. PostgreSQL 18 Free separado, en la misma región, con acceso por red interna y acceso externo deshabilitado. Crear la base al tener la imagen lista porque el plazo de 30 días corre desde su creación. [Red de Render Postgres](https://render.com/docs/postgresql-creating-connecting) y [límites de Free](https://render.com/docs/free#free-postgres).
- Preparar `deploy/render/Dockerfile` multietapa con contexto en la raíz. Reutilizar el flujo `npm ci` y `npm run build` del cliente y el Maven Wrapper con Java 21 del servidor. Mantener las versiones fijadas, copiar insumos explícitos y usar credenciales solo en el entorno de ejecución. Coordinar el inicio, el fallo y la terminación ordenada de los dos procesos. [Docker en Render](https://render.com/docs/docker).
- Adaptar el proxy nginx existente para escuchar en `PORT` y reenviar a Spring en `127.0.0.1:8080`. Mantener React, `/api/`, `/oauth2/`, el callback y `/logout` bajo un único origen público. Conservar la validación de Host, la reconstrucción de `Forwarded`/`X-Forwarded-*` desde configuración confiable, sesión, CSRF y el fallback de rutas de la SPA. Publicar el `GET /actuator/health/readiness` existente, que comprueba Spring y PostgreSQL. [Contrato de origen](adr/0002-google-oidc-session-csrf-and-proxy.md), [puerto de Render](https://render.com/docs/web-services#port-binding) y [health checks](https://render.com/docs/health-checks).

### Prueba local y comandos previstos

Una pasada sobre la imagen final con aproximadamente 512 MB y 0,1 CPU, PostgreSQL 18 aparte y OIDC ficticio. Registrar tiempo hasta readiness y pico de memoria en el arranque y tras guardar una nota. Si el límite falla, aislar Spring para ubicar el consumo antes de reconsiderar el empaquetado. Contrastar la referencia local con las métricas de Render. [Recursos del plan](https://render.com/docs/blueprint-spec) y [métricas](https://render.com/docs/service-metrics).

Ejecutar estos comandos desde un checkout limpio con `deploy/render/compose.smoke.yml`. El stack usa un nombre único y datos descartables. Reservar los puertos de loopback 18080 para la app y 18090 para OIDC. Si el segundo está ocupado, fijar `RENDER_SMOKE_OIDC_PORT` a otro puerto libre. Limpiar volúmenes después de verificar la propiedad y las etiquetas exactas del proyecto de prueba.

```powershell
# Desde la raíz del repo y en la misma terminal durante toda la prueba.
$project = "devnotes-render-smoke-$([guid]::NewGuid().ToString('N').Substring(0, 8))"
$compose = @("compose", "--env-file", ".env.example", "-p", $project,
             "-f", "deploy/render/compose.smoke.yml")
docker @compose up -d --build --wait --wait-timeout 300
curl.exe -fsS http://127.0.0.1:18080/actuator/health/readiness
# Pico de arranque, antes de interactuar con la app.
docker @compose exec -T app cat /sys/fs/cgroup/memory.peak
# Después de guardar una nota ficticia, leer el pico en bytes si está disponible.
docker @compose exec -T app cat /sys/fs/cgroup/memory.peak
# Tras verificar la propiedad de los recursos descartables del proyecto.
docker @compose down --volumes
```

Recargar una ruta interna y verificar que una petición directa a `/api/v1/daily-notes` sin sesión devuelva `401`. En Windows, usar una instancia de Chrome o Edge con perfil temporal y `--host-resolver-rules="MAP host.docker.internal 127.0.0.1"` para que el navegador alcance el OIDC ficticio con el mismo issuer que Spring. Ingresar por el flujo normal, guardar una nota ficticia, ejecutar `docker @compose restart app`, esperar readiness y recuperar la nota con la misma sesión, sin volver a ingresar ([T-099](tasks/T-099-persistent-google-session.md)). La primera vez que se despliega T-099 sobre una versión con sesión en memoria se pide un login más.

Medir el tiempo desde el inicio del contenedor de la app hasta el primer readiness exitoso. El pico del cgroup mide la memoria de ese contenedor. Si el host no expone `memory.peak`, informar el máximo observado con `docker stats` como estimación. Cierre con el gate STARTER por los cambios en Docker y Compose, según [TESTING](TESTING.md#frecuencia-y-alcance-del-gate). [Pico de memoria del cgroup](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html) y [docker stats](https://docs.docker.com/reference/cli/docker/container/stats/).

### Primer deploy y aceptación del dueño

**Nuevo pedido del 2026-11-12:** la observación de una espera aproximada de dos minutos a las 19:20, la ausencia de scheduler interno y el alcance real del polling del navegador se registran en [S-111](specs/S-111-render-daily-availability.md). Allí se comparan alternativas, se define una ventana diaria candidata con corte a medianoche y se fija un ensayo controlado sin pings de observación. Es planificación: no se cambió el servicio ni se acredita que el self-ping evite la suspensión. La receta histórica del piloto sigue debajo; su propuesta de sonda aplazada queda sustituida por ese contrato para el trabajo futuro.

1. Crear PostgreSQL 18 Free y un Web Service Docker Free en la misma región. Quitar las entradas de la lista de IP externas de PostgreSQL para limitarlo a la red interna. Anotar creación y vencimiento de la base y planificar la exportación antes del vencimiento. Conectar el Web Service a `main`, con directorio y contexto en la raíz, `deploy/render/Dockerfile`, health check `/actuator/health/readiness` y auto-deploy desactivado. En el panel privado, cargar `SPRING_DATASOURCE_URL` en formato `jdbc:postgresql://<host-interno>:5432/<base>`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD`. [Red privada de PostgreSQL](https://render.com/docs/postgresql-creating-connecting#restricting-external-access), [configuración de Docker](https://render.com/docs/docker) y [health checks](https://render.com/docs/health-checks).
2. Fijar `APP_PUBLIC_URL` a la URL HTTPS pública del servicio y registrar esa URL más `/login/oauth2/code/google` como URI de redirección de Google. El dueño autoriza Google y carga `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en el panel privado. Usar el perfil `google`, con Swagger y proveedor de voz de prueba desactivados. Si se usa MCP, comprobar primero la conexión OAuth y el workspace del piloto. [Callback de Google](https://developers.google.com/identity/protocols/oauth2/web-server) y [MCP de Render](https://render.com/docs/mcp-server).
3. En Render, usar **Manual Deploy → Deploy a specific commit** con el SHA objetivo de [T-047](tasks/T-047-render-first-deploy.md#checkpoint-vigente). Confirmar el SHA del deploy activo y comprobar que un GET público a readiness devuelve HTTP `200` con `status: UP`. Ante fallo, conservar solo la etapa (build, arranque, readiness o callback), el código y el error saneado. [Deploy por SHA](https://render.com/docs/deploys#deploying-a-specific-commit).
4. **RP-03.** Iniciar sesión con Google, guardar una nota ficticia, usar **Manual Deploy → Restart service** y recuperar la nota desde Chrome instalado como app. Con una sola cuenta, iniciar sesión primero, completar RP-04 con la cuenta vacía y luego guardar la nota ficticia en una fecha que el dueño haya comprobado libre. [Reinicio de servicio](https://render.com/docs/deploys#restarting-a-service) e [instalación como app](https://support.google.com/chrome/answer/9658361?hl=es-419).
5. **RP-04.** Exportar localmente e importar en la cuenta vacía de Render. Para observar el `409` por la interfaz, abrir **Datos** en dos pestañas con la misma cuenta y obtener la vista previa del mismo `.xlsx` con datos en ambas antes de importar. Confirmar en la primera, comprobar los datos importados y luego confirmar en la segunda sin recargarla. En Red de DevTools verificar solo el estado de `POST /api/v1/portability/imports` y el código `IMPORT_ACCOUNT_NOT_EMPTY`. Una vista previa nueva después de la importación ya impide enviar el segundo POST. [Contrato de portabilidad](specs/S-107-xlsx-portability.md).

Para medir el despertar, el dueño hará manualmente el primer GET público a `/actuator/health/readiness` después de una suspensión por inactividad. Medir desde que abre esa URL hasta que recibe `200` con JSON `status: UP`. Anotar fecha y zona horaria, duración y máximo de RAM observado en **Metrics → Application Metrics** durante el arranque y tras guardar, con unidad y ventana de observación. Registrar también SHA activo, resultados de RP-03 y RP-04, navegador y veredicto explícito del dueño. Usar estados HTTP, códigos, duraciones y valores de RAM como evidencia. [Inactividad y cuota](https://render.com/docs/free#free-web-services) y [métricas de memoria](https://render.com/docs/service-metrics#cpu-and-memory-usage).

El dueño eligió despertar DevNotes con su primera visita manual del día. Aplazó la sonda de 10 min hasta las 00:00 en `America/Argentina/Buenos_Aires`; el diseño previsto quedó en [T-051](tasks/T-051-render-follow-up.md#sonda-aplazada). Si la activación fuese a las 07:00 todos los días, la franja sumaría 527 h en un mes de 31 días, más el arranque, el tiempo hasta la suspensión y el tráfico fuera de horario. Los Web Services Free comparten 750 h mensuales por workspace. [Cuota e inactividad](https://render.com/docs/free#free-web-services).

El piloto sigue sujeto a la suspensión por inactividad de Render Free. Desde T-055, DevNotes consulta readiness al abrir, al recuperar el foco y cada 60 s solo con la página visible para actualizar el indicador Online. Con todas las ventanas cerradas y sin otras peticiones, Render puede suspender el servicio a los 15 minutos. La eficacia de la sonda interna se mide con el [ensayo de S-111](#ensayo-de-la-sonda-interna-en-render-free).

#### Avance del piloto

- **PostgreSQL.** `devnotes-pilot-db` quedó `available`, versión 18, plan Free de 1 GB, región Virginia y lista de IP externas vacía. Creación `2026-11-12T01:35:00Z` y vencimiento `2026-12-12T01:35:00Z` según Render, el 11 de noviembre y el 11 de diciembre a las 22:35 en Buenos Aires. Exportar antes del vencimiento. Virginia se eligió por la latencia mediana de referencia desde Argentina a AWS Virginia (165 ms), Ohio (180 ms) y Oregón (205 ms). La medición del piloto en Render sigue pendiente. [Base en Render](https://dashboard.render.com/d/dpg-dbqhfh3bc2fs73ddb99g-a) y [mediciones por país](https://myping.is/ping-statistics#argentina).
- **Web Service.** `devnotes-pilot`, Free en Virginia, conectado a `main`. Dockerfile `deploy/render/Dockerfile`, contexto `.`, directorio raíz por defecto, auto-deploy desactivado y health check `/actuator/health/readiness`. Quedaron cargados `APP_PUBLIC_URL=https://devnotes-pilot.onrender.com`, perfil `google`, Swagger desactivado y voz desactivada. [Servicio en Render](https://dashboard.render.com/web/srv-dbqhfqei0phs73cmkbs0).
- **Primer intento.** Render inició deploys al crear el servicio y actualizar `APP_PUBLIC_URL`. Reportó `live` para `dep-dbqhg0lbedkc73dkmga0`, SHA `222ae003f5db5fc887929ca98f9405ae67bd4d09`, con las credenciales privadas aún pendientes. El GET público a readiness devolvió `502`. [Deploys de Render](https://dashboard.render.com/web/srv-dbqhfqei0phs73cmkbs0/deploys).
- **Deploy manual por SHA.** `dep-dbqhl1gae00c738eaom0`, SHA `222ae003f5db5fc887929ca98f9405ae67bd4d09`, iniciado `2026-11-12T01:46:46Z`. Render confirmó build exitoso y `update_failed` a `01:47:33Z`. Spring informó que el atributo `url` del datasource no estaba especificado. La sonda pública no obtuvo readiness. [Detalle en Render](https://dashboard.render.com/web/srv-dbqhfqei0phs73cmkbs0/deploys/dep-dbqhl1gae00c738eaom0).
- **Deploy operativo.** El dueño confirmó las tres variables de PostgreSQL. `dep-dbqhq3s9v7es73cksk2g` quedó `live` con SHA `222ae003f5db5fc887929ca98f9405ae67bd4d09`, de `2026-11-12T01:57:35.593Z` a `01:59:06.108Z` (90,515 s incluyendo build). Readiness público `200` con `status: UP` a `01:59:07.582Z`. Spring informó 66,501 s de arranque. La instancia del deploy tuvo un máximo observado de 260.231.170 bytes (248,18 MiB) entre las muestras de `01:58Z` y `01:59Z`, con resolución de un minuto y límite de 512 MiB. [Detalle del deploy](https://dashboard.render.com/web/srv-dbqhfqei0phs73cmkbs0/deploys/dep-dbqhq3s9v7es73cksk2g) y [métricas de Render](https://dashboard.render.com/web/srv-dbqhfqei0phs73cmkbs0/metrics).
- **Guardado y reinicio.** El dueño confirmó «Guardado» en Notas y autorizó **Restart service**. Máximo muestreado antes del reinicio, tras el guardado confirmado: 306.548.740 bytes (292,35 MiB) en `02:21Z`, con resolución de un minuto. Render registró `server_restarted` a `2026-11-12T02:22:15.850Z`. La nueva instancia de ese mismo deploy registró Spring listo en 59,997 s y el primer readiness `200` a `02:23:27.297Z`, 71,447 s desde el evento. La comprobación pública devolvió `200` con `UP` a `02:31:48.067Z`. [Eventos de Render](https://dashboard.render.com/web/srv-dbqhfqei0phs73cmkbs0/events).
- **Veredicto del dueño.** El 2026-11-11, hora de Buenos Aires, el dueño confirmó que volvió a entrar con Google, abrió la nota guardada antes del reinicio y pudo leerla. Aprobó la etapa del piloto. El recorrido fue en Brave. La importación y el `409` de RP-04 se omitieron en Render por decisión del dueño. El tiempo de reinicio registrado arriba corresponde a un recambio de instancia. El 2026-11-12 el dueño aplazó la medición del despertar por inactividad para avanzar con los ajustes siguientes.

### Preparación de OCR en Render

El dueño confirmó que extraer desde **Elegir imagen** funcionó en Render. La variable para permitir espacios es `DEVNOTES_OCR_ALLOWED_SPACES`, con **S** final. `DEVNOTES_OCR_ALLOWED_SPACE` deja la lista vacía. El pegado de Recortes queda en [T-073](tasks/T-073-ocr-windows-paste.md). El dueño confirmó **Auto-Deploy → On Commit** para todos los merges a `main`, incluidos los documentales. El marcador histórico del squash de [PR74](tasks/T-071-ocr-first-real-test.md#conciliación-y-observación-posterior-en-render) aplicó a ese commit.

En **Render Dashboard → devnotes-pilot → Environment**, el dueño guarda `OCR_SPACE_API_KEY` como secreto. Ya informó que la guardó con **Save only**. El próximo deploy aplica las variables guardadas, incluidos los deploys automáticos. Hasta autorizar SHA y ventana, mantener `DEVNOTES_OCR_ENABLED=false` o ausente. En la ventana autorizada, para activar OCR en los dos espacios aprobados por [S-112](specs/S-112-screenshot-ocr.md), guardar `DEVNOTES_OCR_ENABLED=true` y `DEVNOTES_OCR_ALLOWED_SPACES=work,personal`. Para un solo espacio, usar `work` o `personal`. Confirmar los valores en privado y ejecutar el deploy explícito del SHA autorizado. En el panel, **Deploy a specific commit** desactiva Auto-Deploy. **Restart service** conserva las variables de la instancia ya desplegada. [Variables de Render](https://render.com/docs/configure-environment-variables#in-the-render-dashboard) · [Opciones de deploy](https://render.com/docs/deploys#manual-deploys).

La voz usa por separado `GROQ_API_KEY` y `DEVNOTES_VOICE_ENABLED=true` si ya está habilitada. En un cambio de base normalmente se conservan la configuración de voz, los flags de OCR, `APP_PUBLIC_URL`, el perfil `google` y las dos variables `GOOGLE_CLIENT_*`. El cambio de destino PostgreSQL consiste en actualizar las tres variables `SPRING_DATASOURCE_*` juntas.

### Firewall de Render

Render pone delante del servicio un firewall de Cloudflare que rechaza peticiones por su contenido. Responde 403 con una página HTML «Blocked» y la petición no llega a DevNotes. El 2026-12-22 bloqueó una nota con `${env:ProgramFiles(x86)}` ([medición](tasks/T-114-hosting-block-notice.md#causa)). El stack local no tiene ese firewall. En la documentación de Render no se encontró una opción para ajustarlo, y hay un [pedido público](https://feedback.render.com/features/p/let-us-disable-the-cloudflare-waf) para poder hacerlo.

Desde T-114 la aplicación explica el bloqueo. El dueño decidió pedir una excepción y no codificar el cuerpo para esquivar el control. Pedido para enviar a support@render.com desde la cuenta de Render:

```text
Subject: WAF false positive on my web service (request for a scoped exception)

Hi, my web service devnotes-v2dx.onrender.com is a private note-taking app. Render's WAF blocks authenticated users from saving notes that contain PowerShell code.

The trigger is the PowerShell variable syntax ${env:ProgramFiles(x86)} inside a JSON body. It looks like a Log4Shell signature. The request gets a 403 "Blocked" HTML page and never reaches my service.

Ray IDs: a6df120d781952c9-EZE (2026-12-22 12:18:41 UTC) and a6df12833cd31a7a.
To reproduce: POST /api/spaces/work/free-notes, Content-Type application/json, with that string in the body. Without it, the request reaches my app, which returns its own JSON 403 because the call is anonymous.

Could you add an exception for that rule, limited to this hostname and to POST and PUT requests under /api/? I would like to keep the rest of the WAF active.

Is this available on the Free plan? Thanks.
```

### Respaldo y reemplazo de PostgreSQL Free

El `.xlsx` v5 es un respaldo manual por cuenta. Incluye el contenido guardado de cada nota, las notas de voz como texto, las referencias y los textos guardados de Imagen de **Trabajo y Personal**. La restauración requiere una cuenta vacía en ambos espacios y un archivo v5. Conservá el archivo tal como se descargó. El historial de versiones, el audio, las capturas, las ediciones sin guardar, los recibos de creación, la identidad, las sesiones y la configuración de Render quedan fuera. La descarga completa tiene los límites de S-107, entre ellos 10 MiB comprimidos y 10.000 registros por colección. Si excede un límite, DevNotes informa el error de exportación. [Formato v5](specs/S-118-notes-tabs.md#xlsx-v5-t-108).

Evidencia histórica de los formatos anteriores: FULL local de [T-069](tasks/T-069-ocr-workspace.md#evidencia-del-full-de-cierre), iniciado el **2026-11-15 a las 20:19 de Buenos Aires**, candidato `398801f76835e61b56f3ee840ec0faeee5cc4b30`. Su JUnit saneado incluye ida y vuelta, v2 de ambos espacios, v1 a Trabajo y rechazo cuando Personal ya tiene datos, en escritorio y móvil. [T-065](tasks/T-065-spaces-journey.md) ejercitó específicamente v2 el 2026-11-14. La [última restauración manual acreditada del dueño](tasks/T-045-xlsx-journey.md#prueba-del-dueño) fue local el 2026-11-11, con v1. La importación en Render se omitió en RP-04. Un respaldo real queda comprobado para el dueño al restaurar y cotejar ese archivo en privado.

Render permite una sola base Free activa por workspace. La base vence a los 30 días desde su creación, queda inaccesible y se elimina 14 días después si sigue en Free. Free carece de backups gestionados. Reiniciar la aplicación o la base existente no reinicia ese plazo. Confirmar en el panel el vencimiento vigente. El registro inicial de `devnotes-pilot-db` indicaba el 11 de diciembre de 2026 a las 22:35 de Buenos Aires. El 2026-11-23 el dueño decidió borrarla y crear una base nueva sin respaldo, porque aún no había uso en producción ([decisión](AUTONOMY.md#modo-y-decisiones-vigentes)); el vencimiento de la base nueva se registra al confirmarlo en el panel. Desde esa base hay datos reales y este procedimiento rige antes de cada vencimiento. [Límites de PostgreSQL Free](https://render.com/docs/free#free-postgres).

1. Con varios días de margen, el dueño exporta desde **Datos** en la instancia de Render y guarda dos copias privadas del archivo. En una instancia local aislada y compatible con el formato, entra a una cuenta vacía en ambos espacios y usa **Datos → Importar**. Coteja los conteos por espacio y revisa muestras de notas, versiones, voz, referencias y textos de Imagen, incluidos enlaces internos y, si existen, notas de la misma fecha en los dos espacios. Los datos reales y las credenciales se manejan en privado. Para registrar la prueba basta el SHA, la versión del libro, los conteos y el veredicto.
2. En la ventana de cambio, esperar el guardado de las últimas ediciones, detener las escrituras y exportar un respaldo final. Si hay cambios desde el ensayo anterior, restaurar y cotejar el archivo final en otra cuenta local vacía antes de eliminar la base anterior. Si falla la exportación, la restauración o el cotejo, conservar la base y resolver el problema antes del reemplazo.
3. Una vez comprobado el archivo final y confirmada la ventana por el dueño, retirar la base anterior si ocupa el único cupo Free. Crear PostgreSQL **18 Free** en la misma región del Web Service, conservar acceso externo deshabilitado y anotar el nuevo vencimiento. En el panel de la nueva base, obtener el host interno, el nombre de base, el usuario y la contraseña. En **devnotes-pilot → Environment**, actualizar `SPRING_DATASOURCE_URL=jdbc:postgresql://<host-interno>:5432/<base>`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD`. Aplicar las tres juntas en el deploy acordado. [Conexión interna](https://render.com/docs/postgresql-creating-connecting#internal-connections).
4. Confirmar SHA activo, readiness HTTP `200` con `UP` y login. Antes de crear notas o referencias en la cuenta nueva, importar desde **Datos** el respaldo final. Cotejar conteos y contenido en ambos espacios, volver a ingresar para confirmar que sigue disponible y reanudar las escrituras. Conservar la copia final fuera de Render. Si varias cuentas tienen datos, cada una requiere su propio respaldo y restauración.

### Ensayo de la sonda interna en Render Free

[S-111](specs/S-111-render-daily-availability.md) define la ventana diaria y [T-056](tasks/T-056-service-activity-journey.md) registra el resultado local con PostgreSQL y fixtures. El ensayo en Render queda **pendiente de autorización expresa del dueño sobre SHA y ventana**. Render documenta la suspensión Free tras 15 minutos sin tráfico entrante. El efecto de las solicitudes de la instancia a su propia URL pública se mide con el siguiente control. [Inactividad en Render Free](https://render.com/docs/free#spinning-down-on-idle).

1. **Preparar ambas corridas.** El dueño hace la exportación preventiva. Registrar servicio, origen público, plan, cuota Free disponible, SHA desplegado, identificador de instancia si está disponible, estado inicial y cierre autorizado (pausa o flag apagado). Usar el mismo SHA, servicio, origen y plan para ambas corridas y esperar que cada configuración esté estable antes de medir. Confirmar que no haya monitores externos, otros pingers ni tráfico previsto de otras personas. Elegir una franja que deje al menos 40 minutos completos antes de las 00:00 de Buenos Aires, más margen para la petición final. Comprobar acceso a logs/eventos y su resolución.
2. **Control con el flag apagado.** Confirmar `DEVNOTES_KEEP_AWAKE_ENABLED=false` y readiness inicial UP. Cerrar todas las pestañas y la app de Android. Tomar como inicio del silencio la última solicitud conocida. Esperar **más de 20 minutos**. Durante el silencio, limitar la observación a metadatos o eventos del proveedor. Al terminar, hacer una sola petición final y registrar hora, respuesta y duración.
3. **Ensayo con el flag encendido.** El operador autorizado confirma `DEVNOTES_KEEP_AWAKE_ENABLED=true`, `DEVNOTES_KEEP_AWAKE_OWNER_ID` y `APP_PUBLIC_URL` en el panel privado. Registrar por separado la primera petición fría si hay evidencia de suspensión previa. El dueño abre una sesión visible que activa la ventana y confirma el primer intento en el detalle o en los logs. Cerrar todas las pestañas y la app de Android. Desde la última solicitud propia, observar **al menos 40 minutos** que cubran tres intervalos de 10 minutos de la sonda y terminen antes del corte. Durante el silencio observar solo logs/eventos de plataforma. Al terminar, hacer una sola petición final con el mismo cliente y desde la misma red que en el control.
4. **Medir cada petición final.** Sustituir el origen ficticio por el autorizado. Guardar hora de inicio y fin en UTC y Buenos Aires. El límite de 180 s se aplica por igual al control y al ensayo. Registrar el código de salida de curl, el HTTP, el tiempo total en segundos y si el cuerpo es JSON con `status: UP`. Un timeout, un HTML de arranque o un 3xx se registra tal cual, sin repetir la petición. La misma medición de la primera espera fría, cuando corresponda, queda en una fila aparte.

```powershell
curl.exe --disable --silent --show-error --max-time 180 --write-out "\nHTTP %{http_code} total_s %{time_total}\n" "https://devnotes-ejemplo.onrender.com/actuator/health/readiness"
$probeExit = $LASTEXITCODE
```

| Registro | Datos mínimos |
|---|---|
| Control / ensayo | SHA, servicio y origen, plan y cuota, flag, instancia y estado inicial, inicio y fin de silencio en UTC y Buenos Aires |
| Intentos de la app | Hora UTC/local, instancia y resultado de cada `Service activity probe attempt finished: result=…`; registrar fallos y descartes por separado |
| Eventos de Render | Suspensiones, arranques, reinicios o cambios de instancia observados, fuente, resolución y huecos; documentar cualquier tráfico que invalide el silencio |
| Petición fría / finales | Hora, HTTP, `status: UP` si corresponde, exit de curl, duración total y evidencia de arranque si existe |
| Cierre | Dictamen, motivo, restauración autorizada y hora; conservar solo evidencia saneada |

Los logs de la app dan hora de finalización e instancia. Conservar ambos y anotar la visibilidad real de eventos y tráfico. Cualquier visita al servicio o GET de observación durante el silencio invalida la corrida. [Logs en el panel de Render](https://render.com/docs/logging).

- **Eficacia observada en la ventana.** El control muestra suspensión por inactividad y el ensayo conserva la misma instancia durante los intervalos, con intentos exitosos y evidencia suficiente para descartar tráfico que explique el resultado. Limitar el dictamen a ese SHA, plan y ventana.
- **Ineficaz en la ventana.** Se observa suspensión por inactividad durante el ensayo válido con la sonda activa. Registrar la hora, el último intento y qué mostró la petición final.
- **Inconcluso.** Faltan logs o eventos para verificar los intervalos, el control carece de evidencia de suspensión, hay tráfico que invalida el silencio o un reinicio ajeno al ensayo impide atribuir el resultado. Un `200 UP` final solo acredita respuesta en ese momento.

Al cerrar, aplicar la pausa o el apagado acordado con el dueño y registrar el estado final sin dejar monitoreo adicional. Tras un resultado ineficaz, devolver al dueño la decisión sobre disparador externo o cómputo sin suspensión según S-111.

## Arquitectura recomendada
Un VPS Linux con Docker Compose, un proxy HTTPS compartido (Caddy como opción inicial), un PostgreSQL 18 compartido y un stack separado por aplicación. Servir React compilado y `/api`, `/oauth2`, callback y logout desde el mismo origen de cada aplicación: `https://app-a.ejemplo.com`, `https://app-b.ejemplo.com`. Cloudflare DNS Free como opción inicial propuesta; proxy/CDN opcionales, con TLS completo hasta el origen. No cachear API privada ni respuestas con sesión. No cambiar el modelo OIDC/sesión/CSRF ni publicar puertos de PostgreSQL/backend.

Cada aplicación sigue necesitando un proceso Java/contenedor propio; el ahorro es compartir la máquina y pagar su capacidad, no una tarifa por instancia. PostgreSQL y proxy se administran una vez y el deploy de una aplicación no puede reiniciarlos ni destruirlos. Proyectos, redes, credenciales y límites de recursos explícitos por aplicación. DB en redes privadas; restringir comunicación entre stacks. Separar el host si aparecen usuarios no confiables o necesidades de aislamiento fuerte.

Se pueden detener backends/stacks de apps que no se están mostrando y levantar otros; conservar volúmenes/DB y no usar down -v en datos persistentes. Detener una app libera parte de RAM/CPU; no reduce la tarifa mensual del VPS ni libera el espacio de sus datos/imágenes. No se exige mantener todas las JVM encendidas. Páginas estáticas adicionales pueden compartir el proxy sin un backend Java cada una.

## DNS y herramientas sin suscripción
DNS vincula un nombre como app-a.mi-dominio.com con la IP del VPS. Un dominio propio permite muchos subdominios: no hace falta comprar un dominio ni una IP por proyecto. El registro/renovación del dominio tiene su costo aparte; DNS gratuito no regala el dominio. [Conceptos DNS](https://developers.cloudflare.com/dns/concepts/).

Propuesta inicial: dominio del dueño y Cloudflare DNS Free, registros A/AAAA al VPS, en modo DNS-only al arrancar. Caddy gestiona HTTPS en el VPS; DNS-only no pasa tráfico HTTP por Cloudflare. Evaluar proxy/CDN más adelante, Full (strict), sin cachear sesión/API. No es requisito Cloudflare: también sirve DNS del registrador sin tarifa adicional si su oferta lo incluye. [Plan personal](https://www.cloudflare.com/personal/), [DNS primario](https://developers.cloudflare.com/dns/zone-setups/full-setup/), [proxy status](https://developers.cloudflare.com/dns/proxy-status/).

Linux, Docker Engine/Compose, Caddy, PostgreSQL y herramientas de backup abiertas, sin panel/licencia comercial obligatoria. Compilar en equipo propio/CI antes del VPS. No añadir Kubernetes, base administrada ni cuota por deploy para aplicaciones pequeñas. No crear cuentas/infraestructura ahora.

## Una instancia PostgreSQL, varias bases
Es una configuración válida: un cluster PostgreSQL puede contener varias bases. Crear una DB y roles propios por aplicación, no un único usuario superuser compartido. Cada conexión elige una base y cada aplicación mantiene sus migraciones Flyway allí. Roles son globales al cluster: usar nombres únicos, sin SUPERUSER/CREATEDB/CREATEROLE, revocar CONNECT/TEMP de PUBLIC en cada DB y conceder solo al rol autorizado. Verificar privilegios de esquema; separar rol de migración y runtime al implementar la receta.

En la validación de despliegue, exigir que app A conecte a su base y que falle la conexión/lectura con sus credenciales en base B; no basta cambiar el nombre de la DB en una URL. Limitar pools por app y revisar suma de conexiones frente a max_connections. La separación lógica no limita CPU/disco ni elimina el punto único de fallo.

Backups por base fuera del VPS, cifrados y con retención; restauración probada en entorno aislado. pg_dump por base no reemplaza la estrategia de roles ni garantiza un punto consistente entre bases; para recuperación completa definir también roles/configuración y, si se necesita, WAL/PITR. Snapshot del mismo VPS no basta como única copia.

Fuentes: [gestión de bases PostgreSQL 18](https://www.postgresql.org/docs/18/managing-databases.html), [privilegios](https://www.postgresql.org/docs/18/ddl-priv.html), [backup SQL](https://www.postgresql.org/docs/18/backup-dump.html).

## Capacidad y costo
Dimensionar CPU/RAM, disco, conexiones y margen del sistema/DB con la carga de la aplicación. Medir RSS/heap/pools y latencia; comparar el costo recurrente total, impuestos, dominio, backups y renovación antes de contratar. No hay tamaño ni presupuesto aceptados por herencia.

## Cuando haya una aplicación para publicar
Esta guía propone un camino; no incluye Compose de producción ni promete que desplegar sea solo cambiar una variable. Al llegar el momento reconsultar precio/stock/región, medir latencia, y el dueño elige proveedor, dominio y gasto. Preparar una tarea acotada de despliegue: Compose de infraestructura compartida y configuración por aplicación; imágenes fijadas, redes privadas, TLS/orígenes, secretos externos al repo, roles/DB separados, memoria/pools/health/restart y logs acotados. Ensayar dos apps ficticias con el mismo PostgreSQL, negativos de acceso cruzado, deploy/rollback de A sin afectar B ni DB, backup/restore y cleanup limitado a recursos propios. No ejecutar contra producción para probar esta receta.

## Despertador externo de DevNotes

El 24/11/2026 se habilitó el [trabajo principal 8900289](https://console.cron-job.org/jobs/8900289) con `GET https://devnotes-v2dx.onrender.com/api/v1/system/info`, `*/10 * * * *`, zona `America/Argentina/Cordoba`, timeout de 30 s y guardado de respuestas. El endpoint devuelve nombre y versión desde Spring sin consultar PostgreSQL. El proxy público conserva readiness como ruta de Actuator y devuelve 404 para liveness. Después del primer 200 se pausó el trabajo auxiliar de las 06:55 y se conservó su historial.

El TFI de Becas UNC usa una comprobación de proceso equivalente en `/api/health` y deja la consulta de base en `/api/estado`. Su [cron](https://console.cron-job.org/jobs/8899983) corre cada diez minutos de 06:00 a 23:50 (`*/10 6-23 * * *`) y registró un éxito a las 11:40:02 en 1,09 s. Ambos web services son Free. DevNotes está en Virginia y TFI en Ohio, en workspaces de propietarios distintos. La ejecución continua de DevNotes suma hasta 744 horas en un mes de 31 días. Render asigna 750 horas por workspace. DevNotes era el único web service Free del suyo al consultar el inventario. [Límites de Render Free](https://render.com/docs/free#free-instance-hours).

| Hora Argentina, 24/11/2026 | Evidencia |
|---|---|
| 00:50:01 | 200 en 1,26 s en el [historial principal](https://console.cron-job.org/jobs/8900289/history), previo a la pausa nocturna del horario anterior. |
| 06:55:25 | 503 en 751 ms en el [historial de 06:55](https://console.cron-job.org/jobs/8926190/history). Respuesta vacía con `x-render-routing: hibernate-wake-error`. |
| 07:00:04 a 11:10:02 | El trabajo principal devolvió 429 en las ejecuciones del período visible. A las 07:00 tardó 748 ms y a las 11:10, 832 ms. Esta última respuesta guardó `Too Many Requests` en texto plano y un identificador de petición de Render. |
| 11:37–11:38 | Hikari completó la conexión a las 11:38:01. Spring registró 66,8 s de arranque. Readiness dio 502 durante el arranque y el primer 200 observado en los logs de proxy fue a las 11:38:44. La consulta de logs de aplicación y de peticiones en las ventanas de los fallos de la mañana no devolvió coincidencias. El deploy activo era `89c375869b8183089fdd9cd57a9616f0f2383e19` desde el día anterior. |
| 11:49 aprox. | GET directo a `/actuator/health/readiness` devolvió 200 en 1,52 s con `{"status":"UP"}`. La ruta `/api/v1/system/info` dio 200 en 0,54 s en una sonda directa posterior. |
| 12:00:04 | Primera ejecución programada del trabajo actualizado. 200 en 508 ms; respuesta guardada `{"name":"DevNotes","version":"0.0.1-SNAPSHOT"}`. El proxy de Render registró ese GET y su 200. El TFI también dio 200 en el mismo minuto, en 484 ms. La aplicación ya estaba activa al iniciar este ensayo. |
| 12:10:03 | Render registró otro GET a `/api/v1/system/info` con 200 a la hora programada. La comprobación directa de readiness a las 12:10:43 devolvió 200 con `{"status":"UP"}` en 0,56 s. |

La cabecera del 503 identifica un error en el despertar de Render. Los 429 rápidos, su respuesta plana y la falta de logs de aplicación en ese tramo son consistentes con un rechazo antes de Spring. Render documenta límites entrantes en Free. La evidencia disponible no identifica el criterio exacto que produjo los 429. [Diagnóstico de Render](https://render.com/docs/troubleshooting-deploys#429-too-many-requests).

Para confirmar la aplicación completa, consultar `GET https://devnotes-v2dx.onrender.com/actuator/health/readiness` y comprobar 200 con `status: UP`. Usar el historial del trabajo principal para corroborar la continuidad cada diez minutos. Queda pendiente observar la primera mañana con el horario continuo. Si vuelve un 429, conservar la respuesta, la hora y el ID de petición para cruzar con Render. El host histórico `devnotes-pilot.onrender.com` devolvió 404 y debe revisarse al reutilizar una guía antigua. La sonda interna S-111 es independiente.
