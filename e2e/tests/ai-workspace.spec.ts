import type { Locator, Page } from '@playwright/test';
import { control, csrfHeaders, expect, interactiveLogin, readiness, test as base } from './fixtures';

const OPTIONS = '/api/ai/options';
const MESSAGES = '/api/spaces/work/ai/messages';
const fixture = '🧪 Texto seleccionado';

const test = base.extend<{ pilotSession: void }>({
  pilotSession: [async ({ page, identity }, use) => {
    await control('reference-login');
    await readiness(page);
    await interactiveLogin(page, `ai-${identity}`);
    await use();
  }, { auto: true, timeout: 180_000 }],
});

function aiRequests(page: Page) {
  const turns: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith(MESSAGES)) turns.push(request.postData() ?? '');
  });
  return turns;
}

async function openSelector(page: Page) {
  const toggle = page.getByRole('button', { name: 'Elegir proveedor y modelo', exact: true }).first();
  await toggle.click();
  return page.getByRole('dialog', { name: 'Proveedor y modelo' });
}

async function selectEditorLine(editor: Locator) {
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await editor.evaluate(element => {
    element.focus();
    const paragraph = element.querySelector('p');
    if (!paragraph) throw new Error('Expected a paragraph in the fixture document');
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await expect.poll(() => editor.evaluate(() => window.getSelection()?.toString())).toBe(fixture);
}

async function createFixtureNote(page: Page, identity: string) {
  const saved = await page.request.post('/api/spaces/work/free-notes', {
    headers: await csrfHeaders(page),
    data: {
      attemptId: `019e0000-0000-7000-8000-${identity.slice(-12)}`,
      title: 'Nota ficticia para IA',
      document: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: fixture }] }] },
    },
  });
  expect(saved.status()).toBe(201);
  const { id } = await saved.json();
  return id as string;
}

async function editorLayout(page: Page) {
  const parts = {
    toolbar: page.getByRole('toolbar', { name: 'Herramientas del editor' }),
    viewport: page.locator('.daily-editor-viewport'),
    tab: page.getByRole('tab', { selected: true }),
  };
  const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const [name, locator] of Object.entries(parts)) {
    const box = await locator.boundingBox();
    if (!box) throw new Error(`Expected a visible ${name}`);
    boxes[name] = box;
  }
  return boxes;
}

function expectSameLayout(actual: Awaited<ReturnType<typeof editorLayout>>, expected: typeof actual) {
  for (const [name, box] of Object.entries(expected)) {
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(actual[name][key] - box[key]), `${name}.${key} stays still`).toBeLessThanOrEqual(0.5);
    }
  }
}

