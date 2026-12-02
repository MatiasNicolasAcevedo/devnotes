# Matriz de funciones de la demo narrada

Inventario del producto en `origin/main` `9ef8006` (último cambio de código `113380b`, S-118 cerrada), tomado de las rutas de `client/src/app/AppRoutes.tsx`, de [S-118](../../docs/specs/S-118-notes-tabs.md), de los controles de cada pantalla y del árbol de accesibilidad de la aplicación probada en el stack E2E propio. Cada función habilitada tiene una escena de [`script.json`](script.json) o una razón verificable de exclusión. El recorrido que la ejecuta es [`e2e/tests/demo-tour.spec.ts`](../../e2e/tests/demo-tour.spec.ts). El tráiler para redes es un corte aparte con su [storyboard](STORYBOARD-REDES.md).

## Funciones con escena

| Función | Escena | Acción en pantalla | Resultado visible |
|---|---|---|---|
| Ingreso con Google (OIDC de prueba) | S01, S02 | «Continuar con Google» | Notas vacío con la cuenta ficticia |
| Barra superior sin logo: Notas, Referencias, Voz, Imagen, Historial y Demo | S03 | El cursor recorre la barra | Cada destino resaltado |
| Estado del servidor, IA y cuenta | S03 | Cursor sobre estado, «Elegir proveedor y modelo» y cuenta | «Servidor conectado» |
| Espacios Trabajo y Personal | S04 | Selector «Espacio» → Personal → Trabajo | URL y selector cambian de espacio |
| Nota nueva con título en su pestaña | S05 | «Nueva nota», título y Enter | Pestaña activa con borde ámbar |
| Escritura con líneas numeradas y autoguardado | S06 | Escribe tres líneas | Numeración y «Guardado» |
| Enlaces | S07 | Selección, «Enlace», URL, «Guardar» | «1279» como enlace |
| Separadores (`--50`, `---`) | S08 | `--50` y `---` con Enter | Separador al 50 % y completo |
| Guardar versión con el botón | S09 | «Guardar versión» | «Versión guardada» |
| Cerrar pestaña sin borrar y reabrir desde «Todas las notas» | S10 | × y «Todas las notas» → nota | La pestaña vuelve con el contenido |
| Copiar nota al portapapeles | S11 | «Copiar nota» | Portapapeles con la nota |
| Guardar versión con Control S | S12 | Control S | «Versión guardada» |
| Historial general por día y aviso de retención de 15 días | S13 | «Historial» | Aviso, lista de «Hoy» y etiqueta «Actual» |
| Comparación con la nota actual | S14 | Abre la versión, vista «Cambios» | Línea agregada marcada con «+» |
| Solo esta versión y «Abrir en pestaña» de solo lectura | S15 | «Solo esta versión» y «Abrir en pestaña» | Pestaña «… · versión del …» en solo lectura |
| Restaurar como actual con confirmación | S16 | «Restaurar como actual» → «Restaurar» | «Versión restaurada» y la nota sin la línea de prueba |
| Referencias: crear | S17 | «Crear elemento», Título, Descripción | Elemento en la lista |
| Referencias: copiar, editar, eliminar | S18 | Cursor sobre las acciones y copia de la descripción | Portapapeles con la descripción |
| Insertar referencia con @ y vista previa | S19 | `@Runbook` y clic en el chip | Vista previa con la descripción |
| Lectura al lado de una versión | S20 | «Más herramientas» → «Abrir al lado» → versión | Versión junto al editor |
| Varias pestañas con el mismo editor | S21 | «Nueva nota» «Checklist de despliegue» | Segunda pestaña |
| Listas: viñetas, numerada y casillas | S22 | «Casillas» y tilde | Casillas con la primera tildada |
| Títulos H1–H3 y negrita | S23 | «Título 2» y «Negrita» | Encabezado con palabra en negrita |
| Bloque de código con lenguaje y copia | S24 | «Bloque de código» → SQL, «Copiar código» | SQL resaltado y copiado |
| Eliminar con confirmación, aparte de cerrar | S25 | «Todas las notas» → papelera → «Cancelar» | Diálogo de borrado y nota intacta |
| Voz: grabar y transcribir | S26 | «Grabar» → «Detener» | Contador, nivel y texto transcripto |
| Voz: editar, copiar y guardar | S27 | Edición, «Copiar», «Guardar» | Nota en «Notas guardadas» |
| Imagen: pegar captura y extraer | S28 | Pegado, vista previa, «Extraer texto» | Texto extraído |
| Imagen: corregir, copiar y guardar | S29 | Edición, «Copiar texto», «Guardar» | «Texto copiado» y «Textos guardados» |
| IA: proveedor, modelo y estado por modelo | S30 | «Elegir proveedor y modelo», Workers AI 120B, «Aplicar» | Estado por modelo y destino aplicado |
| IA: consultar un fragmento de una nota | S31 | Selección y «Consultar con IA» | «Fragmento a compartir» |
| IA: enviar y copiar la respuesta | S32 | Mensaje, «Enviar», «Copiar texto» | Respuesta y portapapeles |
| IA: añadir fragmento de otra nota | S33 | «Añadir fragmento» → nota → selección | Fragmento de la otra nota |
| Alcance del respaldo XLSX v5 | S34 | Cuenta → «Datos de la cuenta» | Ayuda: contenido actual de cada nota, sin historial |
| Exportar respaldo XLSX v5 | S35 | «Descargar Excel» | «Descarga lista» |
| Cerrar sesión | S36 | Cuenta → «Cerrar sesión» | Visitante, luego otra cuenta |
| Importar: vista previa sin escribir | S37 | Archivo de respaldo | «Contenido del archivo» con totales |
| Importar: confirmación todo o nada | S38 | «Importar» → «Confirmar importación» | Importación completa |
| Recuperación de lo creado | S39 | Notas, Voz, Imagen y Referencias | Contenido recuperado |
| Las versiones no viajan en el respaldo | S40 | «Historial» en la cuenta nueva | «Todavía no hay versiones guardadas.» |
| Teléfono: pestañas deslizables, barra abajo y navegación inferior | S41 | Ventana a 390 × 844 | Fila de pestañas, barra de 44 px y cinco destinos |
| Teléfono: panel «Todas las notas» y acciones por nota | S42 | Botón de notas y ⋮ | Panel inferior con buscador, «Nueva» y menú |
| Teléfono: «Guardar versión» como ícono e Historial a pantalla completa | S43 | Ícono, «Historial» y versión | Detalle completo con Restaurar, Abrir en pestaña y Copiar |

