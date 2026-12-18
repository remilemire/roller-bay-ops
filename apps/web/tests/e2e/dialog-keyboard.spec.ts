import { expect, test } from '@playwright/test';
import { ids, mockApi } from './fixtures';

for (const { title, url, role, field, action } of [
  {
    title: 'Add opening stock',
    url: '/stock-items',
    role: 'combobox',
    field: 'Location',
    action: 'Save stock item',
  },
  {
    title: 'Correct stock',
    url: `/stock-items/${ids.stock}`,
    role: 'textbox',
    field: 'Reason for correction',
    action: 'Review changes',
  },
] as const) {
  test(`${title} keeps the input and footer reachable with a keyboard`, async ({
    page,
  }) => {
    await mockApi(page);
    await page.goto(url);
    await page.getByRole('button', { name: title, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: title });
    const input = dialog.getByRole(role, { name: field, exact: true });
    await input.focus();
    const fullHeight = (await dialog.boundingBox())!.height;

    // Playwright doesn't show a software keyboard. Shrink only the visual
    // viewport so the layout viewport and dvh stay at their original size.
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Object.defineProperties(viewport, {
        height: { configurable: true, value: 320 },
        offsetTop: { configurable: true, value: 80 },
      });
      viewport.dispatchEvent(new Event('resize'));
    });
    await expect
      .poll(async () => {
        const box = (await dialog.boundingBox())!;
        return box.y >= 80 && box.y + box.height <= 400;
      })
      .toBe(true);
    await expect(input).toBeFocused();
    await expect(input).toBeInViewport({ ratio: 1 });
    await dialog.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
    });
    await expect(dialog.getByRole('button', { name: action })).toBeInViewport({
      ratio: 1,
    });

    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Reflect.deleteProperty(viewport, 'height');
      Reflect.deleteProperty(viewport, 'offsetTop');
      viewport.dispatchEvent(new Event('resize'));
    });
    await expect
      .poll(async () => (await dialog.boundingBox())!.height)
      .toBeGreaterThanOrEqual(fullHeight);
  });
}
