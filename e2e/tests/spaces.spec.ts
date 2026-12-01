import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import type { Page, Request } from '@playwright/test';
import { createTab, notesResource, saveAcknowledged } from './notes-tabs-helpers';
import { accountButton, control, csrfHeaders, expect, interactiveLogin, keyboardActivate, layout, login, logout, readiness, test } from './fixtures';
import { fakeMicrophone, prepareVoiceContext, trackStates } from '../fixtures/voice-fixture';

test.use({ launchOptions: fakeMicrophone });
test.describe.configure({ timeout: 120_000 });

const origin = 'http://localhost';
const date = '2026-11-06';
const daily = '/api/v1/daily-notes';
const versions = '/api/v1/daily-versions';
const refs = '/api/v1/reference-items';
const voice = '/api/v1/voice-notes';
const previewPath = '/api/v1/portability/import-preview';
const imports = '/api/v1/portability/imports';
const noteCollection = (space: Space) => `/api/spaces/${space}/free-notes`;
const versionCollection = (space: Space) => `/api/spaces/${space}/note-versions`;
const names = { work: 'Trabajo', personal: 'Personal' };
type Space = keyof typeof names;
const spaces = ['work', 'personal'] as const;
const none = { references: 0, freeNotes: 0, noteVersions: 0, voiceNotes: 0 };
const importedSpace = { references: 1, freeNotes: 1, noteVersions: 0, voiceNotes: 1 };
const backupCounts = { references: 2, freeNotes: 2, imageTexts: 0, voiceNotes: 2 };
const spaceBackupCounts = { references: 1, freeNotes: 1, imageTexts: 0, voiceNotes: 1 };

function scoped(path: string, space: Space) {
  return path + (path.includes('?') ? '&' : '?') + 'space=' + space;
}

function matches(request: Request, path: string, method: string, space?: Space) {
  const url = new URL(request.url());
  return url.pathname === path && request.method() === method
    && (space === undefined || url.searchParams.get('space') === space);
}

function response(page: Page, path: string, method: string, space?: Space) {
  return page.waitForResponse(result => matches(result.request(), path, method, space));
}

function editor(page: Page) {
  return page.getByRole('textbox', { name: 'Contenido' });
}

function voiceText(page: Page) {
  return page.getByRole('textbox', { name: 'Texto de la nota' });
}

function selector(page: Page, space: Space) {
  return page.getByRole('button', { name: 'Espacio: ' + names[space], exact: true });
}

async function switchSpace(page: Page, from: Space, to: Space) {
  await selector(page, from).click();
  await page.getByRole('menuitemradio', { name: names[to], exact: true }).click();
}

async function openNotes(page: Page, space: Space) {
  await page.goto(scoped('/notes', space));
  await expect(selector(page, space)).toBeVisible();
}

async function writeTab(page: Page, text: string) {
  const saved = saveAcknowledged(page);
  await editor(page).fill(text);
  const result = await saved;
  expect(result.status()).toBe(200);
  const note = await result.json();
  expect(note.document).toEqual(noteContent(text));
  return note;
}

async function saveTabVersion(page: Page) {
  const saved = response(page, notesResource(page) + '/versions', 'POST');
  await page.getByRole('button', { name: 'Guardar versión', exact: true }).click();
  const result = await saved;
  expect(result.status()).toBe(201);
  const version = await result.json();
  expect(version.sourceRevision).toBeGreaterThan(0);
  return version;
}

async function json(page: Page, path: string) {
  const result = await page.request.get(path);
  expect(result.status(), 'GET ' + path).toBe(200);
  return result.json();
}

function noteContent(text: string, ...ids: string[]) {
  return {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [{ type: 'text', text }, ...ids.map(id => ({ type: 'reference', attrs: { id } }))],
    }],
  };
}

async function createNote(page: Page, space: Space, text: string, ids: string[] = []) {
  const result = await page.request.post(noteCollection(space), {
    headers: await csrfHeaders(page),
    data: {
      attemptId: '01918f5e-d001-7000-8000-000000000121',
      title: 'Nota de ' + names[space],
      document: noteContent(text, ...ids),
    },
  });
  expect(result.status()).toBe(201);
  return result.json();
}

async function counts(page: Page, space: Space) {
  const [references, freeNotes, noteVersions, voiceNotes] = await Promise.all([
    json(page, scoped(refs, space)),
    json(page, noteCollection(space)),
    json(page, versionCollection(space)),
    json(page, scoped(voice, space)),
  ]);
  return {
    references: references.totalElements,
    freeNotes: freeNotes.items.length,
    noteVersions: noteVersions.items.length,
    voiceNotes: voiceNotes.totalElements,
  };
}

