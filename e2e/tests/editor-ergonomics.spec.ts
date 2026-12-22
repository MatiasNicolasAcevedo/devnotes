import { writeFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { createTab, isPhoneNotes, notesLayout } from './notes-tabs-helpers';
import { control, interactiveLogin, test, expect, login, layout, readiness, savedIndicator } from './fixtures';

test.describe.configure({ timeout: 90_000 });

async function caret(editor: Locator) {
  return editor.evaluate(() => {
    const selection = window.getSelection();
    return [selection?.anchorNode?.textContent, selection?.anchorOffset];
  });
}

test('compact writing header: keeps the editor visible under the note tabs', async ({ page, identity, isMobile }, testInfo) => {
  test.skip(isMobile, 'Measures the narrow viewport with a fine pointer');
  await control('reference-login');
  await readiness(page);
  await interactiveLogin(page, `ai-${identity}`);
  await page.setViewportSize({ width: 640, height: 480 });
  const banner = page.getByRole('banner');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  const ai = banner.getByRole('button', { name: 'Elegir proveedor y modelo' });
  await expect(ai).toBeVisible();
  const viewport = page.locator('.daily-editor-viewport');
  const editor = await createTab(page, 'Nota de ergonomía');
  await editor.focus();
  await expect(viewport).toHaveCSS('box-shadow', /rgb\(138, 180, 248\)/);
  const bounds = (await viewport.boundingBox())!;
  const navBounds = (await nav.boundingBox())!;
  const header = (await banner.boundingBox())!.height;
  const strip = (await page.getByRole('tablist', { name: 'Notas abiertas' }).boundingBox())!.height;
  await page.screenshot({ path: testInfo.outputPath('t104-notas-compacto.png'), animations: 'disabled' });
  await writeFile(testInfo.outputPath('t104-medidas.json'), JSON.stringify({
    header, strip, editor: bounds.height, bottom: bounds.y + bounds.height, nav: navBounds.y,
  }, null, 2));
  expect(header).toBe(32);
  expect(bounds.height).toBeGreaterThanOrEqual(296.234375 + 16 - strip);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(navBounds.y);
  await editor.pressSequentially('Texto de prueba');
  await page.setViewportSize({ width: 767, height: 480 });
  await editor.press('Control+Home');
  await editor.press('ArrowRight');
  const initialCaret = await caret(editor);
  expect(initialCaret[1]).toBeGreaterThan(0);
  for (const [width, expectedHeight] of [[768, 48], [767, 32]]) {
    await page.setViewportSize({ width, height: 480 });
    await expect.poll(async () => (await banner.boundingBox())!.height).toBe(expectedHeight);
    await expect(editor).toBeFocused();
    await expect(editor).toContainText('Texto de prueba');
    expect(await caret(editor)).toEqual(initialCaret);
  }
  await expect(savedIndicator(page)).toBeVisible();

  await page.goto('/notes?space=personal');
  const selector = banner.getByRole('button', { name: 'Espacio: Personal' });
  const demo = banner.getByRole('link', { name: 'Demo', exact: true });
  const aiLink = banner.getByRole('link', { name: 'IA', exact: true });
  const account = banner.getByRole('button', { name: /^Cuenta de / });
  await expect(selector).toHaveText('Personal');
  const focusOrder = [selector, demo, aiLink, ai, account];
  for (const width of [320, 375, 767]) {
    await page.setViewportSize({ width, height: 480 });
    await expect.poll(async () => (await banner.boundingBox())!.height).toBe(32);
    if (width < 360) await expect(demo.locator('[data-demo-label]')).toBeHidden();
    else await expect(demo.getByText('Demo', { exact: true })).toBeVisible();
    const bounds = (await banner.boundingBox())!;
    let right = bounds.x;
    for (const control of focusOrder) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(28);
      expect(box.y).toBeGreaterThanOrEqual(bounds.y);
      expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
      expect(box.x).toBeGreaterThanOrEqual(right);
      right = box.x + box.width;
      expect(right).toBeLessThanOrEqual(width);
      expect(await control.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
    await layout(page);
  }

  await demo.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(selector).toBeFocused();
  await expect(selector).toHaveCSS('outline-style', 'solid');
  await selector.press('Enter');
  const menu = page.getByRole('menu', { name: 'Cambiar de espacio' });
  const options = menu.getByRole('menuitemradio');
  await expect(options).toHaveCount(2);
  for (const option of await options.all()) {
    expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  await page.keyboard.press('Escape');
  await expect(selector).toBeFocused();
  for (const control of focusOrder.slice(1)) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS('outline-style', 'solid');
  }
});

test('line cut: Ctrl+X without a selection cuts the current line', async ({ page, context, identity, isMobile }) => {
  test.skip(isMobile, 'Exercises desktop keyboard and clipboard');
  await login(page, identity);
  const editor = await createTab(page, 'Nota para cortar una línea');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('Texto anterior'));
  await editor.click();
  await page.keyboard.type('A');
  await page.keyboard.press('Enter');
  await page.keyboard.type('B');
  await page.keyboard.press('Enter');
  await page.keyboard.type('C');
  const paragraphs = editor.locator(':scope > p');
  await expect(paragraphs).toHaveText(['A', 'B', 'C']);
  await page.keyboard.press('ArrowUp');
  expect(await caret(editor)).toEqual(['B', 1]);
  await editor.evaluate(element => {
    element.addEventListener('cut', event => {
      element.setAttribute('data-test-cut', String(event.isTrusted));
    }, { capture: true, once: true });
  });

  await page.keyboard.press('Control+X');
  await expect(editor).toHaveAttribute('data-test-cut', 'true');
  await expect(paragraphs).toHaveText(['A', 'C']);
  expect(await caret(editor)).toEqual(['C', 0]);
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe('B\n');

  await page.keyboard.press('Control+Z');
  await expect(paragraphs).toHaveText(['A', 'B', 'C']);
  expect(await caret(editor)).toEqual(['B', 1]);
  await page.keyboard.press('Control+X');
  await expect(paragraphs).toHaveText(['A', 'C']);
  await page.keyboard.press('Control+Home');
  await expect.poll(() => paragraphs.first().evaluate(paragraph => {
    const selection = window.getSelection();
    return Boolean(selection?.isCollapsed && selection.anchorOffset === 0 &&
      selection.anchorNode && paragraph.contains(selection.anchorNode));
  }), { message: 'Ctrl+Home placed the caret at the start of A' }).toBe(true);
  await page.keyboard.press('Control+V');
  await expect(paragraphs).toHaveText(['B', 'A', 'C']);
  await expect(savedIndicator(page)).toBeVisible();
  await page.reload();
  await expect(paragraphs).toHaveText(['B', 'A', 'C']);
});

test('line cut: typing immediately after cutting code undoes separately', async ({ page, context, identity, isMobile }) => {
  test.skip(isMobile, 'Exercises desktop keyboard and clipboard');
  await login(page, identity);
  const editor = await createTab(page, 'Nota para deshacer un corte de código');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await editor.click();
  await page.getByRole('button', { name: 'Bloque de código', exact: true }).click();
  await page.keyboard.type('uno');
  await page.keyboard.press('Enter');
  await page.keyboard.type('dos');
  await page.keyboard.press('Enter');
  await page.keyboard.type('tres');
  const code = editor.locator('code');
  await expect.poll(() => code.textContent()).toBe('uno\ndos\ntres');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => caret(editor)).toEqual(['uno\ndos\ntres', 5]);

  await page.keyboard.press('Control+X');
  await page.keyboard.type('X');
  await expect.poll(() => code.textContent()).toBe('uno\nXtres');
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe('dos\n');

  await page.keyboard.press('Control+Z');
  await expect.poll(() => code.textContent()).toBe('uno\ntres');
  expect(await caret(editor)).toEqual(['uno\ntres', 4]);
  await page.keyboard.press('Control+Z');
  await expect.poll(() => code.textContent()).toBe('uno\ndos\ntres');
  expect(await caret(editor)).toEqual(['uno\ndos\ntres', 5]);
});

