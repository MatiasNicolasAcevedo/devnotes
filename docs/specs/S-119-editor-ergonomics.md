---
id: S-119
status: approved
version: 1
milestone: M11
tasks: [T-111, T-112, T-115]
---
# S-119 · Editor sin saltos y corte de línea

## Iteración y objetivo de salida

I10 / M11. Dos ajustes de ergonomía del editor único de Notas ([S-118](S-118-notes-tabs.md)), pedidos por el dueño el 2026-12-05:

1. Seleccionar texto nunca mueve la interfaz. «✦ Consultar con IA» pasa a ser una herramienta de la barra del editor, a la altura de los botones de formato.
2. Ctrl+X sin selección corta la línea donde está el cursor, como en los editores de código.

Objetivo cumplido cuando las dos tareas están MERGED y el dueño confirma ambos comportamientos en escritorio y en el teléfono. Una decisión fuera de este contrato vuelve a frontera planner.

## Problema y usuario

**Evidencia del dueño (capturas del 2026-12-05).** Al seleccionar una línea aparece «✦ Consultar con IA» en una fila nueva, entre la barra y el área de escritura. Esa fila empuja el editor hacia abajo, y al perder la selección vuelve a subir. Molesta al copiar, cortar o pegar, y más en el teléfono.

**Causa.** [NoteEditor.tsx](../../client/src/features/notes/editor/NoteEditor.tsx) monta `ConsultAiButton` entre la barra y `.daily-editor-viewport`. [ConsultAiButton.tsx](../../client/src/features/ai/ConsultAiButton.tsx) devuelve `null` sin selección, así que el botón entra y sale del flujo del documento. Sus avisos también agregan una fila.

**Corte de línea.** Hoy, Ctrl+X sin selección no hace nada. Para borrar una fila hay que seleccionarla entera. El dueño quiere el gesto habitual de los editores: Ctrl+X en la fila la quita, y la numeración del margen sigue consecutiva.

## Historias y reglas

Como dueño, quiero seleccionar texto sin que el editor se mueva, para copiar o cortar sin perder la vista.
Como dueño, quiero cortar la fila actual con Ctrl+X, para borrarla o moverla sin seleccionarla.

### Herramienta de IA (T-111)

- **R1 · Herramienta.** Botón de ícono `✦` en el color `AI_ACCENT`. Nombre accesible y tooltip «Consultar con IA». Mismo tamaño que las otras herramientas: 32 px, y 44 px en pantallas táctiles o angostas. El nombre se conserva, así que los selectores de E2E y del tour de demo siguen sirviendo.
- **R2 · Presencia estable.** La herramienta existe con las mismas condiciones de hoy, salvo la selección: editor editable, `saveAiSource` presente y `ai.options` cargado. La selección solo la habilita o la deshabilita, como hoy pasa con «Enlace». Durante el guardado muestra carga y queda deshabilitada, sin cambiar de tamaño.
- **R3 · Ubicación.** En la barra en línea (600 px o más), después de «Insertar referencia» y antes de «Más herramientas». En la barra acoplada del teléfono (menos de 600 px), en el extremo fijo de la barra, fuera del desplazamiento horizontal. Va antes de «Ocultar teclado» cuando ese botón existe. El degradado de la barra desplazable termina en el borde del área que se desplaza y no tapa los botones fijos.
- **R4 · Acción sin cambios.** `onMouseDown` evita perder la selección. El clic guarda con `saveAiSource`, comprueba que el documento no cambió y abre IA con el fragmento. Los mensajes y guardias de hoy se conservan.
- **R5 · Avisos superpuestos.** «Guardá la nota y volvé a seleccionar el fragmento.» y «No se pudo guardar la nota. El fragmento sigue en el editor.» se muestran en un `Snackbar` de MUI, abajo y al centro, con `role="status"`. Se cierran a los 6 s o con «Cerrar». En el teléfono no tapan la barra acoplada. Nunca insertan filas en el editor.
- **R6 · Invariante de disposición.** Seleccionar texto, cambiar la selección o quitarla no cambia la posición ni el tamaño de la barra, el área de escritura o las pestañas. Tolerancia: 0,5 px, a 1280 px y a 375 px.