async function createItem(page: Page, resource: string, space: Space, data: Record<string, string>) {
  const result = await page.request.post(scoped(resource, space), { headers: await csrfHeaders(page), data });
  expect(result.status()).toBe(201);
  return result.json();
}

async function openData(page: Page) {
  await accountButton(page).click();
  await page.getByRole('menuitem', { name: 'Datos de la cuenta', exact: true }).click();
  await expect(page).toHaveURL(origin + '/data');
  await expect(page.getByRole('heading', { name: 'Datos de la cuenta', exact: true })).toBeVisible();
}

function workbook(buffer: Buffer) {
  return {
    name: 'respaldo-ficticio.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer,
  };
}

async function selectWorkbook(page: Page, bytes: Buffer) {
  const preview = response(page, previewPath, 'POST');
  await page.getByLabel('Archivo de respaldo (.xlsx)', { exact: true }).setInputFiles(workbook(bytes));
  const result = await preview;
  expect(result.status()).toBe(200);
  return result.json();
}

async function confirmImport(page: Page) {
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page.getByRole('dialog', { name: '¿Importar este archivo?' })
    .getByRole('button', { name: 'Confirmar importación' }).click();
}

async function loginForTwoActors(page: Page, identity: string) {
  await control('reference-login');
  await readiness(page);
  return interactiveLogin(page, identity);
}

test('spaces: SP-01/SP-04/SP-10 independent notes, snapshots and retired API', async ({ page, identity }) => {
  await login(page, identity);
  const paths = {} as Record<Space, string>;
  for (const space of spaces) {
    await openNotes(page, space);
    await expect(page.getByText('Todavía no hay notas')).toBeVisible();
    expect((await json(page, `/api/spaces/${space}/free-notes`)).items).toHaveLength(0);
    await createTab(page, 'Mismo título');
    paths[space] = notesResource(page);
    expect(paths[space]).toMatch(new RegExp('^/api/spaces/' + space + '/free-notes/'));
    await writeTab(page, 'Copia de ' + names[space]);
    expect((await saveTabVersion(page)).document).toEqual(noteContent('Copia de ' + names[space]));
  }
  await writeTab(page, 'Personal actualizado');
  expect((await saveTabVersion(page)).document).toEqual(noteContent('Personal actualizado'));
  await writeTab(page, 'Borrador Personal posterior');
  await page.reload();
  await expect(editor(page)).toHaveText('Borrador Personal posterior');
  await switchSpace(page, 'personal', 'work');
  await expect(page).toHaveURL(origin + scoped('/notes', 'work'));
  await page.reload();
  await expect(editor(page)).toHaveText('Copia de Trabajo');
  expect((await json(page, paths.work)).document).toEqual(noteContent('Copia de Trabajo'));
  expect((await json(page, paths.personal)).document).toEqual(noteContent('Borrador Personal posterior'));
  expect((await page.request.get(paths.work.replace('/work/', '/personal/'))).status()).toBe(404);

  // T-106 retiró el Diario. Los espacios inválidos se comprueban en la API de Notas.
  expect((await page.request.put(scoped(daily + '/' + date, 'work'), {
    headers: await csrfHeaders(page), data: { content: noteContent('Cliente anterior'), expectedRevision: 0 },
  })).status()).toBe(404);
  for (const path of [daily, daily + '/' + date, versions, versions + '/' + date]) {
    expect((await page.request.get(path)).status()).toBe(404);
    expect((await page.request.get(scoped(path, 'work'))).status()).toBe(404);
  }
  const headers = await csrfHeaders(page);
  const previous = await page.request.post(scoped(daily + '/' + date + '/version', 'work'), {
    headers, data: { expectedRevision: 1 },
  });
  expect(previous.status()).toBe(404);
  const workNote = await json(page, paths.work);
  for (const bad of ['WORK', 'unknown']) {
    expect((await page.request.put(paths.work.replace('/work/', '/' + bad + '/'), {
      headers, data: {
        title: workNote.title, document: noteContent('Cambio inválido'), expectedRevision: workNote.revision,
      },
    })).status()).toBe(400);
  }
  expect((await json(page, paths.work)).document).toEqual(noteContent('Copia de Trabajo'));
  expect((await page.request.get(scoped(daily + '/' + date, 'personal'))).status()).toBe(404);
});

