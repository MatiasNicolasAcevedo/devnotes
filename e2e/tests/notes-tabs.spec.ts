import { expect, layout, login, test } from './fixtures';


import { createTab, isPhoneNotes, openAllNotes, requestNoteDeletion, saveAcknowledged } from './notes-tabs-helpers';

test('notes tabs: desktop lifecycle, persistent order and Ctrl+S', async ({ page, identity, isMobile }, testInfo) => {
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
  if (await isPhoneNotes(page)) {
    await page.getByRole('button', { name: 'Acciones de la nota', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Renombrar', exact: true }).click();
  } else {
    await tab.press('F2');
  }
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

  if (await isPhoneNotes(page)) {
    const orderPanel = await openAllNotes(page);
    await orderPanel.getByRole('button', { name: 'Acciones de Incidente editado' }).click();
    await page.getByRole('menuitem', { name: 'Subir', exact: true }).click();
    await orderPanel.getByRole('button', { name: 'Cerrar', exact: true }).click();
  } else {
    await edited.press('Alt+ArrowLeft');
  }
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Incidente editado');
  await page.reload();
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Incidente editado');
  await expect(edited).toHaveAttribute('aria-selected', 'true');
  await expect(content).toHaveText('Texto ficticio de T-104');
  await page.screenshot({ path: testInfo.outputPath(isMobile ? 'notes-tabs-375.png' : 'notes-tabs-1280.png') });

  await page.getByRole('button', { name: 'Cerrar pestaña Incidente editado' }).click();
  await expect(edited).toHaveCount(0);
  await (await openAllNotes(page)).getByRole('button', { name: /^Incidente editado/ }).click();
  await expect(content).toHaveText('Texto ficticio de T-104');

  const deletionPanel = await openAllNotes(page);
  await requestNoteDeletion(page, deletionPanel, 'Incidente editado');
  const confirm = page.getByRole('alertdialog', { name: '¿Eliminar «Incidente editado»?' });
  await expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(edited).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^Incidente editado/ })).toHaveCount(0);
});