### Corte de línea (T-112)

- **L1 · Disparo.** Se dispara con la acción de cortar del navegador (Ctrl+X, o Cmd+X en macOS) y el cursor sin selección, en un editor editable. Con selección, el corte actual no cambia. En los editores de solo lectura (Historial y lectura lateral) no ocurre nada nuevo.
- **L2 · Qué es una línea.** Es la fila numerada en el margen, salvo en los bloques de código:
  - Un párrafo o título (H1–H3) de primer nivel: el bloque entero. Un párrafo antiguo con saltos `\n` internos cuenta como una sola fila, igual que en el margen.
  - Un elemento de viñetas, de lista numerada o de casillas: ese elemento. Si es el único de la lista, la lista entera.
  - Un bloque de código: la línea de texto donde está el cursor, con uno de sus saltos adyacentes. Si el bloque tiene una sola línea, se corta el bloque entero.
  - Si el documento quedara vacío, queda un párrafo vacío.
- **L3 · Portapapeles.** Solo `text/plain`, con el mismo texto que produce hoy la copia de esa fila (`clipboardTextSerializer`, donde las referencias no aportan texto). Al final va un salto `\n`. Con Ctrl+V al comienzo de otra fila, el pegado actual la reinserta como fila propia antes de esa. El formato del bloque (título, tipo de lista) no viaja, igual que en la copia actual.
- **L4 · Cursor.** Queda al comienzo de la fila que ocupó el lugar de la cortada. Si era la última, queda al comienzo de la nueva última fila. En un bloque de código vale lo mismo con sus líneas.
- **L5 · Deshacer y guardado.** Un solo Ctrl+Z restaura la fila y el cursor. El autoguardado persiste el cambio como cualquier edición. La numeración del margen sigue consecutiva, porque la calculan los contadores CSS.
- **L6 · Técnica decidida.** El corte se maneja en el evento DOM `cut` (`handleDOMEvents.cut`), con un plugin de una extensión Tiptap registrada en `noteExtensions`. Con selección vacía y editor editable:
  1. escribe en `event.clipboardData`;
  2. llama a `preventDefault`;
  3. despacha una sola transacción con `uiEvent: 'cut'`;
  4. devuelve `true`.

  No usa `navigator.clipboard`, que es asíncrono, pide permiso y podría borrar sin copiar. Si falta `clipboardData`, no borra. La lógica vive en una función pura `lineCut(state)`, que devuelve `{ text, tr }` o `null`, para probarla sin DOM.

  **Alternativa preautorizada:** si la prueba roja demuestra que Chromium no emite `cut` con la selección colapsada, interceptar `Mod-x` en `keydown`, seleccionar el rango de la fila y dejar que el navegador emita `cut`. Después se aplica el mismo resultado. Registrarlo en la tarea.

## Criterios de aceptación

