import { expect, interactiveLogin, test } from './fixtures';
import { createTab } from './notes-tabs-helpers';

for (const width of [320, 360, 375]) {
  test.describe(`notes tabs: phone with AI at ${width}px`, () => {
    test.use({ viewport: { width, height: 812 }, oidcMode: 'interactive' });

    test('keeps the header inside the viewport and opens the model selector', async ({ page, identity, isMobile }) => {
      test.skip(!isMobile, 'Caso del proyecto mobile');
      await interactiveLogin(page, `ai-${identity}`);
      await page.goto('/notes?space=personal');
      await createTab(page, 'Nota personal con IA');

      const banner = page.getByRole('banner');
      await expect(banner.getByRole('button', { name: 'Espacio: Personal' })).toBeVisible();
      const ai = banner.getByRole('link', { name: 'IA', exact: true });
      await expect(ai).toBeVisible();
      const account = banner.getByRole('button', { name: /^Cuenta de / });
      await expect(account).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Guardar versión', exact: true })).toBeVisible();
      const actions = banner.getByRole('button', { name: 'Acciones de la nota', exact: true });
      await expect(actions).toBeVisible();
      const expectBannerFits = async () => {
        for (const control of await banner.locator('a:visible, button:visible').all()) {
          const bounds = (await control.boundingBox())!;
          expect(bounds.width).toBeGreaterThanOrEqual(44);
          expect(bounds.height).toBeGreaterThanOrEqual(44);
          expect(bounds.x).toBeGreaterThanOrEqual(0);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
        }
        expect(await page.evaluate(() => ({
          viewport: innerWidth,
          document: document.documentElement.scrollWidth,
        }))).toEqual({ viewport: width, document: width });
      };
      await expectBannerFits();

      await actions.click();
      await expect(page.getByRole('menuitem', { name: 'Renombrar', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await account.click();
      await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible();
      await page.keyboard.press('Escape');
      await ai.click();
      await expect(page).toHaveURL(/\/ai\?space=personal$/);
      await expectBannerFits();
      await banner.getByRole('button', { name: 'Elegir proveedor y modelo', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Proveedor y modelo' })).toBeVisible();
    });
  });
}