test('spaces: SP-03/SP-04/SP-10 reference picker, voice and second actor stay isolated', async ({ page, browser, identity }) => {
  const owner = await loginForTwoActors(page, identity);
  const uiRequests: Request[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if ([refs, voice].some(collection => path === collection || path.startsWith(collection + '/'))) uiRequests.push(request);
  });
  const workRef = await createItem(page, refs, 'work', { title: 'Runbook Trabajo', description: 'Solo Trabajo' });
  const personalRef = await createItem(page, refs, 'personal', { title: 'Runbook Personal', description: 'Solo Personal' });
  const workVoice = await createItem(page, voice, 'work', { text: 'Voz de Trabajo' });
  const personalVoice = await createItem(page, voice, 'personal', { text: 'Voz de Personal' });
  await openNotes(page, 'personal');
  await createTab(page, 'Referencias ficticias');
  const personalNote = notesResource(page);
  await editor(page).click();
  await page.keyboard.type('@Runbook');
  const picker = page.locator('[data-reference-picker]');
  await expect(picker.getByRole('button', { name: /Runbook Personal/ })).toBeVisible();
  await expect(picker.getByRole('button', { name: /Runbook Trabajo/ })).toHaveCount(0);
  const saved = saveAcknowledged(page);
  await picker.getByRole('button', { name: /Runbook Personal/ }).click();
  expect((await saved).status()).toBe(200);
  await expect(editor(page).locator('[data-reference-id]')).toHaveText('@Runbook Personal');

  const stored = await json(page, personalNote);
  expect((await page.request.put(personalNote, {
    headers: await csrfHeaders(page),
    data: { title: stored.title, expectedRevision: stored.revision, document: noteContent('Átomos en Personal', personalRef.id, workRef.id) },
  })).status()).toBe(200);
  await page.reload();
  await expect(editor(page).locator('[data-reference-id]').nth(0)).toHaveText('@Runbook Personal');
  await expect(editor(page).locator('[data-reference-id]').nth(1)).toHaveText('Referencia no disponible');
  await saveTabVersion(page);
  await page.getByRole('link', { name: 'Referencias', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Runbook Personal' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Runbook Trabajo' })).toHaveCount(0);
  const refUpdate = response(page, refs + '/' + personalRef.id, 'PUT', 'personal');
  await page.getByRole('button', { name: 'Editar Runbook Personal' }).click();
  await page.getByRole('textbox', { name: /Título/ }).fill('Runbook Personal editado');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  expect((await refUpdate).status()).toBe(200);
  expect((await json(page, scoped(refs + '?q=editado', 'personal'))).totalElements).toBe(1);
  expect((await json(page, scoped(refs + '?q=editado', 'work'))).totalElements).toBe(0);

  await page.getByRole('link', { name: 'Voz', exact: true }).click();
  await page.getByRole('button', { name: /Voz de Personal/ }).click();
  await expect(page.getByRole('button', { name: /Voz de Trabajo/ })).toHaveCount(0);
  await expect(voiceText(page)).toHaveValue(personalVoice.text);
  await voiceText(page).fill('Voz Personal editada');
  const voiceUpdate = response(page, voice + '/' + personalVoice.id, 'PUT', 'personal');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  expect((await voiceUpdate).status()).toBe(200);
  await expect(page.getByText('Nota guardada correctamente.')).toBeVisible();
  expect((await counts(page, 'personal')).voiceNotes).toBe(1);
  expect((await counts(page, 'work')).voiceNotes).toBe(1);

  const second = await browser.newContext({ baseURL: origin, viewport: page.viewportSize()! });
  try {
    const other = await second.newPage();
    expect(await interactiveLogin(other, randomUUID())).not.toBe(owner);
    for (const space of spaces) {
      expect(await counts(other, space)).toEqual({ references: 0, freeNotes: 0, noteVersions: 0, voiceNotes: 0 });
    }

    const targets = [
      { path: refs, id: personalRef.id, data: { title: 'Referencia ficticia', description: '' } },
      { path: voice, id: personalVoice.id, data: { text: 'Voz ficticia', expectedRevision: 2 } },
    ];
    for (const [actor, space] of [[page, 'work'], [other, 'personal']] as const) {
      const headers = await csrfHeaders(actor);
      for (const { path, id, data } of targets) {
        const missing = await actor.request.get(scoped(path + '/' + randomUUID(), space));
        expect(missing.status()).toBe(404);
        const problem = await missing.json();
        for (const method of ['GET', 'PUT', 'DELETE']) {
          const revision = method === 'DELETE' && path === voice ? '?expectedRevision=2' : '';
          const denied = await actor.request.fetch(scoped(path + '/' + id + revision, space), {
            method, headers, data: method === 'PUT' ? data : undefined,
          });
          expect(denied.status(), method + ' ' + space).toBe(404);
          expect((await denied.json()).detail).toBe(problem.detail);
        }
      }
    }
    await other.goto(scoped('/history/' + date, 'personal'));
    await expect(other).toHaveURL(origin + scoped('/history', 'personal'));
    const absent = await other.request.get(personalNote);
    expect(absent.status()).toBe(404);
    expect(await absent.json()).not.toHaveProperty('document');
    expect((await counts(other, 'personal')).freeNotes).toBe(0);
    expect((await other.request.post(personalNote + '/versions', {
      headers: await csrfHeaders(other), data: { expectedRevision: stored.revision + 1 },
    })).status()).toBe(404);

    const deletedVoice = response(page, voice + '/' + personalVoice.id, 'DELETE', 'personal');
    await page.getByRole('button', { name: 'Borrar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar', exact: true }).click();
    expect((await deletedVoice).status()).toBe(204);
    await page.getByRole('link', { name: 'Referencias', exact: true }).click();
    const deletedRef = response(page, refs + '/' + personalRef.id, 'DELETE', 'personal');
    await page.getByRole('button', { name: 'Eliminar Runbook Personal editado' }).click();
    await page.getByRole('button', { name: 'Confirmar eliminación' }).click();
    expect((await deletedRef).status()).toBe(204);
    expect(await counts(page, 'personal')).toEqual({ references: 0, freeNotes: 1, noteVersions: 1, voiceNotes: 0 });
    expect(await json(page, scoped(refs + '/' + workRef.id, 'work'))).toEqual(workRef);
    expect(await json(page, scoped(voice + '/' + workVoice.id, 'work'))).toEqual(workVoice);
    expect((await page.request.post(scoped(refs, 'personal'), { data: { title: 'Sin CSRF', description: '' } })).status()).toBe(403);
    expect(uiRequests.length).toBeGreaterThan(4);
    for (const request of uiRequests) expect(new URL(request.url()).searchParams.getAll('space')).toEqual(['personal']);
  } finally {
    await second.close();
  }
});

