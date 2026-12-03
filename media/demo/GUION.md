# Guion · DevNotes · recorrido completo

Generado con `node scripts/guion.mjs` desde [`script.json`](script.json), que es la fuente editable. Aplicación congelada en main 9ef8006 (último cambio de código 113380b, S-118 cerrada). Voz: Sofía (ElevenLabs, `h60rOzgfLmYsntfqgGu2`, `eleven_turbo_v2_5`). Cada escena arranca con 0.6 s de acción antes de la voz y termina con su pausa. El tiempo previsto estima 14,5 caracteres por segundo. Las columnas finales salen del último montaje.

## C1 · Ingreso

Cuenta ficticia y espacios.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S01-bienvenida | /login sin sesión | Pantalla de ingreso quieta; el cursor llega a «Continuar con Google» | Esto es DevNotes: tus notas, tus ideas y tu trabajo de cada día, todo en un mismo lugar. En esta demostración usamos una cuenta ficticia, con datos y proveedores de prueba. | Título «Ingresar a DevNotes» y botón «Continuar con Google» | 0.6 s | 13.1 s | 0:06.5 | 11.1 s |
| S02-ingreso | /login → /notes | «Continuar con Google»; el formulario del proveedor OIDC de prueba se corta del montaje | Tocás «Continuar con Google» y entrás. DevNotes no recibe tu contraseña, y como la cuenta es nueva, todavía no hay notas. | Notas vacío con «Todavía no hay notas» y la cuenta Ana Ejemplo | 0.4 s | 9.3 s | 0:18.8 | 7.6 s |
| S03-navegacion | /notes | El cursor recorre Notas, Referencias, Voz, Imagen e Historial; luego estado, IA y cuenta | Arriba están los destinos: Notas, Referencias, Voz, Imagen e Historial. A la derecha, el estado del servidor, la inteligencia artificial y tu cuenta. | Barra superior sin logo, en el orden de D-05 | 0.4 s | 11.3 s | 0:27.4 | 13.1 s |
| S04-espacios | /notes?space=work | Selector «Espacio» → Personal → Trabajo | Todo vive en dos espacios: Trabajo y Personal. Cambiás con este selector, y cada espacio guarda sus propias notas y pestañas. | La URL y el selector cambian de espacio | 0.4 s | 9.6 s | 0:41.6 | 8.5 s |

## C2 · Notas en pestañas

Crear, escribir, enlazar y separar.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S05-nota-nueva | /notes?space=work | «Nueva nota», escribe el título «Seguimiento del despliegue» y Enter | Cada nota se abre en una pestaña, como en tu editor. Tocás «Nueva nota», le ponés un título, y queda lista para escribir. | Pestaña activa con borde ámbar y editor vacío | 0.4 s | 9.3 s | 0:56.2 | 7.3 s |
| S06-escribir | /notes/:id | Escribe tres líneas y el cursor se detiene en el estado de guardado | Escribís con cada línea numerada, y la nota se guarda sola mientras escribís. El estado lo ves acá: «Guardado». | Tres líneas numeradas y «Guardado» | 0.4 s | 8.7 s | 1:04.5 | 8.0 s |
| S07-enlace | /notes/:id | Selecciona «1279», «Enlace», pega la URL y «Guardar» | Para enlazar, seleccionás el texto y tocás «Enlace», o Control K. Pegás la dirección, y queda el mismo texto, ahora enlazado. | «1279» subrayado como enlace | 0.4 s | 9.6 s | 1:15.1 | 8.5 s |
| S08-separador | /notes/:id | Escribe «--50» y Enter, una línea, «---» y Enter | Para separar bloques, escribís dos guiones y un ancho, por ejemplo cincuenta, y al dar Enter aparece el separador. Con tres guiones, uno completo. | Separador al 50 % y separador completo | 0.4 s | 11.1 s | 1:24.7 | 9.9 s |
| S09-version | /notes/:id | Clic en «Guardar versión» | Cuando querés conservar este punto, «Guardar versión», o Control S, deja una copia fija de la nota en el historial. | Aviso «Versión guardada» | 0.4 s | 8.9 s | 1:35.6 | 7.1 s |
| S10-pestanas | /notes | × de la pestaña; «Todas las notas» y elige la nota | La cruz cierra la pestaña, pero no borra la nota. En «Todas las notas» buscás cualquiera y la volvés a abrir. | La pestaña desaparece y vuelve con el mismo contenido | 0.4 s | 8.5 s | 1:43.7 | 7.6 s |
| S11-copiar | /notes/:id | Escribe una línea al final y clic en «Copiar nota» | Seguís escribiendo donde quedaste, y con «Copiar nota» llevás la nota entera al portapapeles, para pegarla en un chat o en un ticket. | Línea nueva y portapapeles con la nota | 0.4 s | 10.2 s | 1:52.3 | 8.6 s |

