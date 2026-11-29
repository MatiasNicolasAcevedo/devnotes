import { expect, login, test } from './fixtures';
import { createTab, saveAcknowledged } from './notes-tabs-helpers';

test('note history: filter, compare, open and restore with a backup of the working note', async ({ page, identity }, testInfo) => {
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
  await createTab(page, 'Plan ficticio');
  await version('Plan original');
  await version('Plan revisado');
  const editor = await createTab(page, 'Comandos ficticios');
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
  await page.getByRole('combobox', { name: 'Filtrar por nota' }).click();
  await page.getByRole('option', { name: 'Comandos ficticios', exact: true }).click();
  await expect(list.getByRole('button', { name: /Plan ficticio/ })).toHaveCount(0);
  await list.getByRole('button', { name: /Comandos ficticios.*Comandos originales/ }).click();
  await expect(detail.getByText('Borrador que debe quedar respaldado', { exact: true })).toBeVisible();
  await expect(detail.getByText('Comandos originales', { exact: true })).toBeVisible();
  const restore = detail.getByRole('button', { name: 'Restaurar como actual' });
  await expect(restore).toBeEnabled();
  await expect(restore).toBeInViewport({ ratio: 1 });
  await page.mouse.move(0, 0);
  await page.screenshot({ path: testInfo.outputPath('note-history-1280.png'), animations: 'disabled' });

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
