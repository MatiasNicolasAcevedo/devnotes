# Storyboard · tráiler v3 de escritorio

Corte único 16:9, 1920×1080, 46 s, 120 BPM (un compás = 2 s). Sin locución. Material ficticio: `jira.ejemplo.test`, ticket `1279` y textos de ejemplo. Contrato en [T-110](../../docs/tasks/T-110-refresh-product-videos.md). Interfaz de referencia: `main` `9ef8006` (S-118 cerrada) y la [referencia visual de Notas en pestañas](../design/notes-tabs/README.md).

## Montaje v3

| Tiempo | Gesto visible | Función demostrada | Rótulo | Evidencia en el producto |
|---|---|---|---|---|
| 0–4 s | Tipeo en terminal y glitch | Gancho de la v1 y la v2 | Tus notas técnicas merecen algo mejor. | Identidad v1 |
| 4–6 s | Ícono, anillo y palabra DevNotes | Marca | Notas a velocidad de código. | Ícono de `client/public/favicon.svg` |
| 6–10 s | Entran las pestañas «Deploy del lunes», «Comandos» y «Retro del sprint». Se escriben tres líneas. «Guardando…» pasa a «✓ Guardado» | Notas en pestañas, líneas numeradas y autoguardado | Notas en pestañas · Escribe como en tu editor. Chips Pestañas, Roboto Mono, Autoguardado | Barra superior D-05 (Trabajo, Notas, Referencias, Voz, Imagen, Historial, Demo, IA), tira de pestañas con × y «☰ 3», barra de íconos y «Guardar versión». `notes-tabs.spec.ts` |
| 10–14 s | Ctrl+K sobre `1279` abre «Agregar enlace», se carga la URL y queda subrayado | Enlace sin cambiar el texto | Enlaces sin ensuciar el texto. | `notes-editor.spec.ts` y escena S07 de la demo |
| 14–18 s | Ctrl + S: «✓ Versión guardada». Se escribe una línea nueva. Entra Historial con el aviso de 15 días, la versión «Actual» y la comparación con la línea agregada en verde. «Restaurar como actual» → «✓ Restaurada» y la línea desaparece | Versiones, Historial, comparación y restauración | Versiones e Historial · Guarda. Compara. Restaura. Chips Ctrl + S, 15 días, Restaurar | S-118 D-07, F-09 y F-10; `note-history.spec.ts`; escenas S12 a S16 de la demo |
| 18–22 s | Micrófono, onda, transcripción y Copiar → Copiado | Notas por voz | Habla. DevNotes escribe. | `voice.spec.ts` |
| 22–26 s | Ctrl+V pega una captura. Extraer texto barre la imagen y aparece el texto. Copiar texto → «Texto copiado» | Imagen a texto | Pega una captura. Copia el texto. | `ocr.spec.ts` |
| 26–30 s | En la pestaña «Checklist de deploy»: H1 «Pasos del deploy», casillas con la primera tildada, separador y bloque de código. ⋯ → «Abrir al lado» abre la versión del 2 dic a la derecha | Editor único y lectura al lado | Un solo editor · Títulos, listas y código. Consulta al lado. Chips Título 1·2·3, Casillas, Abrir al lado | S-118 D-04, `NoteEditor` y `side-reading.spec.ts` |
| 30–34 s | Se selecciona una línea y aparece «✦ Consultar con IA». Pasa a la pantalla IA con «Fragmento a compartir», Mensaje y «✦ Enviar». Llega la respuesta y Copiar texto → Copiado | IA desde las notas con destino elegido | Pregunta sin salir de tus notas. Chips GroqCloud, Workers AI y Gemini | `ai-workspace.spec.ts` y piloto de cinco destinos de T-094 |
| 34–36 s | La ventana pasa de 960 a 440 px. La navegación superior desaparece; entran la barra de íconos inferior y la navegación de cinco destinos | Diseño de teléfono | Achica la ventana. | S-118 «Teléfono»: pestañas deslizables con «☰ n», barra de 44 px y navegación Notas, Referencias, Voz, Imagen e Historial |
| 36–38 s | La ventana se convierte en teléfono | Uso en móvil | También en tu móvil. Chips Pestañas, Barra inferior, Táctil | `notes-tabs.spec.ts` móvil. La prueba en Android físico (SP-06) sigue pendiente y no se nombra Android |
| 38–42 s | Ráfaga de cuatro tarjetas | Espacios, historial, respaldo e instalación | Trabajo y Personal · Historial de 15 días · Respaldo en .xlsx · Instalable como app | Selector Trabajo/Personal, retención D-07, XLSX v5 (D-08) y `client/public/manifest.json` con `display: standalone` |
| 42–46 s | Logo, lema, URL y llamado | Cierre | Tus notas. Tu ritmo. devnotes-v2dx.onrender.com · Pruébalo ahora | URL vigente en `docs/DEPLOYMENT.md` |

## Cambios respecto de la v2

| v2 | v3 | Motivo |
|---|---|---|
| Barra Voz, Notas, Referencias, Imagen, Historial e IA | Notas, Referencias, Voz, Imagen, Historial, ▶ Demo e IA | Orden D-05 de S-118 |
| Fila de fecha «23/11 · Libres · Hoy» | Tira de pestañas y barra de íconos | El Diario y la navegación por fecha se retiraron (D-02, D-06) |
| Bloque «Separadores · Ordena tu día con un Enter.» | «Versiones e Historial · Guarda. Compara. Restaura.» | Función principal nueva de S-118; el separador sigue visible en el bloque del editor |
| «Notas libres» con menús Formato y Herramientas | «Un solo editor» con la barra de íconos | Editor único (D-04) |
| Consulta al lado «Versión del 23/11/2026» | «Deploy del lunes · versión del 2 dic» | La lectura lateral usa notas y versiones (AC-12) |
| Teléfono con navegación Notas, Voz, Referencias… | Pestañas con «☰ 3», barra de íconos inferior y navegación en el orden actual | Maquetas 03 a 07 de S-118 |
| Tarjeta «Versiones por día» | «Historial de 15 días» | Retención D-07 |

## Banda sonora

La misma música de la v2, sin cambios. Los efectos siguen cada gesto: entran tres pops con las pestañas a los 6,5 s. En el bloque de versiones suenan pops con Ctrl y S, un ding con «Versión guardada», tipeo de la línea nueva, un whoosh al entrar el Historial y pop y ding con «Restaurar». En el editor único suenan pops con los íconos H1 y Casillas y un clic con la casilla tildada.