## C3 · Versiones e Historial

Guardar, comparar y restaurar.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S12-otra-version | /notes/:id | Control S guarda otra versión; escribe una línea de prueba | Guardás otra versión con Control S. Y ahora agregamos una línea que después vamos a descartar. | «Versión guardada» y la línea «Probar: subir el timeout a 90 s» | 0.4 s | 7.5 s | 2:07.1 | 5.8 s |
| S13-historial | /history?space=work | Clic en «Historial»; el cursor pasa por el aviso de retención y la lista por día | En Historial están las versiones de todas tus notas, agrupadas por día. Duran quince días y se borran solas, pero la última de cada nota se conserva siempre. | Aviso de 15 días y lista de «Hoy» con la etiqueta «Actual» | 0.4 s | 11.8 s | 2:13.8 | 10.2 s |
| S14-cambios | /history?space=work | Abre la versión más reciente; queda la vista «Cambios» | Al abrir una versión, «Cambios» la compara con la nota actual: la línea que agregamos después aparece marcada como nueva. | Comparación con la línea de prueba agregada | 0.4 s | 9.3 s | 2:25.1 | 7.7 s |
| S15-abrir-pestana | /history → /notes | «Solo esta versión» y «Abrir en pestaña» | También podés leerla sola, copiarla, o abrirla en una pestaña de solo lectura, sin tocar la nota. | Pestaña «… · versión del …» en solo lectura | 0.4 s | 7.7 s | 2:33.8 | 6.1 s |
| S16-restaurar | /notes | «Restaurar como actual», confirma y vuelve a la pestaña de la nota | Y si te arrepentiste, «Restaurar como actual». Antes de reemplazarla, DevNotes guarda lo que tenías como otra versión, así no perdés nada. | «Versión restaurada» y la nota sin la línea de prueba | 0.5 s | 10.6 s | 2:40.9 | 8.1 s |

## C4 · Referencias

Elementos propios y lectura al lado.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S17-referencia-crear | /reference | Clic en «Referencias», «Crear elemento», completa Título y Descripción y guarda | En Referencias guardás lo que consultás seguido: runbooks, comandos o enlaces. Creás un elemento con título y descripción. | El elemento aparece en la lista | 0.5 s | 9.5 s | 2:55.3 | 8.5 s |
| S18-referencia-acciones | /reference | El cursor recorre copiar título, editar y eliminar; copia la descripción | Cada elemento se copia con un toque, y desde acá también lo editás o lo eliminás. | Descripción copiada al portapapeles | 0.4 s | 6.6 s | 3:04.9 | 4.5 s |
| S19-referencia-insertar | /notes/:id | Escribe @, busca «Runbook», lo inserta y abre su vista previa | Desde la nota, escribís arroba y buscás la referencia. Queda insertada, y al tocarla ves su contenido sin salir de la nota. | Chip de la referencia y vista previa abierta | 0.5 s | 9.6 s | 3:10.4 | 7.8 s |
| S20-lectura-al-lado | /notes/:id | «Más herramientas», «Abrir al lado» y elige una versión guardada | Y si necesitás consultar una versión mientras escribís, «Abrir al lado» la muestra junto al editor, en solo lectura. | La versión a la derecha y el editor a la izquierda | 0.6 s | 9.2 s | 3:19.5 | 7.3 s |

## C5 · Un solo editor

