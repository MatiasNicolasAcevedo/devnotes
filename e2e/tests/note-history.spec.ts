import { expect, login, test } from './fixtures';
import { createTab, saveAcknowledged } from './notes-tabs-helpers';

test('note history: filter, compare, open and restore with a backup of the working note', async ({ page, identity, isMobile }, testInfo) => {
  await login(page, identity);
  await page.goto('/notes?space=work');
  const saveVersion = page.getByRole('button', { name: 'Guardar versión', exact: true });
  const version = async (text: string) => {
    await page.getByRole('textbox', { name: 'Contenido', exact: true }).fill(text);
    const posted = page.waitForResponse((response) =>
      response.request().method() === 'POST' && /\/free-notes\/[^/]+\/versions$/.test(response.url()),
    );
    await saveVersion.click();
    expect((await posted).status()).toBe(201);
    await expect(saveVersion).toBeEnabled();
  };
  await createTab(page, 'Plan ficticio', isMobile);
  await version('Plan original');
  await version('Plan revisado');
  const editor = await createTab(page, 'Comandos ficticios', isMobile);
  await version('Comandos originales');
  await version('Comandos revisados');

  // Salir en el debounce obliga a completar y reconocer el autosave antes de comparar.
  const acknowledged = saveAcknowledged(page);
  await editor.fill('Borrador que debe quedar respaldado');
  const history = page.getByRole('link', { name: 'Historial', exact: true });
  await history.click();
  expect((await acknowledged).ok()).toBe(true);
  const list = page.getByRole('region', { name: 'Versiones guardadas' });
  const detail = page.getByRole('region', { name: 'Detalle de versión' });
  await expect(list.getByRole('button', { name: /Plan ficticio.*Plan original/ })).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: 'Filtros del historial' }).click();
  await page.getByRole('combobox', { name: 'Filtrar por nota' }).click();
  await page.getByRole('option', { name: 'Comandos ficticios', exact: true }).click();
  await expect(list.getByRole('button', { name: /Plan ficticio/ })).toHaveCount(0);
  await list.getByRole('button', { name: /Comandos ficticios.*Comandos originales/ }).click();
  await expect(detail.getByText('Borrador que debe quedar respaldado', { exact: true })).toBeVisible();
  await expect(detail.getByText('Comandos originales', { exact: true })).toBeVisible();
  const restore = detail.getByRole('button', { name: isMobile ? 'Restaurar' : 'Restaurar como actual', exact: true });
  await expect(restore).toBeEnabled();
  await expect(restore).toBeInViewport({ ratio: 1 });
  await page.mouse.move(0, 0);
  await page.screenshot({ path: testInfo.outputPath(isMobile ? 'note-history-375.png' : 'note-history-1280.png'), animations: 'disabled' });

  await detail.getByRole('button', { name: 'Abrir en pestaña' }).click();
  const snapshotTab = page.getByRole('tab', { name: /^Comandos ficticios · versión del/ });
  await expect(snapshotTab).toHaveAttribute('aria-selected', 'true');
  const snapshot = page.getByRole('tabpanel').getByRole('textbox', { name: 'Versión de solo lectura' });
  await expect(snapshot).toHaveAttribute('aria-readonly', 'true');
  await expect(snapshot).toHaveText('Comandos originales');
  await page.getByRole('button', { name: 'Restaurar como actual' }).click();
  await page.getByRole('alertdialog', { name: '¿Restaurar esta versión?' })
    .getByRole('button', { name: 'Restaurar', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Versión restaurada' })).toBeVisible();
  await page.getByRole('tab', { name: 'Comandos ficticios', exact: true }).click();
  await expect(editor).toHaveText('Comandos originales');
  await page.reload();
  await expect(snapshotTab).toHaveCount(0);
  await expect(editor).toHaveText('Comandos originales');

  await history.click();
  await expect(list.getByRole('button', { name: /Comandos ficticios.*Borrador que debe quedar respaldado.*Actual/ })).toBeVisible();
});

test('note history: phone opens a full-screen version and restores focus on return', async ({ page, identity, isMobile }, testInfo) => {
  test.skip(!isMobile, 'Caso del proyecto mobile');
  await login(page, identity);
  await page.goto('/notes?space=work');
  const editor = await createTab(page, 'Comandos ficticios', true);
  await editor.fill('Primera versión ficticia');
  await page.getByRole('button', { name: 'Guardar versión', exact: true }).click();
  await expect(page.getByText(/^Versión guardada/)).toBeVisible();
  await page.getByRole('link', { name: 'Historial', exact: true }).click();
  await expect(page.getByText('Las versiones duran 15 días. La última de cada nota se conserva siempre.')).toBeVisible();
  const row = page.getByRole('region', { name: 'Versiones guardadas' })
    .getByRole('button', { name: /Comandos ficticios.*Primera versión ficticia.*Actual/ });
  await expect(row).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('07-historial-375.png') });
  await row.click();
  const detail = page.getByRole('region', { name: 'Detalle de versión' });
  const back = detail.getByRole('button', { name: 'Volver' });
  await expect(back).toBeFocused();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Cambios', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await detail.getByRole('button', { name: 'Solo esta versión', exact: true }).click();
  await expect(detail.getByRole('textbox', { name: 'Versión de solo lectura' })).toHaveText('Primera versión ficticia');
  await expect(detail.getByRole('button', { name: 'Restaurar', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByRole('button', { name: 'Abrir en pestaña', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByRole('button', { name: 'Copiar texto', exact: true }).last()).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('07-historial-detalle-375.png') });
  await back.click();
  await expect(row).toBeFocused();
});
