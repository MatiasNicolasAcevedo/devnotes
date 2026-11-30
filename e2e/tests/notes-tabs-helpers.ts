import type { Locator, Page } from '@playwright/test';
import { expect, layout, savedIndicator } from './fixtures';

export function isPhoneNotes(page: Page) {
  // Same sm breakpoint as useIsNarrow, including resized and independently created pages.
  return page.evaluate(() => matchMedia('(max-width: 599.95px)').matches);
}

export async function createTab(page: Page, title: string) {
  if (await isPhoneNotes(page)) {
    await (await openAllNotes(page)).getByRole('button', { name: 'Nueva', exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Nueva nota', exact: true }).click();
  }
  const input = page.getByRole('textbox', { name: 'Título', exact: true });
  await input.fill(title);
  await input.press('Enter');
  await expect(page.getByRole('tab', { name: title, exact: true })).toHaveAttribute('aria-selected', 'true');
  const content = page.getByRole('textbox', { name: 'Contenido', exact: true });
  await expect(content).toHaveAttribute('contenteditable', 'true');
  await expect(savedIndicator(page)).toBeVisible();
  return content;
}

export async function openAllNotes(page: Page) {
  await page.getByRole('button', { name: /^Todas las notas/ }).click();
  const panel = page.getByRole('dialog', { name: 'Todas las notas' });
  const search = panel.getByRole('textbox', { name: 'Buscar o crear nota…' });
  if (await isPhoneNotes(page)) await expect(search).toBeVisible();
  else await expect(search).toBeFocused();
  return panel;
}

export async function requestNoteDeletion(page: Page, panel: Locator, title: string) {
  if (await isPhoneNotes(page)) {
    await panel.getByRole('button', { name: `Acciones de ${title}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Eliminar definitivamente', exact: true }).click();
  } else {
    await panel.getByRole('button', { name: `Eliminar ${title}`, exact: true }).click();
  }
}

export function notesLayout(page: Page) {
  return layout(page, '.note-toolbar-dock .note-toolbar, .note-tabs-list');
}

export function notesResource(page: Page) {
  const url = new URL(page.url());
  const id = url.pathname.split('/').at(-1);
  if (!id || id === 'notes') throw new Error('Falta el id de la pestaña');
  return `/api/spaces/${url.searchParams.get('space')}/free-notes/${id}`;
}

export function saveAcknowledged(page: Page) {
  return page.waitForResponse((response) =>
    new URL(response.url()).pathname === notesResource(page) && response.request().method() === 'PUT',
  );
}