test('technical clipboard preserves plain text in an existing note and explains a rejected paste', async ({ page, context, identity }) => {
  await login(page, identity);
  const editor = await createTab(page, 'Comandos');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await editor.fill('Contenido previo');
  await expect(savedIndicator(page)).toBeVisible();
  await editor.focus();
  await page.keyboard.press('Control+End');
  const text = [
    '',
    '$taskEdge = Join-Path ${env:ProgramFiles(x86)} \'Microsoft\\Edge\\Application\\msedge.exe\'',
    'if (-not (Test-Path -LiteralPath $taskEdge)) {',
    '  $taskEdge = Join-Path $env:ProgramFiles \'Microsoft\\Edge\\Application\\msedge.exe\'',
    '}',
    '',
    '--new-window [http://127.0.0.1:15175/login](http://127.0.0.1:15175/login)',
    '\\---',
    '(',
    '&#x20; set +x',
    "  printf '\\n'",
    '  echo "Pegá la clave y pulsá Enter"',
    '  if [ -z "$VALOR" ]; then exit 1; fi',
    ')',
    '',
    '\\--------',
  ].join('\n');
  await page.evaluate(value => navigator.clipboard.writeText(value), text);
  await page.keyboard.press('Control+V');
  const expected = 'Contenido previo' + text;
  const paragraphs = editor.locator(':scope > p');
  await expect(paragraphs).toHaveCount(expected.split('\n').length);
  expect(await paragraphs.allTextContents()).toEqual(expected.split('\n'));
  await expect(savedIndicator(page)).toBeVisible();
  await page.reload();
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  if (await isPhoneNotes(page)) {
    await page.getByRole('button', { name: 'Acciones de la nota', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Copiar nota', exact: true }).click();
    await expect(page.getByText('Nota copiada', { exact: true })).toBeVisible();
  } else {
    await page.getByRole('button', { name: 'Copiar nota', exact: true }).click();
    await expect(page.getByText('Copiado', { exact: true })).toBeVisible();
  }
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(expected);

  await editor.focus();
  await page.keyboard.press('Control+End');
  await page.evaluate(() => navigator.clipboard.writeText('a'.repeat(100_000)));
  await page.keyboard.press('Control+V');
  await expect(page.getByRole('alert')).toContainText('100.000 caracteres');
  expect(await paragraphs.allTextContents()).toEqual(expected.split('\n'));
});

test('multiline clipboard, persistence, scroll focus and compact layout', async ({ page, context, identity, isMobile }) => {
  await login(page, identity);
  const editor = await createTab(page, 'Nota de ergonomía');
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const text = '  ñandú áé <> &\n\n  tareas: --- / #1\n';
  await page.evaluate(value => navigator.clipboard.writeText(value), text);
  await editor.click();
  await page.keyboard.press('Control+V');
  const paragraphs = editor.locator(':scope > p');
  await expect(paragraphs).toHaveCount(4);
  expect(await paragraphs.allTextContents()).toEqual(['  ñandú áé <> &', '', '  tareas: --- / #1', '']);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Control+C');
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(text);
  await page.keyboard.press('Control+V');
  await expect(paragraphs).toHaveCount(4);
  expect(await paragraphs.allTextContents()).toEqual(['  ñandú áé <> &', '', '  tareas: --- / #1', '']);
  await expect(savedIndicator(page)).toBeVisible();
  await page.reload();
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await expect(paragraphs).toHaveCount(4);
  expect(await paragraphs.allTextContents()).toEqual(['  ñandú áé <> &', '', '  tareas: --- / #1', '']);
  const phone = await isPhoneNotes(page);
  const noteActions = page.getByRole('button', { name: 'Acciones de la nota', exact: true });
  if (phone) {
    await noteActions.click();
    await page.getByRole('menuitem', { name: 'Copiar nota', exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Copiar nota', exact: true }).click();
  }
  await expect(page.getByText(phone ? 'Nota copiada' : 'Copiado', { exact: true })).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(text);
  await editor.click();
  await page.keyboard.press('Control+End');
  for (let i = 0; i < 35; i++) await page.keyboard.press('Enter');
  const viewport = page.locator('.daily-editor-viewport');
  await expect(viewport).toHaveCSS('box-shadow', /rgb\(138, 180, 248\)/);
  expect(await viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  expect(await nav.evaluate(element => Boolean(element.closest('header')))).toBe(!isMobile);
  await expect(page.getByRole('tab', { name: 'Nota de ergonomía' })).toHaveAttribute('aria-selected', 'true');
  const toolbar = page.getByRole('toolbar', { name: 'Herramientas del editor' });
  const controls = [
    toolbar.getByRole('button', { name: /^(Enlace|Editar enlace)$/ }),
    toolbar.getByRole('button', { name: 'Más herramientas', exact: true }),
  ];
  if (!phone) controls.push(
    toolbar.getByRole('button', { name: 'Copiar nota', exact: true }),
    toolbar.getByRole('button', { name: 'Guardar versión', exact: true }),
  );
  const toolbarBox = (await toolbar.boundingBox())!;
  for (const control of controls) {
    const box = (await control.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(isMobile ? 44 : 32);
    expect(box.y).toBeGreaterThanOrEqual(toolbarBox.y);
    expect(box.y + box.height).toBeLessThanOrEqual(toolbarBox.y + toolbarBox.height);
  }
  const banner = page.getByRole('banner');
  if (phone) {
    const bannerBox = (await banner.boundingBox())!;
    for (const control of [noteActions, banner.getByRole('button', { name: 'Guardar versión', exact: true })]) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y).toBeGreaterThanOrEqual(bannerBox.y);
      expect(box.y + box.height).toBeLessThanOrEqual(bannerBox.y + bannerBox.height);
    }
  }
  expect((await banner.boundingBox())!.height).toBe(48);
  await notesLayout(page);
});

test('multiline clipboard, persistence, scroll focus and compact layout: first line and reflow', async ({ page, identity, isMobile }) => {
  await login(page, identity);
  const editor = await createTab(page, 'Nota de ergonomía');
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  const sizes = isMobile
    ? [{ width: 320, height: 559 }, { width: 375, height: 559 }]
    : [{ width: 768, height: 559 }, { width: 1280, height: 800 }];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await editor.locator('p').first().scrollIntoViewIfNeeded();
    const lineTop = (await editor.locator('p').first().boundingBox())!.y;
    console.log(`T081_LINE_TOP ${size.width}x${size.height}: ${lineTop}px`);
    if (size.width === 768) {
      const tabsHeight = (await page.getByRole('tablist', { name: 'Notas abiertas' }).boundingBox())!.height;
      expect(lineTop - tabsHeight).toBeLessThanOrEqual(110);
      expect(159.765625 - (lineTop - tabsHeight)).toBeGreaterThanOrEqual(12);
    }
    const toolbar = page.getByRole('toolbar', { name: 'Herramientas del editor' });
    const controls = toolbar.getByRole('button').or(toolbar.getByRole('link'));
    const phone = await isPhoneNotes(page);
    let previousRight = 0;
    let previousBottom = 0;
    for (const control of await controls.all()) {
      const box = (await control.boundingBox())!;
      // El orden de teclado coincide con el orden dentro de cada fila.
      if (box.y < previousBottom) expect(box.x).toBeGreaterThanOrEqual(previousRight);
      if (!phone) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width);
      }
      previousRight = box.x + box.width;
      previousBottom = box.y + box.height;
    }
    await notesLayout(page);
  }
  await editor.focus();
  await expect(editor).toBeFocused();
  const viewport = page.locator('.daily-editor-viewport');
  await expect(viewport).toHaveCSS('box-shadow', /rgb\(138, 180, 248\)/);
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 380 });
    await editor.press('End');
    const firstLine = (await editor.locator('p').first().boundingBox())!;
    const nav = (await page.getByRole('navigation', { name: 'Navegación principal' }).boundingBox())!;
    expect(firstLine.y + firstLine.height).toBeLessThan(nav.y);
    await expect(editor).toBeFocused();
  }
});