test('spaces: SP-05 autosave waits for the real acknowledgement and a stale write stays in origin', async ({ page, identity }) => {
  await login(page, identity);
  await openNotes(page, 'personal');
  await createTab(page, 'Borrador Personal');
  const personal = notesResource(page);
  await openNotes(page, 'work');
  await createTab(page, 'Borrador Trabajo');
  const work = notesResource(page);
  const workUrl = page.url();
  const destinationReads: Request[] = [];
  page.on('request', request => {
    if (matches(request, personal, 'GET')) destinationReads.push(request);
  });
  const cdp = await page.context().newCDPSession(page);
  let paused: { requestId: string; responseStatusCode?: number } | undefined;
  await cdp.send('Fetch.enable', {
    patterns: [{ urlPattern: origin + work, requestStage: 'Response' }],
  });
  cdp.on('Fetch.requestPaused', event => { paused = event; });
  try {
    const saved = saveAcknowledged(page);
    await editor(page).fill('Trabajo antes del ACK');
    await switchSpace(page, 'work', 'personal');
    await expect.poll(() => paused?.responseStatusCode).toBe(200);
    await expect(selector(page, 'work')).toBeVisible();
    await expect(page).toHaveURL(workUrl);
    await expect(editor(page)).toHaveText('Trabajo antes del ACK');
    expect(destinationReads).toHaveLength(0);
    await cdp.send('Fetch.disable');
    expect((await saved).status()).toBe(200);
    await expect(page).toHaveURL(origin + scoped('/notes', 'personal'));
    await expect(editor(page)).toHaveText('');
    await expect.poll(() => destinationReads.length).toBeGreaterThan(0);
  } finally {
    await cdp.detach();
  }

  const personalSaved = page.waitForResponse(result => matches(result.request(), personal, 'PUT'));
  await editor(page).fill('Personal confirmado');
  expect((await personalSaved).status()).toBe(200);
  const stored = await json(page, personal);
  expect((await page.request.put(personal, {
    headers: await csrfHeaders(page),
    data: { title: stored.title, expectedRevision: stored.revision, document: noteContent('Edición simultánea de Personal') },
  })).status()).toBe(200);
  const rejected = response(page, personal, 'PUT');
  await editor(page).fill('Borrador Personal sin perder');
  await switchSpace(page, 'personal', 'work');
  expect((await rejected).status()).toBe(409);
  await page.getByRole('alertdialog', { name: 'Hay cambios sin guardar' }).getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('La nota cambió en otro dispositivo')).toBeVisible();
  await expect(selector(page, 'personal')).toBeVisible();
  await expect(page).toHaveURL(origin + scoped('/notes', 'personal'));
  await expect(editor(page)).toHaveText('Borrador Personal sin perder');
  expect((await json(page, personal)).document).toEqual(noteContent('Edición simultánea de Personal'));
  expect((await json(page, work)).document).toEqual(noteContent('Trabajo antes del ACK'));
  page.on('dialog', dialog => dialog.accept());
});