test('notes tabs: phone keeps the active close control visible after naming a tab', async ({ page, identity, isMobile }) => {
  test.skip(!isMobile, 'Caso del proyecto mobile');
  await login(page, identity);
  await createTab(page, 'Comandos de ejemplo 1280');
  const title = 'Comandos de ejemplo 375';
  await createTab(page, title);
  const strip = page.getByRole('tablist', { name: 'Notas abiertas' });
  expect(await strip.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
  await expect(page.getByRole('button', { name: 'Cerrar pestaña ' + title, exact: true }))
    .toBeInViewport({ ratio: 1 });
});

test('notes tabs: phone can edit, version, reopen and delete a note', async ({ page, identity, isMobile }, testInfo) => {
  test.skip(!isMobile, 'Caso del proyecto mobile');
  await login(page, identity);
  await page.goto('/notes?space=work');
  const content = await createTab(page, 'Nota móvil ficticia');
  await createTab(page, 'Segunda nota ficticia');
  const first = page.getByRole('tab', { name: 'Nota móvil ficticia' });
  await expect(page.getByRole('button', { name: 'Cerrar pestaña Nota móvil ficticia' })).toHaveCount(0);
  await first.click();
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await content.fill('Contenido móvil');

  const save = page.getByRole('button', { name: 'Guardar versión', exact: true });
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(page.getByText(/^Versión guardada/)).toBeVisible();
  await page.getByRole('alert').filter({ hasText: /^Versión guardada/ }).getByRole('button').click();
  await layout(page, '.note-toolbar, .note-tabs-list');
  for (const control of await page.getByRole('banner').locator('a:visible, button:visible').all()) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }

  const toolbar = page.getByRole('toolbar', { name: 'Herramientas del editor' });
  const geometry = await toolbar.evaluate((bar) => {
    const buttons = [...bar.querySelectorAll('button')].map((button) => button.getBoundingClientRect());
    const nav = document.querySelector('nav[aria-label="Navegación principal"]')!.getBoundingClientRect();
    return {
      rows: new Set(buttons.map((button) => Math.round(button.top))).size,
      target: Math.min(...buttons.map((button) => Math.min(button.width, button.height))),
      gap: nav.top - bar.getBoundingClientRect().bottom,
      scroll: bar.scrollWidth > bar.clientWidth,
    };
  });
  expect(geometry.rows).toBe(1);
  expect(geometry.target).toBeGreaterThanOrEqual(44);
  expect(geometry.gap).toBeGreaterThanOrEqual(0);
  expect(geometry.gap).toBeLessThanOrEqual(1);
  expect(geometry.scroll).toBe(true);
  await toolbar.evaluate((bar) => { bar.scrollLeft = 0; });
  await first.evaluate((tab) => tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  await page.screenshot({ path: testInfo.outputPath('03-nota-abierta-375.png') });

  // Vista CSS con recorte simulado. La validación del teclado de Android sigue en SP-06.
  await content.focus();
  await page.evaluate(() => {
    if (!window.visualViewport) throw new Error('visualViewport no disponible');
    Object.defineProperty(window.visualViewport, 'height', {
      configurable: true,
      value: window.innerHeight - 260,
    });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(page.getByText('Nota móvil ficticia · 1 de 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toHaveCount(0);
  const hideKeyboard = page.getByRole('button', { name: 'Ocultar teclado' });
  await expect(hideKeyboard).toBeVisible();
  expect(await hideKeyboard.evaluate((button) =>
    Math.round(window.innerHeight - button.getBoundingClientRect().bottom),
  )).toBe(260);
  await page.screenshot({
    path: testInfo.outputPath('04-escribiendo-375.png'),
    clip: { x: 0, y: 0, width: 375, height: 552 },
  });
  await hideKeyboard.click();
  await expect(content).not.toBeFocused();
  await page.evaluate(() => {
    if (!window.visualViewport) throw new Error('visualViewport no disponible');
    Reflect.deleteProperty(window.visualViewport, 'height');
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar pestaña Nota móvil ficticia' }).click();
  const panel = await openAllNotes(page);
  await expect(panel).toBeInViewport({ ratio: 1 });
  await panel.getByRole('button', { name: 'Acciones de Nota móvil ficticia' }).click();
  await page.screenshot({ path: testInfo.outputPath('05-todas-las-notas-375.png'), animations: 'disabled' });
  await page.getByRole('menuitem', { name: 'Abrir', exact: true }).click();
  await expect(content).toHaveText('Contenido móvil');

  await page.getByRole('button', { name: 'Acciones de la nota', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Eliminar…', exact: true }).click();
  const confirm = page.getByRole('alertdialog', { name: '¿Eliminar «Nota móvil ficticia»?' });
  await expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('06-eliminar-375.png'), animations: 'disabled' });
  await confirm.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(first).toHaveCount(0);
  const remaining = await openAllNotes(page);
  await expect(remaining.getByRole('button', { name: /^Nota móvil ficticia/ })).toHaveCount(0);
  await remaining.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(remaining).toHaveCount(0);
});

for (const initiallyOpen of [true, false]) {
  test(`notes tabs: phone renames an initially ${initiallyOpen ? 'active' : 'closed'} note from All Notes`, async ({ page, identity, isMobile }) => {
    test.skip(!isMobile, 'Caso del proyecto mobile');
    await login(page, identity);
    await page.goto('/notes?space=work');
    const title = 'Nota para renombrar';
    const renamed = 'Nota renombrada desde el panel';
    await createTab(page, title);
    const tab = page.getByRole('tab', { name: title, exact: true });
    if (initiallyOpen) {
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    } else {
      await page.getByRole('button', { name: `Cerrar pestaña ${title}`, exact: true }).click();
      await expect(tab).toHaveCount(0);
    }

    const panel = await openAllNotes(page);
    await panel.getByRole('button', { name: `Acciones de ${title}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Renombrar', exact: true }).click();
    await expect(panel).toHaveCount(0);
    const input = page.getByRole('textbox', { name: 'Título', exact: true });
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(title);
    await input.fill(renamed);
    const saved = saveAcknowledged(page);
    await input.press('Enter');
    expect((await saved).ok()).toBe(true);
    const renamedTab = page.getByRole('tab', { name: renamed, exact: true });
    await expect(renamedTab).toHaveAttribute('aria-selected', 'true');
    await page.reload();
    await expect(renamedTab).toHaveAttribute('aria-selected', 'true');
    await expect((await openAllNotes(page)).getByRole('button', { name: new RegExp(`^${renamed}`) })).toBeVisible();
  });
}
