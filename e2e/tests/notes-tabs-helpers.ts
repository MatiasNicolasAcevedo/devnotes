import type { Page } from '@playwright/test';
import { expect, savedIndicator } from './fixtures';

export async function createTab(page: Page, title: string) {
  await page.getByRole('button', { name: 'Nueva nota', exact: true }).click();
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
  await expect(panel.getByRole('textbox', { name: 'Buscar o crear nota…' })).toBeFocused();
  return panel;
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
