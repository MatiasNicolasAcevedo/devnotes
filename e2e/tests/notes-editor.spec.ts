import { csrfHeaders, expect, login, test } from './fixtures';

test('notes editor: formats, numbers and reloads a unified free note', async ({ page, identity }, testInfo) => {
  await login(page, identity);
  const headers = await csrfHeaders(page);
  const reference = await page.request.post('/api/v1/reference-items?space=work', {
    headers, data: { title: 'Referencia T-103', description: 'Contenido ficticio' },
  });
  expect(reference.status()).toBe(201);

  await page.goto('/free-notes/new?space=work');
  await page.getByRole('textbox', { name: 'Título' }).fill('Nota ficticia T-103');
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  const toolbar = page.getByRole('toolbar', { name: 'Herramientas del editor' });
  const button = (name: string) => toolbar.getByRole('button', { name, exact: true });
  const type = (text: string) => page.keyboard.insertText(text);
  await editor.click();
  await type('Guía de lanzamiento');
  await editor.press('Control+Alt+2');
  await expect(button('Título 2')).toHaveAttribute('aria-pressed', 'true');
  await editor.press('End');
  await editor.press('Enter');
  await button('Separador').click();
  await type('ABC-1279');
  await editor.press('Home');
  await editor.press('Shift+End');
  // ProseMirror actualiza su selección después del selectionchange del navegador.
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('ABC-1279');
  await expect(button('Enlace')).toBeEnabled();
  await page.keyboard.press('Control+k');
  const linkDialog = page.getByRole('dialog', { name: /Agregar enlace/ });
  await linkDialog.getByRole('textbox', { name: 'URL' }).fill('ejemplo.test/ABC-1279');
  await linkDialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(linkDialog).toBeHidden();
  await editor.press('End');
  await editor.press('Enter');
  await button('Insertar referencia').click();
  const referenceDialog = page.getByRole('dialog', { name: 'Insertar referencia' });
  await referenceDialog.getByRole('textbox', { name: 'Buscar referencia' }).fill('Referencia T-103');
  await referenceDialog.getByText('Referencia T-103', { exact: true }).click();
  await expect(referenceDialog).toBeHidden();
  await editor.press('End');
  await editor.press('Enter');
  await button('Viñetas').click();
  await type('Preparar');
  await editor.press('Enter');
  await type('Verificar');
  await editor.press('Enter');
  await editor.press('Enter');
  await button('Casillas').click();
  await type('Listo');
  await editor.getByRole('checkbox', { name: 'Casilla: Listo' }).check();
  await editor.press('End');
  await editor.press('Enter');
  await editor.press('Enter');
  await button('Bloque de código').click();
  await editor.getByRole('combobox', { name: 'Lenguaje del bloque de código' }).selectOption('sql');
  await type('SELECT 1');
  await editor.press('Enter');
  await type('SELECT 2');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Editar nota' })).toBeVisible();
  await page.reload();

  await expect(editor.getByRole('heading', { level: 2 })).toHaveText('Guía de lanzamiento');
  await expect(editor.locator('hr')).toHaveAttribute('data-width', '100');
  await expect(editor.getByRole('link', { name: 'ABC-1279' })).toHaveAttribute('href', 'https://ejemplo.test/ABC-1279');
  // Tras recargar, el título del átomo se resuelve en una consulta independiente de la nota.
  await expect(editor.getByText('@Referencia T-103', { exact: true })).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Ver vista previa de Referencia T-103' })).toBeVisible();
  await expect(editor.locator('ul:not([data-type]) > li')).toHaveText(['Preparar', 'Verificar']);
  await expect(editor.getByRole('checkbox', { name: 'Casilla: Listo' })).toBeChecked();
  await expect(editor.locator('.code-keyword')).toHaveText(['SELECT', 'SELECT']);
  const numbered = editor.locator(':scope > :is(p, h2, hr, .react-renderer), li');
  await expect(numbered).toHaveCount(8);
  expect(await numbered.evaluateAll((blocks) => blocks.map((block) => {
    const before = getComputedStyle(block, '::before');
    return [before.content, getComputedStyle(block).counterIncrement];
  }))).toEqual(Array.from({ length: 8 }, () => ['counter(daily-line)', 'daily-line 1']));
  await expect(button('Párrafo')).toHaveCSS('width', '32px');
  await page.getByRole('main').screenshot({ path: testInfo.outputPath('t103-1280.png'), animations: 'disabled' });

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(button('Párrafo')).toHaveCSS('width', '44px');
  await expect(button('Párrafo')).toHaveCSS('height', '44px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole('main').screenshot({ path: testInfo.outputPath('t103-375.png'), animations: 'disabled' });
});
