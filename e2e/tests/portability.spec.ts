import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Locator, Page, Request, Response } from '@playwright/test';
import { accountButton, control, csrfHeaders, expect, interactiveLogin, layout, readiness, test } from './fixtures';
import { notesLayout } from './notes-tabs-helpers';

// A exports current notes through the browser. Empty B restores them against the real API, database and OIDC.
test.describe.configure({ timeout: 180_000 });

const origin = 'http://localhost';
const references = '/api/v1/reference-items';
const notes = '/api/spaces/work/free-notes';
const personalNotes = '/api/spaces/personal/free-notes';
const versions = '/api/spaces/work/note-versions';
const personalVersions = '/api/spaces/personal/note-versions';
const imageTexts = '/api/spaces/personal/image-texts';
const voiceNotes = '/api/v1/voice-notes';
const exportPath = '/api/v1/portability/export';
const previewPath = '/api/v1/portability/import-preview';
const importsPath = '/api/v1/portability/imports';
const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const href = 'https://jira.ejemplo.test/browse/ABC-1279';
const counts = { references: 1, voiceNotes: 1, imageTexts: 1, freeNotes: 2 };
const countsBySpace = {
  work: { ...counts, imageTexts: 0, freeNotes: 1 },
  personal: { references: 0, voiceNotes: 0, imageTexts: 1, freeNotes: 1 },
};
const countLines = ['Notas de voz: 1', 'Referencias: 1', 'Textos de Imagen: 1', 'Notas: 2'];

function on(path: string, method: string) {
  return (message: Request | Response) => {
    const request = 'request' in message ? message.request() : message;
    return new URL(request.url()).pathname === path && request.method() === method;
  };
}

async function json(page: Page, path: string) {
  const response = await page.request.get(path);
  expect(response.status(), `GET ${path}`).toBe(200);
  return response.json();
}

/** Estado completo de una cuenta por la API propia real, con la sesión de esa página. */
async function account(page: Page) {
  const referenceList = await json(page, references);
  const voiceList = await json(page, voiceNotes);
  const work = await json(page, notes);
  const personal = await json(page, personalNotes);
  const images = await json(page, imageTexts);
  expect(referenceList.totalElements).toBe(1);
  expect(voiceList.totalElements).toBe(1);
  expect(work.items).toHaveLength(1);
  expect(personal.items).toHaveLength(1);
  expect(images.items).toHaveLength(1);
  return {
    reference: referenceList.content[0],
    note: await json(page, `${notes}/${work.items[0].id}`),
    personal: await json(page, `${personalNotes}/${personal.items[0].id}`),
    image: await json(page, `${imageTexts}/${images.items[0].id}`),
    history: (await json(page, versions)).items,
    voice: await json(page, `${voiceNotes}/${voiceList.content[0].id}`),
  };
}

async function expectEmptyAccount(page: Page) {
  for (const path of [references, voiceNotes]) {
    expect((await json(page, path)).totalElements, path).toBe(0);
  }
  for (const path of [notes, personalNotes, versions, personalVersions, imageTexts]) {
    expect((await json(page, path)).items, path).toEqual([]);
  }
}