Títulos, listas, negrita y código.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S21-formato-nota | /notes | Cierra la consulta, «Nueva nota» «Checklist de despliegue» y escribe cuatro líneas | Todas las notas comparten el mismo editor. Abrimos otra pestaña para una lista de pasos. | Segunda pestaña con cuatro líneas | 0.4 s | 7.1 s | 3:33.1 | 4.8 s |
| S22-listas | /notes/:id | Selecciona tres líneas, «Casillas» y tilda la primera | Con la barra de íconos convertís líneas en viñetas, en una lista numerada o en casillas que podés tildar. | Casillas con la primera tildada | 0.4 s | 8.2 s | 3:41.0 | 6.7 s |
| S23-titulos | /notes/:id | «Título 2» en la primera línea y «Negrita» sobre «desplegar» | Hay tres niveles de título, y la negrita resalta una palabra. Cada formato tiene también su atajo de teclado. | Encabezado con «desplegar» en negrita | 0.4 s | 8.5 s | 3:48.7 | 7.1 s |
| S24-codigo | /notes/:id | «Bloque de código», lenguaje SQL, pega la consulta y «Copiar código» | El bloque de código colorea según el lenguaje, y lo copiás con un toque. | SQL resaltado y copiado | 0.5 s | 6.1 s | 3:56.8 | 4.6 s |
| S25-eliminar | /notes | Cierra y reabre la pestaña; «Todas las notas», papelera y «Cancelar» | Borrar es otra acción, aparte de cerrar: se pide desde «Todas las notas» y siempre con confirmación. Esta vez, cancelamos. | Diálogo «¿Eliminar «Checklist de despliegue»?» y la nota intacta | 0.5 s | 9.5 s | 4:02.5 | 7.6 s |

## C6 · Voz

Grabar, revisar y guardar.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S26-voz-grabar | /voice | Clic en «Voz», «Grabar», espera el contador y «Detener» | En Voz grabás una idea al vuelo. Tocás «Grabar», hablás, y al detener el audio se transcribe. | Contador, barras de nivel y luego el texto transcripto | 0.4 s | 7.4 s | 4:18.3 | 5.7 s |
| S27-voz-guardar | /voice | Agrega una línea al texto, «Copiar» y «Guardar» | El texto queda editable antes de guardarlo. Lo corregís, lo copiás si lo necesitás en otro lado, y con «Guardar» queda en tus notas de voz. | La nota aparece en «Notas guardadas» | 0.5 s | 10.7 s | 4:25.1 | 8.9 s |

## C7 · Imagen

De una captura a texto.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S28-imagen-extraer | /image | Clic en «Imagen», pega una captura y clic en «Extraer texto» | Con Imagen pasás una captura a texto. Pegás la imagen con Control V, revisás la vista previa y tocás «Extraer texto». | Vista previa y texto extraído | 0.4 s | 9.1 s | 4:40.3 | 7.5 s |
| S29-imagen-guardar | /image | Corrige el texto, «Copiar texto» y «Guardar» | El resultado se puede corregir, copiar y guardar. Los textos guardados quedan debajo, listos para copiar o borrar. | «Texto copiado» y el texto en «Textos guardados» | 0.5 s | 9.0 s | 4:48.8 | 6.4 s |

## C8 · IA

Proveedor, fragmento y respuesta.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S30-ia-selector | /image | Abre «Elegir proveedor y modelo», elige Cloudflare Workers AI y GPT OSS 120B y aplica | La IA usa proveedores gratuitos. En este selector elegís proveedor y modelo, ves el estado de cada uno y aplicás tu elección. | Diálogo «Proveedor y modelo» con el estado por modelo | 0.4 s | 9.6 s | 5:01.4 | 7.5 s |
| S31-ia-fragmento | /notes/:id | Selecciona una línea de la nota y clic en «Consultar con IA» | Desde una nota, seleccionás un fragmento y tocás «Consultar con IA». Antes de enviar, ves exactamente qué vas a compartir. | Página IA con «Fragmento a compartir» | 0.4 s | 9.4 s | 5:09.9 | 8.4 s |
| S32-ia-enviar | /ai | Escribe el pedido, «Enviar» y «Copiar texto» sobre la respuesta | Escribís tu pedido, tocás «Enviar», y la respuesta aparece debajo, lista para copiar. Nada sale sin que lo confirmes. | Respuesta del proveedor de prueba y aviso de copia | 0.4 s | 9.1 s | 5:19.3 | 7.3 s |
| S33-ia-anadir | /ai | «Añadir fragmento», elige la nota «Checklist de despliegue» y añade la selección | Con «Añadir fragmento» también traés texto de otra nota guardada, sin copiarlo a mano. | El fragmento de la otra nota listo para compartir | 0.6 s | 7.1 s | 5:27.6 | 5.6 s |