test('spaces: SP-05 cancel, discard and save voice drafts before switching', async ({ page, identity }) => {
  await login(page, identity);
  await page.getByRole('link', { name: 'Voz', exact: true }).click();
  await voiceText(page).fill('Texto de Trabajo sin guardar');
  await switchSpace(page, 'work', 'personal');
  const guard = page.getByRole('alert').filter({ hasText: 'Hay cambios sin guardar en la nota de voz' });
  await expect(guard).toBeVisible();
  await guard.getByRole('button', { name: 'Seguir aquí' }).click();
  await expect(guard).toBeHidden();
  await expect(page).toHaveURL(origin + '/voice?space=work');
  await expect(voiceText(page)).toHaveValue('Texto de Trabajo sin guardar');
  expect(await counts(page, 'work')).toEqual(none);
  await switchSpace(page, 'work', 'personal');
  const saved = response(page, voice, 'POST', 'work');
  await guard.getByRole('button', { name: 'Guardar y cambiar' }).click();
  expect((await saved).status()).toBe(201);
  await expect(page).toHaveURL(origin + '/voice?space=personal');
  await expect(voiceText(page)).toHaveValue('');
  const savedId = (await json(page, scoped(voice, 'work'))).content[0].id;
  expect((await json(page, scoped(voice + '/' + savedId, 'work'))).text).toBe('Texto de Trabajo sin guardar');
  await voiceText(page).fill('Borrador Personal descartado');
  await switchSpace(page, 'personal', 'work');
  await guard.getByRole('button', { name: 'Descartar y cambiar' }).click();
  await expect(page).toHaveURL(origin + '/voice?space=work');
  await expect(page.getByRole('button', { name: /Texto de Trabajo sin guardar/ })).toBeVisible();
  await expect(voiceText(page)).toHaveValue('');
  expect(await counts(page, 'personal')).toEqual(none);
});

test('spaces: SP-06/SP-07 responsive navigation, history, tabs and logout preference', async ({ page, context, identity, isMobile }, testInfo) => {
  const owner = await login(page, identity);
  const preference = 'devnotes:last-space:' + owner;
  await openNotes(page, 'work');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  const banner = page.getByRole('banner');
  for (const width of [360, 375, 390, 767, 768, 1280, 640]) {
    await page.setViewportSize({ width, height: width === 640 ? 400 : 800 });
    await expect(banner.getByRole('link', { name: 'DevNotes', exact: true })).toHaveCount(0);
    await expect(selector(page, 'work')).toHaveText('Trabajo');
    await expect(selector(page, 'work')).toHaveCSS('color', 'rgb(134, 239, 172)');
    expect((await selector(page, 'work').boundingBox())!.height).toBeGreaterThanOrEqual(!isMobile && width < 768 ? 28 : 44);
    await expect(banner.getByRole('navigation')).toHaveCount(width >= 768 ? 1 : 0);
    for (const name of ['Notas', 'Voz', 'Referencias', 'Historial']) {
      const link = nav.getByRole('link', { name, exact: true });
      await expect(link).toHaveText(name);
      if (width < 768) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    await layout(page);
  }
  await page.setViewportSize(testInfo.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 800 });
  await keyboardActivate(page, 'button', 'Espacio: Trabajo');
  const selected = page.getByRole('menuitemradio', { name: 'Trabajo', checked: true });
  await expect(selected).toBeFocused();
  expect((await selected.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await page.keyboard.press('Escape');
  await expect(selector(page, 'work')).toBeFocused();
  await expect(selector(page, 'work')).toHaveCSS('outline-width', '2px');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(origin + scoped('/notes', 'personal'));
  await expect(selector(page, 'personal')).toHaveCSS('color', 'rgb(196, 181, 253)');
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), preference)).toBe('personal');

  // Known empty fixture screen. Mask the account label before authorizing the screenshot export.
  await expect(page.getByText('Todavía no hay notas')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('safe-failure.png'), mask: [accountButton(page)] });
  await writeFile(testInfo.outputPath('safe-screenshot.json'), JSON.stringify({ safe: true }));

  const otherTab = await context.newPage();
  try {
    await otherTab.goto('/notes');
    await expect(otherTab).toHaveURL(origin + scoped('/notes', 'personal'));
    await openNotes(otherTab, 'work');
    await expect(selector(page, 'personal')).toBeVisible();
  } finally {
    await otherTab.close();
  }
  await page.goBack();
  await expect(page).toHaveURL(origin + scoped('/notes', 'work'));
  await page.goForward();
  await expect(page).toHaveURL(origin + scoped('/notes', 'personal'));
  for (const invalid of ['space=unknown', 'space=work&space=personal']) {
    // Un refetch de la nota válida restaurada por el historial no pertenece a la URL inválida.
    const invalidPage = await context.newPage();
    try {
      const privateRequests: Request[] = [];
      invalidPage.on('request', request => {
        const path = new URL(request.url()).pathname;
        if ([refs, voice, daily, versions, ...spaces.flatMap(space =>
          [noteCollection(space), versionCollection(space)])].some(collection => path.startsWith(collection))) {
          privateRequests.push(request);
        }
      });
      await invalidPage.goto('/notes/' + date + '?' + invalid);
      await expect(invalidPage.getByRole('heading', { name: 'Espacio no válido' })).toBeVisible();
      expect(privateRequests).toHaveLength(0);
    } finally {
      await invalidPage.close();
    }
  }
  await openNotes(page, 'personal');
  await logout(page);
  await expect(page).toHaveURL(origin + '/login');
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), preference)).toBeNull();
  expect((await page.request.get(noteCollection('personal'))).status()).toBe(401);
});