async function openData(page: Page) {
  await accountButton(page).click();
  await page.getByRole('menuitem', { name: 'Datos de la cuenta', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/data`);
  await expect(page.getByRole('heading', { level: 1, name: 'Datos de la cuenta' })).toBeVisible();
}

/** La nota visible: marca, enlace, separador de 50 % y átomo resuelto a la referencia de esa cuenta. */
async function expectNote(editor: Locator, marker: string, title: string, referenceId: string) {
  await expect(editor).toContainText(marker);
  await expect(editor).toContainText('Ticket 1279');
  await expect(editor.locator(`a[href="${href}"]`)).toHaveText('1279');
  await expect(editor.locator('hr[data-type="separator"][data-width="50"]')).toHaveCount(1);
  const atom = editor.locator('[data-reference-id]');
  await expect(atom).toHaveCount(1);
  await expect(atom).toHaveAttribute('data-reference-id', referenceId);
  await expect(atom).toHaveText(`@${title}`);
  await expect(editor.getByText('Referencia no disponible')).toHaveCount(0);
}

async function expectPreview(page: Page) {
  const region = page.getByRole('region', { name: 'Contenido del archivo' });
  await expect(region).toBeVisible();
  for (const line of countLines) await expect(region.getByRole('list', { name: 'Total de la cuenta' }).getByText(line, { exact: true })).toBeVisible();
  return region;
}

test('portability: A exports, empty B previews and imports the same data, reimport is rejected and A stays intact', async ({ page, browser, identity }) => {
  await control('reference-login');
  await readiness(page);
  const a = await interactiveLogin(page, identity);
  const tag = identity.slice(0, 8);
  const title = `Runbook ${tag}`;
  const description = `Pasos ficticios ${tag}`;
  const marker = `Recorrido ${tag}`;
  const voiceText = `Idea ficticia ${tag} escrita a mano.`;

  /* 1. A crea la referencia. */
  await page.getByRole('link', { name: 'Referencias', exact: true }).click();
  await expect(page.getByText('No tenés elementos en esta página.')).toBeVisible();
  await page.getByRole('button', { name: 'Crear elemento', exact: true }).click();
  await page.getByRole('textbox', { name: 'Título', exact: false }).fill(title);
  await page.getByRole('textbox', { name: 'Descripción', exact: true }).fill(description);
  const creation = page.waitForResponse(on(references, 'POST'));
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  const created = await creation;
  expect(created.status()).toBe(201);
  const reference = await created.json();

  const headers = await csrfHeaders(page);
  const noteTitle = `Nota ${tag}`;
  const snapshot = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Solo en historial' }] }] };
  const current = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: marker }] },
      { type: 'separator', attrs: { width: 50 } },
      { type: 'paragraph', content: [
        { type: 'text', text: 'Ver ' },
        { type: 'reference', attrs: { id: reference.id } },
      ] },
      { type: 'paragraph', content: [
        { type: 'text', text: 'Ticket ' },
        { type: 'text', text: '1279', marks: [{ type: 'link', attrs: { href } }] },
      ] },
    ],
  };
  const workCreated = await page.request.post(notes, {
    headers, data: { attemptId: '01918f5e-d001-7000-8000-000000000101', title: noteTitle, document: snapshot },
  });
  expect(workCreated.status()).toBe(201);
  const work = await workCreated.json();
  const saved = await page.request.post(`${notes}/${work.id}/versions`, {
    headers, data: { expectedRevision: work.revision },
  });
  expect(saved.status()).toBe(201);
  expect((await saved.json()).document).toEqual(snapshot);
  const updated = await page.request.put(`${notes}/${work.id}`, {
    headers, data: { title: noteTitle, document: current, expectedRevision: work.revision },
  });
  expect(updated.status()).toBe(200);
  const personal = await page.request.post(personalNotes, {
    headers, data: { attemptId: '01918f5e-d001-7000-8000-000000000102', title: 'Nota personal ficticia', document: current },
  });
  expect(personal.status()).toBe(201);
  const image = await page.request.post(imageTexts, {
    headers, data: { attemptId: '01918f5e-d001-7000-8000-000000000103', text: 'Texto OCR ficticio' },
  });
  expect(image.status()).toBe(201);

  await page.goto(`/notes/${work.id}?space=work`);
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await expectNote(editor, marker, title, reference.id);

  /* 1. A crea una nota de voz escribiendo texto, sin micrófono. */
  await page.getByRole('link', { name: 'Voz', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/voice?space=work`);
  await page.getByRole('textbox', { name: 'Texto de la nota' }).fill(voiceText);
  const voiceCreation = page.waitForResponse(on(voiceNotes, 'POST'));
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  expect((await voiceCreation).status()).toBe(201);
  await expect(page.getByText('Nota guardada correctamente.', { exact: true })).toBeVisible();

  const before = await account(page);
  expect(before.reference).toEqual(reference);
  expect(before.voice.text).toBe(voiceText);
  expect(before.history).toHaveLength(1);

  const directory = await mkdtemp(join(tmpdir(), 'portability-'));
  const second = await browser.newContext({ baseURL: origin, viewport: page.viewportSize()! });
  try {
    /* 2. A exporta: descarga real del navegador con las cabeceras del contrato. */
    await openData(page);
    const exported = page.waitForResponse(on(exportPath, 'GET'));
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
    const exportResponse = await exported;
    expect(exportResponse.status()).toBe(200);
    expect(exportResponse.headers()['content-type']).toContain(xlsx);
    expect(exportResponse.headers()['cache-control']).toContain('no-store');
    expect(exportResponse.headers()['x-content-type-options']).toBe('nosniff');
    const download = await downloading;
    const filename = download.suggestedFilename();
    expect(filename).toMatch(/^devnotes-\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(exportResponse.headers()['content-disposition']).toBe(`attachment; filename="${filename}"`);
    const file = join(directory, filename);
    await download.saveAs(file);
    const bytes = await readFile(file);
    expect(bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])), 'Downloaded file is a ZIP container').toBe(true);
    await expect(page.getByText(`Descarga lista: ${filename}`)).toBeVisible();
    await layout(page);

    /* 3. B, vacía y simultánea, previsualiza sin escribir, confirma e importa. */
    const bPage = await second.newPage();
    const b = await interactiveLogin(bPage, randomUUID());
    expect(b).not.toBe(a);
    await expectEmptyAccount(bPage);
    await bPage.goto('/notes?space=work');
    await openData(bPage);
    const input = bPage.getByLabel('Archivo de respaldo (.xlsx)', { exact: true });
    const oldPreview = bPage.waitForResponse(on(previewPath, 'POST'));
    const previous = await readFile(new URL('../fixtures/devnotes-v4-free-notes.xlsx', import.meta.url));
    await input.setInputFiles({ name: 'devnotes-v4.xlsx', mimeType: xlsx, buffer: previous });
    const unsupported = await oldPreview;
    expect(unsupported.status()).toBe(400);
    const detail = 'Este respaldo es de una versión anterior. Exportá de nuevo desde DevNotes.';
    expect(await unsupported.json()).toMatchObject({ code: 'IMPORT_UNSUPPORTED_FORMAT', detail });
    const unsupportedAlert = bPage.getByRole('alert');
    await expect(unsupportedAlert).toBeVisible();
    await expect(unsupportedAlert).toContainText(detail);
    await expect(bPage.getByRole('button', { name: 'Importar', exact: true })).toHaveCount(0);
    await expectEmptyAccount(bPage);
    const previewed = bPage.waitForResponse(on(previewPath, 'POST'));
    await input.setInputFiles(file);
    const previewResponse = await previewed;
    expect(previewResponse.status()).toBe(200);
    expect(previewResponse.request().headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    expect(await previewResponse.json()).toMatchObject({ format: 'devnotes-xlsx', version: 5, counts, countsBySpace, accountEmpty: true });
    const previewRegion = await expectPreview(bPage);
    for (const name of ['Trabajo', 'Personal']) {
      await expect(previewRegion.getByRole('list', { name }).getByText('Notas: 1', { exact: true })).toBeVisible();
    }
    await expectEmptyAccount(bPage);
    await layout(bPage);
    await bPage.getByRole('button', { name: 'Importar', exact: true }).click();
    const confirm = bPage.getByRole('dialog', { name: '¿Importar este archivo?' });
    await expect(confirm).toBeVisible();
    for (const line of countLines) await expect(confirm.getByRole('list', { name: 'Total de la cuenta' }).getByText(line, { exact: true })).toBeVisible();
    const confirmButton = confirm.getByRole('button', { name: 'Confirmar importación', exact: true });
    const bounds = await confirmButton.boundingBox();
    expect(bounds !== null && bounds.x >= 0 && bounds.x + bounds.width <= bPage.viewportSize()!.width,
      'Confirm action fits within the viewport').toBe(true);
    // Retiene la respuesta real en Chromium hasta comprobar las tres transiciones de SPA.
    const browserSession = await bPage.context().newCDPSession(bPage);
    let pausedRequest: string | undefined;
    await browserSession.send('Fetch.enable', {
      patterns: [{ urlPattern: `${origin}${importsPath}`, requestStage: 'Response' }],
    });
    browserSession.on('Fetch.requestPaused', event => { pausedRequest = event.requestId; });
    const importRequests: Request[] = [];
    const recordImport = (request: Request) => {
      if (on(importsPath, 'POST')(request)) importRequests.push(request);
    };
    bPage.on('request', recordImport);
    const imported = bPage.waitForResponse(on(importsPath, 'POST'));
    // Si falla una aserción con la respuesta aún retenida, el cierre de la página también rechaza esta espera.
    void imported.catch(() => {});
    try {
      await confirmButton.click();
      await expect.poll(() => importRequests.length).toBe(1);
      await expect.poll(() => pausedRequest).toBeDefined();
      await expect(bPage.getByText('Importando…', { exact: true })).toBeVisible();
      const dataHeading = bPage.getByRole('heading', { level: 1, name: 'Datos de la cuenta' });
      const mountedHeading = await dataHeading.elementHandle();
      await bPage.getByRole('link', { name: 'Notas', exact: true }).click();
      await expect(bPage).toHaveURL(`${origin}/data`);
      await expect(bPage.getByText(/No se puede salir de Datos/)).toBeVisible();
      const selector = bPage.getByRole('button', { name: 'Espacio: Trabajo' });
      await selector.click();
      const menu = bPage.getByRole('menu', { name: 'Cambiar de espacio' });
      await expect(menu).toHaveAccessibleDescription('Hay una importación en curso.');
      await expect(menu.getByRole('menuitemradio', { name: 'Personal' })).toBeDisabled();
      await bPage.keyboard.press('Escape');
      await expect(selector).toBeVisible();
      const pops = await bPage.evaluateHandle(() => {
        const paths: string[] = [];
        window.addEventListener('popstate', () => paths.push(location.pathname));
        history.back();
        return paths;
      });
      await expect.poll(() => pops.jsonValue()).toEqual([expect.stringMatching(/^\/notes/), '/data']);
      await pops.dispose();
      await expect(bPage).toHaveURL(`${origin}/data`);
      expect(await mountedHeading.evaluate(element => element.isConnected)).toBe(true);
      await expect(bPage.getByText('Importando…', { exact: true })).toBeVisible();
      await expect(bPage.getByText('Importación completa', { exact: true })).toHaveCount(0);
      await browserSession.send('Fetch.continueResponse', { requestId: pausedRequest! });
    } finally {
      await browserSession.detach();
    }
    const importResponse = await imported;
    expect(importResponse.status()).toBe(201);
    expect(await importResponse.json()).toEqual({ counts, countsBySpace });
    await expect(bPage.getByText('Importación completa', { exact: true })).toBeVisible();
    expect(importRequests).toHaveLength(1);
    bPage.off('request', recordImport);
    for (const name of ['Ver en Notas', 'Ver en Voz', 'Ver en Referencias']) {
      await expect(bPage.getByRole('link', { name: name + ' (Trabajo)', exact: true })).toBeVisible();
    }
    await layout(bPage);

    /* 3. B tiene los mismos datos con IDs propios, átomo reescrito y marcas de tiempo conservadas. */
    const copy = await account(bPage);
    expect(copy.reference.id).not.toBe(reference.id);
    expect(copy.reference).toEqual({ ...reference, id: copy.reference.id });
    const rewritten = (content: unknown) => JSON.parse(JSON.stringify(content).replaceAll(reference.id, copy.reference.id));
    expect(JSON.stringify(before.note.document)).toContain(reference.id);
    expect(copy.note.id).not.toBe(before.note.id);
    expect(copy.note).toEqual({ ...before.note, id: copy.note.id, document: rewritten(before.note.document), revision: 1 });
    expect(copy.personal.id).not.toBe(before.personal.id);
    expect(copy.personal).toEqual({ ...before.personal, id: copy.personal.id, revision: 1 });
    expect((await bPage.request.get(`${references}/${reference.id}?space=work`)).status()).toBe(404);
    expect((await bPage.request.get(`${references}/${copy.reference.id}?space=personal`)).status()).toBe(404);
    expect(copy.image.id).not.toBe(before.image.id);
    expect(copy.image).toEqual({ ...before.image, id: copy.image.id });
    expect(copy.history).toEqual([]);
    expect((await json(bPage, personalVersions)).items).toEqual([]);
    expect(copy.voice.id).not.toBe(before.voice.id);
    expect(copy.voice).toEqual({ ...before.voice, id: copy.voice.id, revision: 1 });

    /* 3. B lo ve en pantalla: referencia, nota con enlace/separador/átomo resuelto, historial y voz. */
    await bPage.getByRole('link', { name: 'Ver en Referencias (Trabajo)', exact: true }).click();
    await expect(bPage).toHaveURL(`${origin}/reference?space=work`);
    await expect(bPage.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(bPage.getByText(description, { exact: true })).toBeVisible();
    await bPage.goto(`/notes/${copy.note.id}?space=work`);
    const bEditor = bPage.getByRole('textbox', { name: 'Contenido' });
    await expect(bEditor).toHaveAttribute('contenteditable', 'true');
    await expectNote(bEditor, marker, title, copy.reference.id);
    const bAtom = bEditor.locator('[data-reference-id]');
    await bAtom.focus();
    await bPage.keyboard.press('Enter');
    await expect(bPage.getByText(description, { exact: true })).toBeVisible();
    await bPage.keyboard.press('Escape');
    await notesLayout(bPage);
    await bPage.getByRole('link', { name: 'Historial', exact: true }).click();
    await expect(bPage).toHaveURL(`${origin}/history?space=work`);
    await expect(bPage.getByText('Todavía no hay versiones guardadas.', { exact: true })).toBeVisible();
    await bPage.getByRole('link', { name: 'Voz', exact: true }).click();
    await expect(bPage).toHaveURL(`${origin}/voice?space=work`);
    const bVoice = bPage.getByRole('button', { name: new RegExp(`Idea ficticia ${tag}`) });
    await expect(bVoice).toBeVisible();
    await bVoice.click();
    await expect(bPage.getByRole('textbox', { name: 'Texto de la nota' })).toHaveValue(voiceText);

    /* 4. B vuelve a importar: la pantalla explica la cuenta no vacía sin botón, y la API responde 409. */
    await openData(bPage);
    const previewedAgain = bPage.waitForResponse(on(previewPath, 'POST'));
    await input.setInputFiles(file);
    const again = await previewedAgain;
    expect(again.status()).toBe(200);
    expect(await again.json()).toMatchObject({ counts, accountEmpty: false });
    const region = await expectPreview(bPage);
    await expect(region.getByText('Solo se puede importar en una cuenta sin datos.', { exact: true })).toBeVisible();
    await expect(bPage.getByRole('button', { name: 'Importar', exact: true })).toHaveCount(0);
    await expect(bPage.getByRole('dialog')).toHaveCount(0);
    await layout(bPage);
    const rejected = await bPage.request.post(importsPath, {
      headers: await csrfHeaders(bPage),
      multipart: { file: { name: filename, mimeType: xlsx, buffer: bytes } },
    });
    expect(rejected.status()).toBe(409);
    expect(rejected.headers()['content-type']).toContain('application/problem+json');
    expect(rejected.headers()['cache-control']).toContain('no-store');
    expect((await rejected.json()).code).toBe('IMPORT_ACCOUNT_NOT_EMPTY');
    expect(await account(bPage), 'Rejected reimport wrote nothing in B').toEqual(copy);

    /* 5. A sigue con sus datos intactos, por la API y en pantalla tras recargar. */
    expect(await account(page)).toEqual(before);
    await page.goto(`/notes/${work.id}?space=work`);
    await expect(editor).toHaveAttribute('contenteditable', 'true');
    await expectNote(editor, marker, title, reference.id);
    await notesLayout(page);
  } finally {
    await second.close();
    await rm(directory, { recursive: true, force: true });
  }
});