## Exclusiones por entorno o permiso

| Función | Razón | Verificación |
|---|---|---|
| Google real | La demo usa el proveedor OIDC de prueba del stack E2E. Su formulario se corta del montaje | `scripts/fixtures/oidc.json`, operación `reference-login` de `scripts/run-e2e.mjs` |
| Groq, OCR.space y proveedores de IA reales | Dobles propios del stack E2E con claves ficticias. Las respuestas dicen «transcripción de prueba» y «Resultado ficticio» | `docker-compose.e2e.yml`, `e2e/fixtures/voice-provider.mjs` y `ai-provider.mjs` |
| Renombrar en el lugar, reordenar y Ctrl+P | Gestos de teclado y puntero del espacio de pestañas que no agregan una función distinta a crear, abrir y cerrar. Se narran las pestañas y «Todas las notas» | `notes-tabs.spec.ts` (AC-09) |
| Teclado abierto en el teléfono (barra pegada al teclado) | La ventana angosta de Chromium no abre un teclado real; la prueba lo simula y la validación física sigue en SP-06 | `notes-tabs.spec.ts` y pendiente SP-06 de STATUS |
| Límite de 20 pestañas y de 30 versiones, borrado automático a los 15 días | Reglas de cota y de tiempo, no gestos de uso. La retención se muestra con el aviso del Historial y se narra en S13 y S35 | `NoteVersionRetentionIT` (AC-05) y F-06 |
| Rechazo de respaldos v1–v4 | Estado de error con un archivo viejo | `portability.spec.ts` (AC-14) |
| Actividad del servidor | El menú solo la ofrece con la ventana operativa de Render disponible. En el stack E2E el ítem no aparece | `SessionControls.tsx` (`available`) y árbol de accesibilidad del menú de cuenta |
| Gemini 3.8 Flash y OpenRouter | Diferidos en el piloto. El selector los muestra como «Diferido en este piloto» y no se pueden aplicar | Decisión de T-094 y `ai-workspace.spec.ts` |
| Errores de proveedor, cuota, conflictos de revisión y caída del servidor | Estados de error. Requieren inyectar fallas y no son una función de uso | `voice.spec.ts`, `ai-workspace.spec.ts`, `notes-tabs.spec.ts`, `system.spec.ts` |
| Página Demo (`/demo`) | Enlace a los videos publicados; sus enlaces se actualizan después de que el dueño decida la publicación | `demo-page.spec.ts` y alcance de T-110 |
| Swagger UI | Herramienta de desarrollo habilitada solo en loopback, fuera del producto para usuarios | ADR 0003 y `swagger.spec.ts` |