test('spaces: SP-08 XLSX round trip preserves both spaces and the import guard', async ({ page, browser, identity }) => {
  const owner = await loginForTwoActors(page, identity);
  const workRef = await createItem(page, refs, 'work', { title: 'Runbook Trabajo', description: '' });
  const original = { work: workRef, personal: await createItem(page, refs, 'personal', { title: 'Runbook Personal', description: '' }) };
  for (const space of spaces) {
    const ids = space === 'work' ? [workRef.id] : [original.personal.id, workRef.id];
    const note = await createNote(page, space, names[space] + ' antes de exportar', ids);
    expect((await page.request.post(noteCollection(space) + '/' + note.id + '/versions', {
      headers: await csrfHeaders(page), data: { expectedRevision: note.revision },
    })).status()).toBe(201);
    await createItem(page, voice, space, { text: 'Voz de ' + names[space] });
  }
  await openData(page);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
  const bytes = await readFile((await (await downloading).path())!);
  const second = await browser.newContext({ baseURL: origin, viewport: page.viewportSize()! });
  try {
    const target = await second.newPage();
    expect(await interactiveLogin(target, randomUUID())).not.toBe(owner);
    await switchSpace(target, 'work', 'personal');
    await expect(selector(target, 'personal')).toBeVisible();
    await openData(target);
    const bySpace = { work: spaceBackupCounts, personal: spaceBackupCounts };
    expect(await selectWorkbook(target, bytes)).toMatchObject({ version: 5, counts: backupCounts, countsBySpace: bySpace, accountEmpty: true });
    expect(await counts(target, 'work')).toEqual(none);
    expect(await counts(target, 'personal')).toEqual(none);
    const cdp = await second.newCDPSession(target);
    let paused: { requestId: string; responseStatusCode?: number } | undefined;
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: origin + imports, requestStage: 'Response' }] });
    cdp.on('Fetch.requestPaused', event => { paused = event; });
    try {
      const imported = response(target, imports, 'POST');
      await confirmImport(target);
      await expect.poll(() => paused?.responseStatusCode).toBe(201);
      await target.getByRole('link', { name: 'Notas', exact: true }).click();
      await expect(target).toHaveURL(origin + '/data');
      await expect(target.getByText(/No se puede salir de Datos/)).toBeVisible();
      await selector(target, 'personal').click();
      await expect(target.getByRole('menuitemradio', { name: 'Trabajo', exact: true })).toBeDisabled();
      await target.keyboard.press('Escape');
      await expect(target.getByText('Importación completa', { exact: true })).toHaveCount(0);
      await cdp.send('Fetch.continueResponse', { requestId: paused!.requestId });
      const result = await imported;
      expect(result.status()).toBe(201);
      expect(await result.json()).toEqual({ counts: backupCounts, countsBySpace: bySpace });
      await expect(target.getByText('Importación completa', { exact: true })).toBeVisible();
      await expect(selector(target, 'personal')).toBeVisible();
    } finally {
      await cdp.detach();
    }

    for (const space of spaces) {
      expect(await counts(target, space)).toEqual(importedSpace);
      const targetRef = (await json(target, scoped(refs, space))).content[0];
      expect(targetRef.id).not.toBe(original[space].id);
      expect(targetRef.title).toBe(original[space].title);
      const ids = space === 'work' ? [targetRef.id] : [targetRef.id, workRef.id];
      const expected = noteContent(names[space] + ' antes de exportar', ...ids);
      const restored = (await json(target, noteCollection(space))).items[0];
      expect((await json(target, noteCollection(space) + '/' + restored.id)).document).toEqual(expected);
      expect((await json(target, versionCollection(space))).items).toEqual([]);
      const targetVoiceId = (await json(target, scoped(voice, space))).content[0].id;
      expect((await json(target, scoped(voice + '/' + targetVoiceId, space))).text).toBe('Voz de ' + names[space]);
      expect((await page.request.get(scoped(refs + '/' + targetRef.id, space))).status()).toBe(404);
      expect(await counts(page, space)).toEqual({ ...importedSpace, noteVersions: 1 });
    }
    await openNotes(target, 'personal');
    await expect(editor(target).getByText('Referencia no disponible')).toBeVisible();
    await target.getByRole('link', { name: 'Historial', exact: true }).click();
    expect((await json(target, versionCollection('personal'))).items).toEqual([]);
    await expect(target.getByRole('textbox', { name: 'Versión de solo lectura' })).toHaveCount(0);
    await openData(target);
    expect(await selectWorkbook(target, bytes)).toMatchObject({ accountEmpty: false });
    await expect(target.getByRole('button', { name: 'Importar', exact: true })).toHaveCount(0);
    const denied = await target.request.post(imports, { headers: await csrfHeaders(target), multipart: { file: workbook(bytes) } });
    expect(denied.status()).toBe(409);
    expect((await denied.json()).code).toBe('IMPORT_ACCOUNT_NOT_EMPTY');
    expect(await counts(target, 'personal')).toEqual(importedSpace);
  } finally {
    await second.close();
  }
});