test('ai workspace: navbar keeps its keyboard and narrow layout contract', async ({ page, context, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 700 });
  const turns = aiRequests(page);
  const toggle = page.getByRole('button', { name: 'Elegir proveedor y modelo', exact: true });
  await expect(toggle).toBeVisible();
  await toggle.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Proveedor y modelo' });
  await expect(dialog.getByLabel('Proveedor', { exact: true })).toBeFocused();
  await expect(dialog.getByLabel('Modelo', { exact: true })).toHaveValue('openai/gpt-oss-20b');
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page).toHaveURL(/\/notes/);
  const choice = await openSelector(page);
  await choice.getByLabel('Proveedor', { exact: true }).selectOption('workers');
  await expect(choice.getByLabel('Modelo', { exact: true })).toHaveValue('@cf/openai/gpt-oss-20b');
  await choice.getByRole('button', { name: 'Aplicar' }).click();
  await page.getByRole('link', { name: 'IA', exact: true }).click();
  await expect(page.getByRole('link', { name: 'IA', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Se enviará a Cloudflare Workers AI · GPT OSS 20B')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.getByRole('link', { name: 'Historial' })).toBeVisible();
  if (!isMobile) {
    await page.setViewportSize({ width: 480, height: 720 });
    const compact = await openSelector(page);
    await expect(compact.getByLabel('Proveedor', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(480);
    await page.setViewportSize({ width: 640, height: 384 });
    const cdp = await context.newCDPSession(page);
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 640, height: 384, deviceScaleFactor: 2, mobile: false,
      });
      await expect.poll(() => page.evaluate(() => [innerWidth, devicePixelRatio])).toEqual([640, 2]);
      await expect(await openSelector(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(640);
      await page.keyboard.press('Escape');
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await cdp.detach();
    }
  }
  expect(turns).toEqual([]);
});

test('ai workspace: sends one confirmed turn to each pilot destination and blocks deferred destinations', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const turns = aiRequests(page);
  await page.getByRole('link', { name: 'IA', exact: true }).click();
  const options = await page.request.get(OPTIONS);
  expect(options.status()).toBe(200);
  const api = await (await page.request.get('/api/docs/openapi')).json();
  expect(api.paths[OPTIONS].get.security).toEqual([{ sessionCookie: [] }]);
  expect(api.paths['/api/spaces/{space}/ai/messages'].post.security).toEqual([{ sessionCookie: [], csrfHeader: [] }]);
  const destinations = [
    ['groq', 'openai/gpt-oss-20b'],
    ['groq', 'openai/gpt-oss-120b'],
    ['workers', '@cf/openai/gpt-oss-20b'],
    ['workers', '@cf/openai/gpt-oss-120b'],
    ['gemini', 'gemini-3.1-flash-lite'],
  ];
  const catalog: { id: string; models: { id: string; available: boolean }[] }[] = await options.json();
  const available = catalog.flatMap(({ id, models }) =>
    models.filter(({ available }) => available).map(model => [id, model.id]));
  expect(available).toEqual(destinations);
  for (const [provider, model] of [
    ['gemini', 'gemini-3.8-flash'],
    ['openrouter', 'openai/gpt-oss-20b:free'],
  ]) {
    const dialog = await openSelector(page);
    await dialog.getByLabel('Proveedor', { exact: true }).selectOption(provider);
    await expect(dialog.getByRole('status')).toContainText('Diferido en este piloto');
    if (provider === 'gemini') {
      await expect(dialog.getByRole('option', { name: 'Gemini 3.8 Flash' })).toBeDisabled();
    } else {
      await expect(dialog.getByRole('button', { name: 'Aplicar' })).toBeDisabled();
    }
    await page.keyboard.press('Escape');
    const rejected = await page.request.post(MESSAGES, {
      headers: await csrfHeaders(page),
      data: { provider, model, message: fixture },
    });
    expect(rejected.status()).toBe(409);
    expect(await rejected.json()).toMatchObject({ code: 'ai-model' });
  }
  for (const [provider, model] of destinations) {
    const dialog = await openSelector(page);
    await dialog.getByLabel('Proveedor', { exact: true }).selectOption(provider);
    await dialog.getByLabel('Modelo', { exact: true }).selectOption(model);
    await dialog.getByRole('button', { name: 'Aplicar' }).click();
    await page.getByRole('textbox', { name: 'Mensaje' }).fill(fixture);
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    const answer = `Resultado ficticio ${model}: ${fixture}`;
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Copiar texto' }).last().click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(answer);
  }
  expect(turns).toHaveLength(5);
  const observations = page.getByText(/Cuota observada a las/);
  await expect(observations).toHaveCount(2);
  await expect(observations.nth(0)).toContainText('12 solicitudes restantes por día. 500 tokens restantes por minuto.');
  await expect(observations.nth(1)).toContainText('0 solicitudes restantes por día.');
  await expect(observations.nth(1)).not.toContainText('tokens restantes');
  await expect(observations.nth(0).locator('time')).toHaveAttribute('datetime', /T.*Z$/);
});

test('ai workspace: announces provider failures and resumes only after deliberate confirmation', async ({ page }) => {
  await page.clock.install();
  const turns = aiRequests(page);
  await page.getByRole('link', { name: 'IA', exact: true }).click();
  const draft = page.getByRole('textbox', { name: 'Mensaje' });
  const send = page.getByRole('button', { name: 'Enviar', exact: true });
  const state = page.locator('form').getByRole('status');
  await expect(state).toContainText('Disponible para intentar');
  await draft.fill('[sin-respuesta] borrador ficticio');
  await send.click();
  await expect(state).toContainText('No responde');
  await expect(send).toBeDisabled();
  await expect(draft).toHaveValue('[sin-respuesta] borrador ficticio');
  const change = page.getByRole('button', { name: 'Elegir otro modelo' });
  await change.focus();
  await page.keyboard.press('Enter');
  const selector = page.getByRole('dialog', { name: 'Proveedor y modelo' });
  await expect(selector.getByRole('status')).toContainText('No responde');
  await expect(selector.getByRole('status')).toContainText('Disponible para intentar');
  await selector.getByRole('button', { name: 'Actualizar catálogo' }).click();
  await expect(selector.getByRole('status')).toContainText('No responde');
  expect(turns).toHaveLength(1);
  await selector.getByLabel('Modelo', { exact: true }).selectOption('openai/gpt-oss-120b');
  await selector.getByRole('button', { name: 'Aplicar' }).click();
  await expect(send).toBeEnabled();
  expect(turns).toHaveLength(1);

  await draft.fill('[limite-temporal] borrador ficticio');
  await send.click();
  await expect(state).toContainText('Límite temporal del proveedor');
  await expect(state).toContainText('Esperá 17 s');
  await expect(send).toBeDisabled();
  await expect(draft).toHaveValue('[limite-temporal] borrador ficticio');
  await page.clock.fastForward(17_100);
  await expect(send).toBeEnabled();
  expect(turns).toHaveLength(2);

  await draft.fill('[cuota-sin-espera] borrador ficticio');
  await send.click();
  await expect(state).toContainText('Cuota agotada');
  await expect(state).toContainText('Consultá su consola');
  await expect(state).not.toContainText('Esperá');
  await expect(send).toBeDisabled();
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('[cuota-sin-espera] borrador ficticio');
  await expect(send).toBeEnabled();
  expect(turns).toHaveLength(3);

  for (const sample of ['[parcial]', '[ausente]', '[inválida]']) {
    await draft.fill(sample);
    await send.click();
    await expect(page.getByText(`Resultado ficticio openai/gpt-oss-120b: ${sample}`)).toBeVisible();
  }
  await expect(page.getByText(/Cuota observada a las/)).toHaveCount(1);
  await expect(page.getByText(/Cuota observada a las/)).toContainText('71 tokens restantes por minuto.');
  await expect(page.getByText(/Cuota observada a las/)).not.toContainText('solicitudes restantes');
  expect(turns).toHaveLength(6);
});

test('ai workspace: previews saved note fragments before explicit sending', async ({ page, identity }) => {
  const turns = aiRequests(page);
  const id = await createFixtureNote(page, identity);
  await page.goto(`/notes/${id}?space=work`);
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  await selectEditorLine(editor);
  await expect(page.getByRole('button', { name: 'Enlace', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Consultar con IA' }).click();
  await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveValue(fixture);
  expect(turns).toHaveLength(0);
  const draft = page.getByRole('textbox', { name: 'Mensaje' });
  const send = page.getByRole('button', { name: 'Enviar', exact: true });
  await draft.fill('[limite-sin-espera] Resumí');
  await send.click();
  const state = page.locator('form').getByRole('status');
  await expect(state).toContainText('Límite temporal del proveedor');
  await expect(state).toContainText('Consultá su consola');
  await expect(send).toBeDisabled();
  await expect(draft).toHaveValue('[limite-sin-espera] Resumí');
  await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveValue(fixture);
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(draft).toBeFocused();
  expect(turns).toHaveLength(1);
  await draft.fill('Resumí');
  await send.click();
  await expect(page.getByText(/Resultado ficticio.*Resumí/)).toBeVisible();
  expect(turns).toHaveLength(2);
  for (const turn of turns) {
    expect(JSON.parse(turn).excerpt).toMatchObject({ source: 'note', start: 0, end: Array.from(fixture).length });
    expect(turn).not.toContain(fixture);
  }

  await page.goto(`/notes/${id}?space=work`);
  await selectEditorLine(editor);
  await page.getByRole('button', { name: 'Consultar con IA' }).click();
  await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveValue(fixture);
  await expect(page.getByText(/Resultado ficticio/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Quitar fragmento' }).click();
  await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveCount(0);
  const picker = page.getByRole('button', { name: 'Añadir fragmento' });
  await picker.click();
  const dialog = page.getByRole('dialog', { name: 'Añadir fragmento' });
  await dialog.getByLabel('Nota guardada').selectOption(id);
  const stored = dialog.getByRole('textbox', { name: 'Texto guardado' });
  await stored.focus();
  await stored.press('Control+a');
  await dialog.getByRole('button', { name: 'Añadir la selección' }).click();
  await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveValue(fixture);
  expect(turns).toHaveLength(2);
});

async function expectInlineToolbarHeight(page: Page, pointer: 'fine' | 'coarse', widths: number[]) {
  const toolbar = page.getByRole('toolbar', { name: 'Herramientas del editor' });
  await expect(toolbar.getByRole('button', { name: 'Consultar con IA', exact: true })).toBeVisible();
  expect(await page.evaluate(value => matchMedia(`(pointer: ${value})`).matches, pointer)).toBe(true);

  await page.setViewportSize({ width: 1280, height: 559 });
  const baseline = (await toolbar.boundingBox())!.height;
  for (const width of widths) {
    await page.setViewportSize({ width, height: 559 });
    const height = (await toolbar.boundingBox())!.height;
    expect.soft(Math.abs(height - baseline), `${pointer} pointer at ${width}px: toolbar height ${height}px vs ${baseline}px`).toBeLessThanOrEqual(0.5);

    if (pointer === 'fine') {
      const paragraph = (await toolbar.getByRole('button', { name: 'Párrafo', exact: true }).boundingBox())!;
      for (const name of ['Consultar con IA', 'Más herramientas', 'Copiar nota']) {
        const button = (await toolbar.getByRole('button', { name, exact: true }).boundingBox())!;
        expect.soft(Math.abs(button.y - paragraph.y), `${name} shares the Párrafo row at ${width}px`).toBeLessThanOrEqual(0.5);
      }
    }
  }
}

test('ai workspace: consult tool keeps the inline toolbar on one row', async ({ page, browser, baseURL, identity, isMobile }) => {
  test.skip(isMobile, 'Checks the inline toolbar in the desktop project');
  const id = await createFixtureNote(page, identity);
  const note = `/notes/${id}?space=work`;
  await page.goto(note);
  await expectInlineToolbarHeight(page, 'fine', [600, 608, 624, 632, 767, 768, 792, 800, 1280]);

  await page.setViewportSize({ width: 768, height: 559 });
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  const lineTop = (await editor.locator('p').first().boundingBox())!.y;
  const tabsHeight = (await page.getByRole('tablist', { name: 'Notas abiertas' }).boundingBox())!.height;
  expect.soft(lineTop - tabsHeight, 'first line offset without tabs at 768×559').toBeLessThanOrEqual(110);

  const touchContext = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 1280, height: 559 } });
  try {
    const touchPage = await touchContext.newPage();
    await interactiveLogin(touchPage, `ai-${identity}`);
    await touchPage.goto(note);
    await expectInlineToolbarHeight(touchPage, 'coarse', [936, 960, 983]);
  } finally {
    await touchContext.close();
  }
});

async function simulateKeyboard(page: Page, height: number) {
  await page.evaluate(height => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error('visualViewport no disponible');
    Object.defineProperty(viewport, 'height', { configurable: true, value: window.innerHeight - height });
    viewport.dispatchEvent(new Event('resize'));
  }, height);
}

test('ai workspace: consult tool keeps the editor still', async ({ page, identity, isMobile }) => {
  const turns = aiRequests(page);
  const id = await createFixtureNote(page, identity);
  await page.goto(`/notes/${id}?space=work`);
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await expect(page.getByRole('tab', { name: 'Nota ficticia para IA', exact: true })).toHaveAttribute('aria-selected', 'true');
  const tool = page.getByRole('button', { name: 'Consultar con IA', exact: true });
  await expect(tool).toBeDisabled();
  const still = await editorLayout(page);

  await selectEditorLine(editor);
  await expect(tool).toBeEnabled();
  expectSameLayout(await editorLayout(page), still);
  if (isMobile) {
    const bounds = (await tool.boundingBox())!;
    const width = await page.evaluate(() => innerWidth);
    expect(bounds.width).toBeGreaterThanOrEqual(44);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  }

  await editor.press('End');
  await expect.poll(() => editor.evaluate(() => window.getSelection()?.isCollapsed)).toBe(true);
  await expect(tool).toBeDisabled();
  expectSameLayout(await editorLayout(page), still);
  expect(turns).toHaveLength(0);
  if (!isMobile) return;

  // Simulated keyboard (SP-06 keeps the real one): Ocultar teclado joins the fixed end and the fade stops before both.
  await editor.focus();
  await simulateKeyboard(page, 260);
  await expect(page.getByRole('button', { name: 'Ocultar teclado' })).toBeVisible();
  const fixedEnd = await page.evaluate(() => {
    const dock = document.querySelector('.note-toolbar-dock');
    const ai = document.querySelector('.note-toolbar-dock > .note-ai-tool');
    const hide = document.querySelector('.note-toolbar-dock > button[aria-label="Ocultar teclado"]');
    if (!dock || !ai || !hide) throw new Error('Expected the fixed end of the phone dock');
    const [dockBox, aiBox, hideBox] = [dock, ai, hide].map(element => element.getBoundingClientRect());
    return {
      viewport: innerWidth,
      dockRight: dockBox.right,
      ai: { left: aiBox.left, right: aiBox.right, width: aiBox.width },
      hide: { left: hideBox.left, right: hideBox.right, width: hideBox.width },
      fade: parseFloat(getComputedStyle(dock, '::after').right),
    };
  });
  expect(fixedEnd.ai.width).toBeGreaterThanOrEqual(44);
  expect(fixedEnd.hide.width).toBeGreaterThanOrEqual(44);
  expect(Math.abs(fixedEnd.ai.right - fixedEnd.hide.left)).toBeLessThanOrEqual(0.5);
  expect(fixedEnd.hide.right).toBeLessThanOrEqual(fixedEnd.viewport);
  expect(Math.abs(fixedEnd.dockRight - fixedEnd.fade - fixedEnd.ai.left)).toBeLessThanOrEqual(0.5);
});

test('ai workspace: consult tool notice follows the mobile keyboard', async ({ page, context, identity, isMobile }) => {
  test.skip(!isMobile, 'Checks the phone dock in the mobile project');
  const id = await createFixtureNote(page, identity);
  await page.goto(`/notes/${id}?space=work`);
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await editor.focus();
  const dock = page.locator('.note-toolbar-dock');
  await simulateKeyboard(page, 260);
  await expect(dock).toHaveCSS('bottom', '260px');

  await context.setOffline(true);
  await editor.press('Control+End');
  await editor.press('Space');
  await editor.press('X');
  await editor.press('Control+Home');
  await editor.press('Control+Shift+End');
  await page.getByRole('button', { name: 'Consultar con IA', exact: true }).click();

  const notice = page.getByRole('status').filter({ hasText: 'Guardá la nota y volvé a seleccionar el fragmento.' });
  await expect(notice).toBeVisible();
  const openedNotice = await notice.elementHandle();
  const before = (await notice.boundingBox())!;
  const dockBefore = (await dock.boundingBox())!;
  expect(before.y + before.height).toBeLessThan(dockBefore.y);

  await simulateKeyboard(page, 300);
  await expect(dock).toHaveCSS('bottom', '300px');
  await expect(notice).toBeVisible();
  expect(await notice.evaluate((element, opened) => element === opened, openedNotice)).toBe(true);
  const after = (await notice.boundingBox())!;
  const dockAfter = (await dock.boundingBox())!;
  expect(dockBefore.y - dockAfter.y).toBeCloseTo(40);
  expect.soft(after.y + after.height, 'the notice stays above the dock').toBeLessThan(dockAfter.y);

  const paragraph = dock.getByRole('button', { name: 'Párrafo', exact: true });
  expect.soft(await paragraph.evaluate(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }), 'the center of Párrafo receives pointer input').toBe(true);
  await notice.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(notice).toBeHidden();
});
