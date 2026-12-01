import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { csrfHeaders, expect, interactiveLogin, login, logout, test } from './fixtures';

const versionTitle = 'Copia manual ficticia';
const versionsPath = '/api/spaces/work/note-versions';
const title = 'Guía de Trabajo ficticia';
const freePath = '/api/spaces/work/free-notes';
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const document = (...lines: string[]) => ({ type: 'doc', content: lines.map(paragraph) });

async function openTools(page: Page, action: 'Abrir al lado' | 'Ver consulta') {
  const tools = page.getByRole('button', { name: 'Más herramientas', exact: true });
  await tools.press('Enter');
  const choices = page.getByRole('menu', { name: 'Más herramientas' });
  const option = choices.getByText(action, { exact: true });
  await expect(option).toBeVisible();
  await option.press('Enter');
}

async function createNote(page: Page, title: string, content: { type: string; content: unknown[] }, space = 'work') {
  const response = await page.request.post(`/api/spaces/${space}/free-notes`, {
    headers: await csrfHeaders(page),
    data: {
      attemptId: randomUUID().replace(/^(.{14})./, (_, prefix: string) => `${prefix}7`),
      title,
      document: content,
    },
  });
  expect(response.status()).toBe(201);
  return response.json() as Promise<{ id: string; revision: number }>;
}

async function seedVersion(page: Page) {
  const { id, revision } = await createNote(page, versionTitle, document('Versión manual ficticia'));
  const save = await page.request.post(`${freePath}/${id}/versions`, {
    headers: await csrfHeaders(page), data: { expectedRevision: revision },
  });
  expect(save.ok()).toBe(true);
  const list = await page.request.get(`${versionsPath}?noteId=${id}`);
  expect(list.status()).toBe(200);
  const { items } = await list.json();
  return items[0].id as string;
}

function seedSource(page: Page) {
  return createNote(page, title, {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Encabezado de consulta' }] },
      { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [paragraph('Paso hecho')] }] },
      ...Array.from({ length: 60 }, (_, index) => paragraph(`Renglón ficticio ${index + 1}`)),
    ],
  });
}

