import { test, expect, control, readiness, interactiveLogin, layout, logout, savedIndicator } from './fixtures';
import { createTab, notesLayout, notesResource, saveAcknowledged } from './notes-tabs-helpers';

test.describe.configure({ timeout: 120_000 });
const refPath = '/api/v1/reference-items';

/**
 * T-026 · Recorrido completo de vista previa accesible.
 *
 * Crea referencia, la inserta en nota con @, guarda nota y versión,
 * edita el título de la referencia y comprueba que trabajo e historial
 * muestran el título actualizado. Borra la referencia y comprueba
 * "Referencia no disponible" en ambas. Prueba foco, teclado y estados.
 */
test('reference preview: insert, save, edit original, delete, and preview accessibility', async ({ page, browser, identity }) => {
  await control('reference-login');
  await readiness(page);
  await interactiveLogin(page, identity);

  const noteTitle = 'Nota con referencias';
  const openVersion = async () => {
    await page.getByRole('link', { name: 'Historial', exact: true }).click();
    await page.getByRole('region', { name: 'Versiones guardadas' })
      .getByRole('button', { name: new RegExp(noteTitle) }).click();
    const detail = page.getByRole('region', { name: 'Detalle de versión' });
    await detail.getByRole('button', { name: 'Solo esta versión', exact: true }).click();
    return detail.getByRole('textbox', { name: 'Versión de solo lectura' });
  };
  const leaveVersion = async () => {
    const back = page.getByRole('region', { name: 'Detalle de versión' })
      .getByRole('button', { name: 'Volver', exact: true });
    if (await back.isVisible()) await back.click();
  };

  /* 1. Crear referencia */
  await page.getByRole('link', { name: 'Referencias', exact: true }).click();
  await expect(page.getByText('No tenés elementos en esta página.')).toBeVisible();
  await page.getByRole('button', { name: 'Crear elemento', exact: true }).click();
  await page.getByRole('textbox', { name: 'Título', exact: false }).fill('Referencia E2E');
  await page.getByRole('textbox', { name: 'Descripción', exact: true }).fill('Descripción para vista previa');
  const creation = page.waitForResponse(r => new URL(r.url()).pathname === refPath && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  const createResp = await creation;
  expect(createResp.status()).toBe(201);
  const ref = await createResp.json();
  expect(ref.title).toBe('Referencia E2E');

  /* 2. Insertar referencia en nota con @ */
  await page.getByRole('link', { name: 'Notas', exact: true }).click();
  await expect(page).toHaveURL(/\/notes/);
  const editor = await createTab(page, noteTitle);

  // Escribir @ para abrir picker, esperar a que aparezca, luego escribir consulta con delay
  await editor.click();
  await page.keyboard.type('@');
  await expect(page.locator('[data-reference-picker]')).toBeVisible({ timeout: 5_000 });

  // Escribir la consulta; el picker deboucea 250 ms, así que se espera a que dispare la búsqueda.
  await page.keyboard.type('Referencia', { delay: 100 });
  // Esperar a que el debounce expire y la búsqueda devuelva resultados en el picker.
  await expect(page.locator('[data-reference-picker]')).toBeVisible({ timeout: 10_000 });
  // Seleccionar el primer resultado del picker (clic real, con comprobaciones de accionabilidad).
  const saveNote = saveAcknowledged(page);
  await page.locator('[data-reference-picker]').getByRole('button', { name: /Referencia E2E/ }).click();
  // Esperar a que el picker se cierre y el átomo aparezca.
  await expect(page.locator('[data-reference-picker]')).toBeHidden({ timeout: 5_000 });

  // El átomo debe aparecer con @Título
  await expect(page.getByText('@Referencia E2E')).toBeVisible({ timeout: 5_000 });

  /* 3. Guardar nota — esperar al debounce automático (700 ms) */
  const saveResp = await saveNote;
  expect(saveResp.status()).toBe(200);
  const note = await saveResp.json();
  expect(note.title).toBe(noteTitle);
  expect(note.document.content[0].content).toContainEqual({
    type: 'reference', attrs: { id: ref.id },
  });
  await expect(savedIndicator(page)).toBeVisible();

  /* 4. Guardar versión */
  const snapshotPath = notesResource(page) + '/versions';
  const savedVersion = page.waitForResponse(result =>
    new URL(result.url()).pathname === snapshotPath && result.request().method() === 'POST');
  await page.getByRole('button', { name: 'Guardar versión', exact: true }).click();
  expect((await savedVersion).status()).toBe(201);

  /* 5. Verificar historial muestra @Título */
  await expect(await openVersion()).toContainText('@Referencia E2E');

  /* 6. Editar título de la referencia original */
  await leaveVersion();
  await page.getByRole('link', { name: 'Referencias', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Referencia E2E' })).toBeVisible();
  await page.getByRole('button', { name: 'Editar Referencia E2E', exact: true }).click();
  await page.getByRole('textbox', { name: 'Título', exact: false }).fill('Referencia Editada');
  const update = page.waitForResponse(r => new URL(r.url()).pathname.startsWith(refPath) && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  const updateResp = await update;
  expect(updateResp.status()).toBe(200);
  const updatedRef = await updateResp.json();
  expect(updatedRef.title).toBe('Referencia Editada');

  /* 7. Reabrir la nota (navegar y recargar) y verificar título actualizado */
  await page.getByRole('link', { name: 'Notas', exact: true }).click();
  await expect(page).toHaveURL(/\/notes/);
  await page.reload();
  await expect(page.getByText('@Referencia Editada')).toBeVisible({ timeout: 10_000 });

  /* 8. Verificar historial también muestra título actualizado */
  await openVersion();
  await expect(page.getByText('@Referencia Editada')).toBeVisible({ timeout: 10_000 });

  /* 9. Prueba de accesibilidad: átomo tiene role button y tabIndex */
  const atom = page.locator('[data-reference-id]');
  await expect(atom).toHaveAttribute('role', 'button');
  await expect(atom).toHaveAttribute('tabindex', '0');

  /* 10. Prueba de teclado: Enter abre vista previa */
  await atom.focus();
  await expect(atom).toBeFocused();
  await page.keyboard.press('Enter');

  // La vista previa debe mostrar título y descripción
  // El Popper se renderiza en un portal; buscar el título
  await expect(page.getByText('Referencia Editada')).toHaveCount(2, { timeout: 5_000 }); // átomo + preview
  await expect(page.getByText('Descripción para vista previa')).toBeVisible();

  /* 11. Escape cierra vista previa y devuelve foco */
  await page.keyboard.press('Escape');
  await expect(atom).toBeFocused();

  /* 12. Borrar referencia original */
  await leaveVersion();
  await page.getByRole('link', { name: 'Referencias', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Referencia Editada' })).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar Referencia Editada', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click();
  await expect(page.getByText('Elemento eliminado.', { exact: true })).toBeVisible();

  /* 13. Reabrir la nota (navegar y recargar) y verificar "Referencia no disponible" */
  await page.getByRole('link', { name: 'Notas', exact: true }).click();
  await expect(page).toHaveURL(/\/notes/);
  await page.reload();
  await expect(page.getByText('Referencia no disponible')).toBeVisible({ timeout: 10_000 });

  /* 14. Verificar historial también muestra "Referencia no disponible" */
  await openVersion();
  await expect(page.getByText('Referencia no disponible')).toBeVisible({ timeout: 10_000 });
  await leaveVersion();

  /* 15. Verificar sin desborde horizontal a 375px */
  const mobileContext = await browser.newContext({ baseURL: 'http://localhost', viewport: { width: 375, height: 812 } });
  try {
    const mPage = await mobileContext.newPage();
    await interactiveLogin(mPage, identity);
    await mPage.getByRole('link', { name: 'Notas', exact: true }).click();
    await expect(mPage.getByRole('textbox', { name: 'Contenido' })).toBeVisible();
    await notesLayout(mPage);
  } finally {
    await mobileContext.close();
  }

  await layout(page);
  await logout(page);
  await expect(page).toHaveURL('http://localhost/login');
});
