import { expect, layout, login, test } from './fixtures';


import { createTab, openAllNotes } from './notes-tabs-helpers';

test('notes tabs: desktop lifecycle, persistent order and Ctrl+S', async ({ page, identity }, testInfo) => {
  await login(page, identity);
  await page.goto('/notes?space=work');
  await expect(page.getByText('Todavía no hay notas')).toBeVisible();
  await createTab(page, 'Primera ficticia');

  const panel = await openAllNotes(page);
  const search = panel.getByRole('textbox', { name: 'Buscar o crear nota…' });
  await search.fill('Incidente ficticio');
  await search.press('Enter');
  const tab = page.getByRole('tab', { name: 'Incidente ficticio' });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await tab.press('F2');
  await page.getByRole('textbox', { name: 'Título', exact: true }).fill('Incidente editado');
  await page.getByRole('textbox', { name: 'Título', exact: true }).press('Enter');
  const edited = page.getByRole('tab', { name: 'Incidente editado' });
  const content = page.getByRole('textbox', { name: 'Contenido' });
  await content.fill('Texto ficticio de T-104');

  const posted = page.waitForResponse((response) =>
    response.request().method() === 'POST' && /\/free-notes\/[^/]+\/versions$/.test(response.url()),
  );
  await content.press('Control+s');
  const response = await posted;
  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({
    created: true, document: { content: [{ content: [{ text: 'Texto ficticio de T-104' }] }] },
  });
  await expect(page.getByText(/^Versión guardada/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar versión' }).click();
  await expect(page.getByText('Sin cambios desde la última versión')).toBeVisible();

  await edited.press('Alt+ArrowLeft');
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Incidente editado');
  await page.reload();
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Incidente editado');
  await expect(edited).toHaveAttribute('aria-selected', 'true');
  await expect(content).toHaveText('Texto ficticio de T-104');
  await page.screenshot({ path: testInfo.outputPath('notes-tabs-1280.png') });

  await page.getByRole('button', { name: 'Cerrar pestaña Incidente editado' }).click();
  await expect(edited).toHaveCount(0);
  await (await openAllNotes(page)).getByRole('button', { name: /^Incidente editado/ }).click();
  await expect(content).toHaveText('Texto ficticio de T-104');

  await (await openAllNotes(page)).getByRole('button', { name: 'Eliminar Incidente editado' }).click();
  const confirm = page.getByRole('alertdialog', { name: '¿Eliminar «Incidente editado»?' });
  await expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(edited).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^Incidente editado/ })).toHaveCount(0);
});

test('notes tabs: phone can edit, version and reopen a note', async ({ page, identity, isMobile }, testInfo) => {
  test.skip(!isMobile, 'Caso del proyecto mobile');
  await login(page, identity);
  await page.goto('/notes?space=work');
  const content = await createTab(page, 'Nota móvil ficticia');
  await content.fill('Contenido móvil');
  await page.getByRole('button', { name: 'Guardar versión', exact: true }).click();
  await expect(page.getByText(/^Versión guardada/)).toBeVisible();
  await layout(page);
  const toolbar = page.getByRole('toolbar', { name: 'Herramientas del editor' });
  const toolRows = await toolbar.getByRole('button').evaluateAll((buttons) =>
    new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top / 8))).size,
  );
  expect(toolRows).toBeLessThanOrEqual(2);
  await content.focus();
  await page.screenshot({ path: testInfo.outputPath('notes-tabs-375.png') });
  await page.getByRole('button', { name: 'Cerrar pestaña Nota móvil ficticia' }).click();
  await (await openAllNotes(page)).getByRole('button', { name: /^Nota móvil ficticia/ }).click();
  await expect(content).toHaveText('Contenido móvil');
});