test('compact notes: tools restore focus after crossing the breakpoint', async ({ page, identity, isMobile }) => {
  test.skip(!isMobile, 'Exercises touch targets and focus in the mobile project');
  await page.setViewportSize({ width: 375, height: 559 });
  await login(page, identity);
  const editor = await createTab(page, 'Nota de ergonomía');
  const tools = page.getByRole('button', { name: 'Más herramientas', exact: true });
  const menu = page.getByRole('menu');
  await tools.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(tools).toBeFocused();

  await page.setViewportSize({ width: 1280, height: 559 });
  await expect(menu).toHaveCount(0);
  await editor.focus();
  await expect(editor).toBeFocused();
  await page.setViewportSize({ width: 320, height: 559 });
  await expect(menu).toHaveCount(0);
  await expect(editor).toBeFocused();
  await tools.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(tools).toBeFocused();
});

test('remove a link only from the selected fragment and type beyond its end', async ({ page, identity }) => {
  await login(page, identity);
  const editor = await createTab(page, 'Nota de ergonomía');
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await editor.click();
  await page.keyboard.type('ABC / XYZ');
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Control+K');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'URL' }).fill('https://ejemplo.test');
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  const link = editor.locator('a');
  await expect(link).toHaveText('ABC / XYZ');
  await link.evaluate(element => {
    const range = document.createRange();
    range.setStart(element.firstChild!, 3);
    range.setEnd(element.firstChild!, 6);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.getByRole('button', { name: 'Editar enlace' }).click();
  await dialog.getByRole('button', { name: 'Quitar enlace' }).click();
  await expect(editor.locator('a')).toHaveCount(2);
  expect(await editor.locator('a').allTextContents()).toEqual(['ABC', 'XYZ']);
  await editor.focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' siguiente');
  await expect(editor.locator('a').last()).toHaveText('XYZ');
  await expect(editor).toHaveText('ABC / XYZ siguiente');
});

test('tab spaces: Tab writes two spaces that persist and Escape releases the focus', async ({ page, identity, isMobile }) => {
  test.skip(isMobile, 'Exercises the desktop keyboard');
  await login(page, identity);
  const editor = await createTab(page, 'Nota para usar Tab');
  await editor.click();
  await page.keyboard.type('A');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('B');
  const rows = () => editor.locator(':scope > p').evaluateAll(items => items.map(item => item.textContent));
  await expect.poll(rows).toEqual(['A', '    B']);
  await expect(editor).toBeFocused();
  await expect(savedIndicator(page)).toBeVisible();
  await page.reload();
  await expect.poll(rows).toEqual(['A', '    B']);

  await editor.click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(editor).not.toBeFocused();
  expect(await rows()).toEqual(['A', '    B']);
});