## C9 · Respaldo

Excel v5 con el contenido actual.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S34-datos | /data | Menú de la cuenta, «Datos de la cuenta»; el cursor se detiene en la ayuda de exportar | Tus datos son tuyos. En el menú de la cuenta, «Datos de la cuenta» explica qué lleva el respaldo: el contenido actual de cada nota, sin el historial de versiones. | Pantalla «Datos de la cuenta» con la ayuda de exportar | 0.4 s | 12.2 s | 5:39.5 | 11.3 s |
| S35-exportar | /data | Clic en «Descargar Excel» | «Descargar Excel» genera el archivo, en el formato cinco. Las versiones quedan en tu cuenta, y la última de cada nota se conserva siempre. | «Descarga lista» con el nombre del archivo | 0.5 s | 10.6 s | 5:51.9 | 8.0 s |
| S36-otra-cuenta | /data → /login → /notes | «Cerrar sesión» y entra otra cuenta ficticia vacía; el proveedor de prueba se corta del montaje | Ahora cerramos la sesión y entramos con otra cuenta ficticia, todavía vacía. | Notas vacío con la cuenta Bruno Ejemplo | 0.4 s | 6.2 s | 6:01.0 | 4.5 s |
| S37-importar-vista | /data de la cuenta vacía | «Datos de la cuenta», clic en el botón del archivo, el selector muestra el Excel descargado y «Abrir» | En la cuenta nueva tocás el botón para elegir el archivo y buscás el Excel que descargaste. DevNotes muestra qué contiene antes de escribir nada. | Selector con el Excel descargado y luego la región «Contenido del archivo» con totales | 0.5 s | 11.1 s | 6:06.5 | 8.9 s |
| S38-importar | /data | El cursor se detiene en «Importar», clic y «Confirmar importación» | Tocás «Importar», confirmás, y se importa todo o nada: si algo falla, no queda nada a medias. | Importación completa | 0.5 s | 7.5 s | 6:16.5 | 6.2 s |
| S39-recuperado | /notes, /voice, /image, /reference | Recorre las dos notas, Voz, Imagen y Referencias | Y ahí está todo lo que creamos: las dos notas, la voz, el texto de la imagen y la referencia. | Cada pantalla con el contenido recuperado | 0.6 s | 7.6 s | 6:23.8 | 5.8 s |
| S40-sin-versiones | /history | Clic en «Historial» | El Historial de esta cuenta empieza vacío, porque el respaldo no lleva versiones. | «Todavía no hay versiones guardadas.» | 0.6 s | 6.8 s | 6:34.9 | 4.8 s |

## C10 · En el teléfono

Pestañas, panel de notas e historial.

| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |
|---|---|---|---|---|---|---|---|---|
| S41-movil | /notes/:id en 390 px | La ventana pasa a 390 × 844 | DevNotes también funciona en el teléfono. Las pestañas se deslizan de costado, la barra de herramientas pasa abajo y la navegación queda al pie. | Fila de pestañas, barra de 44 px y cinco destinos abajo | 0.4 s | 10.9 s | 6:46.1 | 8.8 s |
| S42-movil-notas | /notes/:id en 390 px | Botón «Todas las notas» y ⋮ de una nota; cierra el panel | Con este botón abrís todas las notas en un panel inferior, para buscar, crear, renombrar o eliminar. | Panel «Todas las notas» con buscador, «Nueva» y acciones por nota | 0.4 s | 7.9 s | 6:55.8 | 6.2 s |
| S43-movil-historial | /notes → /history en 390 px | Ícono «Guardar versión»; Historial y la versión a pantalla completa | «Guardar versión» queda arriba, como ícono, y el Historial abre cada versión a pantalla completa, con las mismas acciones. | Detalle de la versión a pantalla completa con Restaurar, Abrir en pestaña y Copiar | 0.5 s | 9.5 s | 7:03.0 | 7.4 s |
| S44-creditos | Tarjeta final | Tarjeta final de créditos | Esto fue DevNotes. Voz de Sofía, generada con ElevenLabs. Música original sintetizada para este recorrido. Gracias por mirar. | Tarjeta final con logo y créditos | 1.5 s | 10.7 s | 7:11.5 | 7.6 s |

Duración final del video: 7:20.6 (440.61 s), 104 subtítulos.