| ID | Dado / cuando / entonces | Nivel de prueba | Archivo de test | Tarea |
|---|---|---|---|---|
| AC-01 | Nota abierta a 1280 px con IA. Al seleccionar una fila y luego quitar la selección, la barra, el área de escritura y la pestaña activa conservan `y` y alto (±0,5 px). La herramienta pasa de deshabilitada a habilitada y vuelve | E2E desktop | `e2e/tests/ai-workspace.spec.ts`, «ai workspace: consult tool keeps the editor still» | T-111 |
| AC-02 | Igual que AC-01 a 375 px. La herramienta se ve completa dentro del ancho, sin desplazar la barra acoplada | E2E mobile | Mismo test, proyecto mobile | T-111 |
| AC-03 | Con una selección, la herramienta abre IA con la vista previa exacta. Sigue verde el recorrido actual de fragmentos | E2E | «ai workspace: previews saved note fragments» | T-111 |
| AC-04 | Si falla el guardado previo, o si la nota cambió, el aviso aparece en el `Snackbar` y ningún elemento se inserta entre la barra y el área de escritura | Componente | `client/src/features/notes/editor/NoteEditor.test.tsx` | T-111 |
| AC-05 | Sin opciones de IA, en solo lectura o sin `saveAiSource` no hay herramienta. Con ellas, la herramienta está en la barra con o sin selección | Componente | Mismo archivo | T-111 |
| AC-06 | Filas A, B y C, con el cursor sin selección en B. Ctrl+X deja A y C, el margen muestra 1 y 2, y el portapapeles tiene `B\n`. Ctrl+Z restaura A, B y C. Un segundo Ctrl+X vuelve a dejar A y C. Ctrl+V al comienzo de A deja B, A y C, y eso persiste al recargar | E2E desktop | `e2e/tests/editor-ergonomics.spec.ts`, «line cut: Ctrl+X without a selection cuts the current line» | T-112 |
| AC-07 | Variantes de L2 a L4: título, elemento de lista intermedio y único, casilla, línea de código intermedia y única, única fila del documento, selección no vacía (`null`) y deshacer en un paso | Unitario | `client/src/features/notes/editor/lineCut.test.ts` | T-112 |

## Contrato backend

Sin cambios. No hay API, datos, permisos ni migraciones.

## Frontend

- Solo cambia `client/`. Textos en español. La herramienta y el aviso son accesibles por teclado y por lector de pantalla.
- La barra acoplada del teléfono sigue en 44 px y sin desbordar a 320, 360 ni 375 px. La cabecera de Notas con IA no cambia ([notes-phone-ai.spec.ts](../../e2e/tests/notes-phone-ai.spec.ts)).
- El aviso de pegado inválido («El texto supera los límites…») queda fuera: es un error poco frecuente y no lo dispara la selección.

## Datos y compatibilidad

Sin migraciones. El XLSX, las versiones y el autoguardado no cambian. El tráiler y la demo de T-110 muestran el botón en la ubicación anterior. No se regraban.

## Fuera de alcance

- Pegado «de fila completa» al estilo VS Code, que inserta la fila arriba sin importar la columna del cursor.
- Atajos de borrar o duplicar línea (Ctrl+Mayús+K, Alt+flechas).
- Prueba en Android físico con teclado real: sigue en el pendiente SP-06 del dueño.
- Mover otros avisos del editor, como conflicto o error de guardado.

## Tareas y dependencias

| Tarea | Resultado observable | Depende de | Estado se consulta en | Salida para continuar |
|---|---|---|---|---|
| [T-111](../tasks/T-111-ai-tool-in-toolbar.md) | «✦ Consultar con IA» en la barra; seleccionar no mueve nada | T-110 done | Su tarea | AC-01 a AC-05 y MERGED |
| [T-112](../tasks/T-112-line-cut.md) | Ctrl+X sin selección corta la fila | T-111 MERGED (WIP1) | Su tarea | AC-06 y AC-07 y MERGED. Vuelve al dueño para la aceptación |

## Validación de planificación

Frontera planner en Claude Code desktop (Opus 5.5), 2026-12-05, sobre `main` `5d9d219`. Pedido del dueño en la sesión con dos capturas. La forma deshabilitada y visible sin selección, la ubicación en el teléfono y la definición de línea en bloques de código son decisiones del planner, alineadas con el criterio del dueño de «nunca mover la disposición». Si el dueño prefiere otra variante, se cambia esta spec antes de implementar.

## Ajuste del dueño del 2026-12-22 · Tab

En el contenido de una nota editable, Tab escribe dos espacios, igual que dos pulsaciones de la barra espaciadora. Vale en párrafos, títulos, listas y bloques de código, y reemplaza la selección si la hay. Tab deja de mover el foco, por eso hay dos salidas con teclado: Mayús+Tab, y Escape seguido de Tab. Esa segunda salida conserva el acceso a las casillas y a los controles del bloque de código. Con sugerencias de referencias a la vista, Tab sigue llevando a la lista. Tarea: [T-115](../tasks/T-115-tab-and-large-images.md).