test('spaces: SP-08 legacy v1 is rejected in Personal without changing either space', async ({ page, identity }) => {
  await login(page, identity);
  await switchSpace(page, 'work', 'personal');
  await expect(selector(page, 'personal')).toBeVisible();
  await openData(page);
  const bytes = await readFile(new URL('../fixtures/devnotes-v1.xlsx', import.meta.url));
  const preview = response(page, previewPath, 'POST');
  await page.getByLabel('Archivo de respaldo (.xlsx)', { exact: true }).setInputFiles(workbook(bytes));
  const result = await preview;
  expect(result.status()).toBe(400);
  expect((await result.json()).code).toBe('IMPORT_UNSUPPORTED_FORMAT');
  await expect(page.getByRole('alert')).toContainText('Este respaldo es de una versión anterior. Exportá de nuevo desde DevNotes.');
  await expect(page.getByRole('button', { name: 'Importar', exact: true })).toHaveCount(0);
  expect(await counts(page, 'work')).toEqual(none);
  expect(await counts(page, 'personal')).toEqual(none);
});

for (const space of spaces) {
  test('spaces: SP-09 import competing with creation of a note in ' + names[space], async ({ page, browser, identity }) => {
    const owner = await loginForTwoActors(page, identity);
    for (const sourceSpace of spaces) {
      await createNote(page, sourceSpace, 'Respaldo de ' + names[sourceSpace]);
      await createItem(page, refs, sourceSpace, { title: 'Referencia ' + names[sourceSpace], description: '' });
    }
    const exported = await page.request.get('/api/v1/portability/export');
    expect(exported.status()).toBe(200);
    const file = workbook(await exported.body());
    const second = await browser.newContext({ baseURL: origin, viewport: page.viewportSize()! });
    try {
      const target = await second.newPage();
      expect(await interactiveLogin(target, randomUUID())).not.toBe(owner);
      const headers = await csrfHeaders(target);
      const preview = await target.request.post(previewPath, { headers, multipart: { file } });
      expect(preview.status()).toBe(200);
      expect((await preview.json()).accountEmpty).toBe(true);
      const [imported, written] = await Promise.all([
        target.request.post(imports, { headers, multipart: { file } }),
        createNote(target, space, 'Escritura concurrente'),
      ]);
      // New notes get independent IDs. If import won the owner lock, creation can succeed afterward.
      expect((await json(target, noteCollection(space) + '/' + written.id)).document)
        .toEqual(noteContent('Escritura concurrente'));
      if (imported.status() === 201) {
        for (const targetSpace of spaces) {
          expect(await counts(target, targetSpace)).toEqual({
            ...none, freeNotes: targetSpace === space ? 2 : 1, references: 1,
          });
          const notes = (await json(target, noteCollection(targetSpace))).items;
          const restored = notes.find((note: { id: string }) => note.id !== written.id);
          expect(restored).toBeDefined();
          expect((await json(target, noteCollection(targetSpace) + '/' + restored.id)).document)
            .toEqual(noteContent('Respaldo de ' + names[targetSpace]));
        }
      } else {
        expect(imported.status()).toBe(409);
        expect((await imported.json()).code).toBe('IMPORT_ACCOUNT_NOT_EMPTY');
        expect(await counts(target, space)).toEqual({ ...none, freeNotes: 1 });
        expect(await counts(target, space === 'work' ? 'personal' : 'work')).toEqual(none);
      }
      const stale = await target.request.post(previewPath, { headers, multipart: { file } });
      expect(stale.status()).toBe(200);
      expect((await stale.json()).accountEmpty).toBe(false);
      const rejected = await target.request.post(imports, { headers, multipart: { file } });
      expect(rejected.status()).toBe(409);
      expect((await rejected.json()).code).toBe('IMPORT_ACCOUNT_NOT_EMPTY');
    } finally {
      await second.close();
    }
  });
}