test('side reading: preserves the editor, restores consultation on reflow and opens the exact saved version', async ({
  page, context, identity, isMobile,
}) => {
  await login(page, identity);
  const source = await seedSource(page);
  const versionId = await seedVersion(page);
  const writing = await createNote(page, 'Borrador', document('Inicial'));
  const viewport = page.viewportSize()!;
  await page.goto(`/notes/${writing.id}?space=work`);
  const writingEditor = page.getByRole('textbox', { name: 'Contenido' });
  await expect(writingEditor).toHaveAttribute('contenteditable', 'true');
  if (isMobile) {
    await page.getByRole('button', { name: 'Más herramientas', exact: true }).click();
    const tools = page.getByRole('menu', { name: 'Más herramientas' });
    await expect(tools).toBeVisible();
    await expect(tools.getByRole('menuitem', { name: 'Abrir al lado' })).toHaveCount(0);
    await expect(tools.getByRole('menuitem', { name: 'Ver consulta' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1280, height: viewport.height });
  }
  const saved = page.waitForResponse(response =>
    new URL(response.url()).pathname === `${freePath}/${writing.id}`
    && response.request().method() === 'PUT',
  );
  await writingEditor.fill('Borrador independiente');
  expect((await saved).status()).toBe(200);
  await writingEditor.press('End');
  await writingEditor.press('Shift+Home');
  const selection = await page.evaluate(() => getSelection()?.toString());
  expect(selection).toBe('Borrador independiente');
  await openTools(page, 'Abrir al lado');
  const selector = page.getByRole('dialog', { name: 'Elegir una consulta' });
  await expect(selector.getByRole('region', { name: 'Versiones guardadas' })).toBeVisible();
  await expect(selector.getByRole('region', { name: 'Notas' })).toBeVisible();
  await selector.getByRole('button', { name: title }).press('Enter');
  const reader = page.getByRole('complementary', { name: title });
  await expect(reader.getByRole('heading', { name: title })).toBeFocused();
  await expect(reader.getByRole('heading', { name: 'Encabezado de consulta', level: 2 })).toBeVisible();
  const checkbox = reader.getByRole('checkbox', { name: 'Casilla: Paso hecho' });
  await expect(checkbox).toBeChecked();
  await expect(checkbox).toBeDisabled();
  const writingViewport = page.getByLabel('Área de escritura', { exact: true }).first();
  const writingScroll = await writingViewport.evaluate(element => element.scrollTop);
  const readingViewport = reader.getByLabel('Área de escritura', { exact: true });
  await readingViewport.evaluate(element => { element.scrollTop = 200; });
  await expect.poll(() => readingViewport.evaluate(element => element.scrollTop)).toBe(200);
  expect(await writingViewport.evaluate(element => element.scrollTop)).toBe(writingScroll);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await reader.getByRole('button', { name: 'Copiar texto' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('Paso hecho');
  await reader.getByRole('button', { name: 'Volver a escribir' }).press('Enter');
  await expect(writingEditor).toBeFocused();
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(selection);
  const editorWidth = (await writingEditor.boundingBox())!.width;
  const readerWidth = (await reader.boundingBox())!.width;
  expect(editorWidth).toBeGreaterThanOrEqual(440);
  expect(readerWidth).toBeGreaterThanOrEqual(320);
  expect(editorWidth / readerWidth).toBeCloseTo(1.5, 1);

  await page.setViewportSize({ width: isMobile ? viewport.width : 1120, height: viewport.height });
  await expect(reader).toHaveCount(0);
  await expect(writingEditor).toBeFocused();
  await expect(writingEditor).toHaveText('Borrador independiente');
  await page.setViewportSize({ width: 1280, height: viewport.height });
  await expect(reader.getByRole('textbox', { name: 'Nota en consulta' })).toBeVisible();
  await reader.getByRole('button', { name: 'Cerrar consulta' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Más herramientas', exact: true })).toBeFocused();

  await page.goto(`/notes/${source.id}?space=work`);
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  await expect(editor).toContainText('Renglón ficticio 60');
  await openTools(page, 'Abrir al lado');
  await expect(selector.getByRole('button', { name: title })).toHaveCount(0);
  await selector.getByRole('region', { name: 'Versiones guardadas' }).getByRole('button', { name: new RegExp(versionTitle) }).press('Enter');
  const savedReader = page.getByRole('complementary', { name: new RegExp(versionTitle) });
  await expect(savedReader.getByRole('textbox', { name: 'Versión en consulta' })).toHaveText('Versión manual ficticia');
  await page.setViewportSize({ width: 1120, height: viewport.height });
  await expect(savedReader).toHaveCount(0);
  await openTools(page, 'Ver consulta');
  await expect(page).toHaveURL(`/history?versionId=${versionId}&space=work`);
  await expect(page.getByRole('textbox', { name: 'Versión de solo lectura' })).toHaveText('Versión manual ficticia');
});

test('side reading: a deleted source can be replaced and consultations never cross spaces', async ({
  page, identity,
}) => {
  await login(page, identity);
  const source = await seedSource(page);
  const versionId = await seedVersion(page);
  const writing = await createNote(page, 'Borrador', document('Inicial'));
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto(`/notes/${writing.id}?space=work`);
  await expect(page.getByRole('heading', { name: 'Notas' })).toBeAttached();
  const selector = page.getByRole('dialog', { name: 'Elegir una consulta' });
  const reader = page.getByRole('complementary', { name: title });
  await openTools(page, 'Abrir al lado');
  await selector.getByRole('button', { name: title }).click();
  await expect(reader.getByRole('textbox', { name: 'Nota en consulta' })).toBeVisible();
  await page.setViewportSize({ width: 1120, height: 812 });
  await expect(reader).toHaveCount(0);
  const deleted = await page.request.delete(`${freePath}/${source.id}?expectedRevision=${source.revision}`, {
    headers: await csrfHeaders(page),
  });
  expect(deleted.status()).toBe(204);
  await page.setViewportSize({ width: 1280, height: 812 });
  await reader.getByRole('button', { name: 'Elegir otra nota' }).click();
  await expect(selector.getByRole('button', { name: title })).toHaveCount(0);
  await selector.getByRole('region', { name: 'Versiones guardadas' }).getByRole('button', { name: new RegExp(versionTitle) }).click();
  const savedReader = page.getByRole('complementary', { name: new RegExp(versionTitle) });
  await expect(savedReader).toBeVisible();

  const switchSpace = async (from: string, to: string) => {
    await page.getByRole('button', { name: `Espacio: ${from}` }).click();
    await page.getByRole('menuitemradio', { name: to }).click();
    await expect(page.getByRole('button', { name: `Espacio: ${to}` })).toBeVisible();
  };
  await createNote(page, 'Nota de Personal', document('Inicial'), 'personal');
  await switchSpace('Trabajo', 'Personal');
  await expect(savedReader).toHaveCount(0);
  await openTools(page, 'Abrir al lado');
  await expect(selector.getByText('No hay versiones guardadas.')).toBeVisible();
  const personalRead = await page.request.get(`/api/spaces/personal/note-versions/${versionId}`);
  expect(personalRead.status()).toBe(404);
  await page.keyboard.press('Escape');
  await switchSpace('Personal', 'Trabajo');
  await expect(savedReader).toHaveCount(0);
  await openTools(page, 'Abrir al lado');
  await selector.getByRole('region', { name: 'Versiones guardadas' }).getByRole('button', { name: new RegExp(versionTitle) }).click();
  await expect(savedReader).toBeVisible();
});

test.describe('side reading session isolation', () => {
  test.use({ oidcMode: 'interactive' });

  test('side reading: signing out discards the consultation before a second account signs in', async ({
    page, identity,
  }) => {
    const account = await interactiveLogin(page, identity);
    const versionId = await seedVersion(page);
    const writing = await createNote(page, 'Borrador', document('Inicial'));
    await page.setViewportSize({ width: 1280, height: 812 });
    await page.goto(`/notes/${writing.id}?space=work`);
    const selector = page.getByRole('dialog', { name: 'Elegir una consulta' });
    await openTools(page, 'Abrir al lado');
    await selector.getByRole('region', { name: 'Versiones guardadas' }).getByRole('button', { name: new RegExp(versionTitle) }).click();
    const savedReader = page.getByRole('complementary', { name: new RegExp(versionTitle) });
    await expect(savedReader.getByRole('textbox', { name: 'Versión en consulta' })).toHaveText('Versión manual ficticia');
    await logout(page);
    await expect(page).toHaveURL('http://localhost/login');
    await expect(savedReader).toHaveCount(0);
    expect((await page.request.get(`${versionsPath}/${versionId}`)).status()).toBe(401);
    expect(await interactiveLogin(page, randomUUID())).not.toBe(account);
    const otherWriting = await createNote(page, 'Nota de la otra cuenta', document('Inicial'));
    await page.goto(`/notes/${otherWriting.id}?space=work`);
    await expect(savedReader).toHaveCount(0);
    await openTools(page, 'Abrir al lado');
    await expect(selector.getByText('No hay versiones guardadas.')).toBeVisible();
    expect((await page.request.get(`${versionsPath}/${versionId}`)).status()).toBe(404);
  });
});
