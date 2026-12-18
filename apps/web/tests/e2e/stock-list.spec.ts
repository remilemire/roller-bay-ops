import { expect, test } from '@playwright/test';
import { stock, timestamp } from '../fixtures';
import { ids, mockApi } from './fixtures';

test('the location dropdown leaves the stock table in place', async ({
  page,
}) => {
  await mockApi(page);
  await page.route(`**/api/locations/${ids.location}`, (route) =>
    route.fulfill({
      json: {
        id: ids.location,
        label: '2',
        sectionLabel: 'A',
        sectionId: ids.section,
        zoneId: ids.zone,
        zoneName: 'Warehouse',
        sortOrder: 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    }),
  );
  await page.goto('/stock-items?state=on-hand&search=C1');
  const table = page.getByRole('table', { name: 'fabric stock' });
  await expect(table.getByText('C1-000')).toBeVisible();
  const top = (await table.boundingBox())!.y;
  const filter = page.getByRole('combobox', { name: 'location filter' });
  await filter.click();
  const list = page.getByRole('listbox', { name: 'location filter' });
  await expect(list.getByRole('option')).toHaveCount(3);
  await expect(list).toBeInViewport({ ratio: 1 });
  expect((await table.boundingBox())!.y).toBeCloseTo(top, 0);
  await filter.fill('A2');
  await expect(list.getByRole('option').first()).toHaveAccessibleName(
    'Warehouse / A / 2 Level',
  );
  await filter.press('Enter');
  await expect(filter).toHaveValue('Warehouse / A / 2');
  await expect(page).toHaveURL(new RegExp('locationId=' + ids.location));
  await expect(page.getByRole('searchbox')).toHaveValue('C1');
  await page.getByRole('button', { name: 'Clear location filter' }).click();
  await expect(page).not.toHaveURL(/locationId=/);
  await expect(list).toBeHidden();
});

test('saving opening stock pins the row until refresh without changing search to its ID', async ({
  page,
}) => {
  await mockApi(page);
  const rows = Array.from({ length: 22 }, (_, index) => ({
    ...stock,
    id: index.toString().padStart(8, '0') + stock.id.slice(8),
  }));
  await page.route('**/api/stock-items', (route) => {
    const created = { ...stock, stockReceiptItemId: null };
    rows.push(created);
    return route.fulfill({ status: 201, json: created });
  });
  await page.route('**/api/stock-items?*', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const items = params.has('search') ? [] : rows;
    return route.fulfill({
      json: { items, total: items.length, page: 1, pageSize: 25 },
    });
  });
  await page.goto('/stock-items?state=on-hand&search=unrelated');
  await page.getByRole('button', { name: 'Add opening stock' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Fabric color' }).click();
  await dialog.getByRole('option', { name: /C1-000/ }).click();
  await dialog.getByLabel('Stock type').selectOption('new');
  await dialog.getByLabel('Width (in)', { exact: true }).fill('118');
  await dialog.getByLabel('Initial length (yd)', { exact: true }).fill('60');
  await dialog.getByRole('combobox', { name: 'Location', exact: true }).click();
  await dialog.getByRole('option', { name: /Warehouse/ }).click();
  await dialog.getByRole('button', { name: 'Save stock item' }).click();
  const saved = page.getByRole('row', { name: /33333333/ });
  const rowsInTable = page.locator('tbody tr');
  await expect(rowsInTable.first()).toContainText('33333333');
  await expect(rowsInTable).toHaveCount(23);
  await expect(saved.getByRole('link')).not.toBeFocused();
  await expect(saved.locator('.cell-icon')).toHaveCSS('box-shadow', 'none');
  await expect(saved.locator('td').first()).toHaveCSS('box-shadow', /inset/);
  await expect(saved).toBeInViewport({ ratio: 0.9 });
  await expect(saved).toContainText('Just added');
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page).not.toHaveURL(/search=/);
  await expect(saved).not.toContainText('Just added', { timeout: 6000 });
  await expect(rowsInTable.first()).toContainText('33333333');
  await page.reload();
  await expect(rowsInTable.last()).toContainText('33333333');
  await expect(rowsInTable.first()).toContainText('00000000');
});