test('spaces: SP-08/SP-09 Personal-only data blocks a stale import confirmation', async ({ page, identity }) => {
  await loginForTwoActors(page, identity);
  await createNote(page, 'work', 'Respaldo ficticio para confirmar');
  const exported = await page.request.get('/api/v1/portability/export');
  expect(exported.status()).toBe(200);
  const bytes = await exported.body();
  await logout(page);
  await interactiveLogin(page, randomUUID());
  await openData(page);
  expect(await selectWorkbook(page, bytes)).toMatchObject({ version: 5, accountEmpty: true });
  const personalVoice = await createItem(page, voice, 'personal', { text: 'Único dato de Personal' });
  const failed = response(page, imports, 'POST');
  await confirmImport(page);
  const denied = await failed;
  expect(denied.status()).toBe(409);
  expect((await denied.json()).code).toBe('IMPORT_ACCOUNT_NOT_EMPTY');
  await expect(page.getByRole('alert').filter({ hasText: 'No se pudo importar el archivo' }))
    .toContainText('Solo se puede importar en una cuenta sin datos.');
  await expect(page.getByText('Importación completa', { exact: true })).toHaveCount(0);
  expect(await counts(page, 'work')).toEqual(none);
  expect(await counts(page, 'personal')).toEqual({ ...none, voiceNotes: 1 });
  expect(await json(page, scoped(voice + '/' + personalVoice.id, 'personal'))).toEqual(personalVoice);
});


test('spaces: SP-05 a late transcription cannot populate the destination', async ({ page, context, identity }) => {
  await prepareVoiceContext(context);
  await login(page, identity);
  await page.getByRole('link', { name: 'Voz', exact: true }).click();
  const transcriptions = '/api/v1/voice/transcriptions';
  const calls: Request[] = [];
  page.on('request', request => {
    if (matches(request, transcriptions, 'POST')) calls.push(request);
  });
  const cdp = await context.newCDPSession(page);
  let pausedStatus: number | undefined;
  await cdp.send('Fetch.enable', {
    patterns: [{ urlPattern: origin + transcriptions, requestStage: 'Response' }],
  });
  cdp.on('Fetch.requestPaused', event => { pausedStatus = event.responseStatusCode; });
  try {
    await page.getByRole('button', { name: 'Grabar', exact: true }).click();
    await expect(page.getByRole('timer')).toHaveText(/^00:0[1-9]$/);
    await page.getByRole('button', { name: 'Detener y transcribir' }).click();
    await expect.poll(() => pausedStatus).toBe(200);
    expect(await trackStates(page)).toEqual(['audio:ended']);
    await switchSpace(page, 'work', 'personal');
    const guard = page.getByRole('alert').filter({ hasText: 'El audio pendiente se perderá si descartás' });
    await expect(guard).toBeVisible();
    await expect(guard.getByRole('button', { name: 'Guardar y cambiar' })).toBeDisabled();
    await guard.getByRole('button', { name: 'Descartar y cambiar' }).click();
    await expect(page).toHaveURL(origin + '/voice?space=personal');
    await cdp.send('Fetch.disable');
    await expect(voiceText(page)).toHaveValue('');
    expect(calls).toHaveLength(1);
    expect(await counts(page, 'work')).toEqual(none);
    expect(await counts(page, 'personal')).toEqual(none);
    await switchSpace(page, 'personal', 'work');
    await expect(page).toHaveURL(origin + '/voice?space=work');
    await expect(voiceText(page)).toHaveValue('');
  } finally {
    await cdp.detach();
  }
});
