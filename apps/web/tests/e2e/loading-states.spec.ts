import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { test, expect, type Page } from '@playwright/test';
import { ids, mockApi } from './fixtures';

test.describe('before JavaScript starts', () => {
  test.use({ javaScriptEnabled: false });

  test('Overview paints its tables and sign-in paints its form', async ({
    page,
  }) => {
    await page.goto('/');
    for (const label of ['work orders', 'allocations']) {
      // React can also stream a hidden copy of the next render.
      const table = page.locator(`table[aria-label="${label}"]:visible`);
      await expect(table.locator('thead')).toBeVisible();
      await expect(table.locator('tbody .skeleton-bar').first()).toBeVisible();
    }
    await page.goto('/login');
    await expect(
      page.getByRole('link', { name: 'Continue with Microsoft' }),
    ).toBeVisible();
    await expect(page.locator('.workspace')).toHaveCount(0);
  });
});

for (const role of ['admin', 'staff']) {
  test(`Locations keeps row labels aligned as each branch loads for ${role}`, async ({
    page,
  }, testInfo) => {
    if (testInfo.project.name === 'tablet')
      await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page, { role });
    const branches = [
      { path: '/api/locations/zones', name: 'Warehouse', kind: 'zone' },
      { path: '/api/locations/sections', name: 'A', kind: 'section' },
      { path: '/api/locations', name: '2', kind: 'level' },
    ].map((branch) => ({ ...branch, gate: Promise.withResolvers<void>() }));
    for (const { path, gate } of branches) {
      await page.route(
        (url) => url.pathname === path,
        async (route) => {
          await gate.promise;
          await route.fallback();
        },
      );
    }
    const tree = page.getByRole('region', { name: 'Location hierarchy' });
    try {
      await page.goto('/locations');
      for (const { name, kind, gate } of branches) {
        const loading = tree.locator('.loading');
        const label = loading.locator('strong').first();
        await expect(label).toBeVisible();
        await expect(loading.locator('svg.lucide-grip-vertical')).toHaveCount(
          role === 'admin' ? 3 : 0,
        );
        const before = (await label.boundingBox())!;
        const loadingRowHeight = await label.evaluate(
          (el) =>
            el.closest('li')!.firstElementChild!.getBoundingClientRect().height,
        );
        gate.resolve();
        const loaded = tree.getByText(name, { exact: true });
        await expect(loaded).toBeVisible();
        const after = (await loaded.boundingBox())!;
        expect(Math.abs(after.x - before.x)).toBeLessThan(1);
        expect(Math.abs(after.y - before.y)).toBeLessThan(1);
        const rowHeight = await loaded.evaluate(
          (el) =>
            el.closest('li')!.firstElementChild!.getBoundingClientRect().height,
        );
        expect(Math.abs(rowHeight - loadingRowHeight)).toBeLessThan(1);
        if (kind !== 'level')
          await tree
            .getByRole('button', { name: `${name} ${kind}`, exact: true })
            .click();
      }
    } finally {
      for (const { gate } of branches) gate.resolve();
    }
  });
}

test('a slow shipping panel keeps its headings and the rest of Overview stays usable', async ({
  page,
}) => {
  await mockApi(page);
  await page.clock.setFixedTime(new Date('2026-09-28T12:00:00-06:00'));
  const response = Promise.withResolvers<void>();
  await page.route('**/api/work-orders?**', async (route) => {
    if (new URL(route.request().url()).searchParams.has('shipDateFrom'))
      await response.promise;
    await route.fallback();
  });
  await page.goto('/');
  const table = page.getByRole('table', { name: 'work orders' });
  const headers = table.getByRole('columnheader');
  await expect(headers).toHaveText([
    'Order',
    'Ship date',
    'Blinds',
    'Status',
    'Note',
  ]);
  await expect(table.locator('tbody .skeleton-bar').first()).toBeVisible();
  await expect(table.getByRole('link')).toHaveCount(0);
  await expect(
    page
      .getByRole('link', { name: /Stock items on hand/ })
      .locator('.stat-value'),
  ).toHaveText('248');
  response.resolve();
  await expect(table.getByRole('link', { name: '104801' })).toBeVisible();
  await expect(table.locator('.skeleton-bar')).toHaveCount(0);
});

test('changing order status shows pending rows until the new records are actionable', async ({
  page,
}) => {
  await mockApi(page);
  await page.goto('/work-orders?view=list&status=open');
  const table = page.getByRole('table', { name: 'work orders' });
  await expect(
    table.getByRole('link', { name: '104801', exact: true }),
  ).toBeVisible();
  const response = Promise.withResolvers<void>();
  await page.route('**/api/work-orders?**', async (route) => {
    if (new URL(route.request().url()).searchParams.get('status') === 'new')
      await response.promise;
    await route.fallback();
  });
  await page.getByRole('button', { name: 'To allocate', exact: true }).click();
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(
    table.getByRole('columnheader', { name: 'Actions' }),
  ).toBeVisible();
  await expect(table.locator('tbody .skeleton-bar').first()).toBeVisible();
  await expect(table.getByRole('link')).toHaveCount(0);
  await expect(table.getByRole('button')).toHaveCount(0);
  response.resolve();
  await expect(
    table.getByRole('link', { name: '104877', exact: true }),
  ).toBeVisible();
  await expect(
    table.getByRole('link', { name: '104801', exact: true }),
  ).toHaveCount(0);
});

test('a slow month schedule shows real dates before the scheduled orders arrive', async ({
  page,
}) => {
  await mockApi(page);
  const response = Promise.withResolvers<void>();
  await page.route('**/api/work-orders?**', async (route) => {
    if (new URL(route.request().url()).searchParams.has('shipDateFrom'))
      await response.promise;
    await route.fallback();
  });
  await page.goto('/work-orders?view=month&month=2026-10');
  const month = page.getByRole('grid', { name: /october 2026/i });
  const friday = month.getByRole('gridcell', { name: /Oct 2, 2026/ });
  await expect(friday).toHaveText('2');
  await expect(friday.locator('.skeleton-bar')).toBeVisible();
  await expect(month.getByRole('link')).toHaveCount(0);
  response.resolve();
  await expect(friday.getByRole('link', { name: /104801/ })).toBeVisible();
  await expect(month).toHaveAttribute('aria-busy', 'false');
});

test('the destination table is visible before either its page or its data has loaded', async ({
  page,
}, testInfo) => {
  await mockApi(page);
  const loadPage = await holdDestinationCode(page, 'allocations');
  const loadRecords = Promise.withResolvers<void>();
  let listRequests = 0;
  await page.route('**/api/allocations?**', async (route) => {
    listRequests++;
    await loadRecords.promise;
    await route.fallback();
  });
  await page.goto('/stock-receipts');
  await expect(
    page
      .getByRole('table', { name: 'stock receipts' })
      .getByRole('link')
      .first(),
  ).toBeVisible();
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Allocations', exact: true })
    .click();
  const table = page.getByRole('table', { name: 'allocations' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Order',
    'Last updated',
    'Status',
    'Actions',
  ]);
  await expect(table.locator('.skeleton-bar').first()).toBeVisible();
  expect(listRequests).toBe(0);
  loadPage.resolve();
  await expect.poll(() => listRequests).toBe(1);
  await expect(table.locator('.skeleton-bar').first()).toBeVisible();
  loadRecords.resolve();
  await expect(table.getByRole('link').first()).toBeVisible();
  await expect(table).toHaveAttribute('aria-busy', 'false');
});

// Use the production build's entry points to hold the page bundle. Its loading
// boundary, shared dependencies and Next's normal navigation/prefetch all run.
async function holdDestinationCode(page: Page, segment: string) {
  const file = join(
    __dirname,
    '../../.next/server/app/(dashboard)',
    segment,
    'page_client-reference-manifest.js',
  );
  const context: {
    __RSC_MANIFEST?: Record<string, { entryJSFiles: Record<string, string[]> }>;
  } = {};
  runInNewContext(await readFile(file, 'utf8'), context);
  const entries =
    context.__RSC_MANIFEST![`/(dashboard)/${segment}/page`]!.entryJSFiles;
  const pageEntry = Object.keys(entries).find((key) =>
    key.endsWith(`/(dashboard)/${segment}/page`),
  )!;
  const dependencies = new Set(
    Object.entries(entries)
      .filter(([key]) => key !== pageEntry)
      .flatMap(([, assets]) => assets),
  );
  const chunks = new Set(
    entries[pageEntry]!.filter((asset) => !dependencies.has(asset)).map(
      (asset) => '/_next/' + asset,
    ),
  );
  expect(chunks.size).toBeGreaterThan(0);
  const gate = Promise.withResolvers<void>();
  await page.route(
    (url) => chunks.has(url.pathname),
    async (route) => {
      await gate.promise;
      await route.fallback();
    },
  );
  return gate;
}

test('a remembered calendar opens directly onto its dates while the order screen loads', async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.addInitScript(() =>
    localStorage.setItem('roller-bay-work-orders-view', 'month'),
  );
  await page.clock.setFixedTime(new Date('2026-09-28T12:00:00-06:00'));
  const loadPage = await holdDestinationCode(page, 'work-orders');
  await page.goto('/stock-receipts');
  await expect(
    page
      .getByRole('table', { name: 'stock receipts' })
      .getByRole('link')
      .first(),
  ).toBeVisible();
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Work orders', exact: true })
    .click();
  await expect(
    page.locator('main .month-grid .month-day-number').first(),
  ).toBeVisible();
  await expect(page.locator('main table')).toHaveCount(0);
  loadPage.resolve();
  await expect(
    page
      .getByRole('grid', { name: 'September 2026' })
      .getByRole('link', { name: /104801/ }),
  ).toBeVisible();
});

test('a stock detail keeps its field labels through navigation and the inventory request', async ({
  page,
  isMobile,
}) => {
  await mockApi(page);
  const loadPage = await holdDestinationCode(page, 'stock-items/[id]');
  const response = Promise.withResolvers<void>();
  let requests = 0;
  await page.route(`**/api/stock-items/${ids.stock}`, async (route) => {
    requests++;
    await response.promise;
    await route.fallback();
  });
  await page.goto('/stock-items');
  const stockLink = page
    .getByRole('table', { name: 'fabric stock' })
    .getByRole('link')
    .first();
  if (isMobile) {
    await stockLink.tap();
  } else {
    await stockLink.focus();
    await stockLink.press('Enter');
  }
  const details = page
    .getByRole('heading', { name: 'Fabric details' })
    .locator('xpath=ancestor::section');
  await expect(
    details.getByText('Remaining length', { exact: true }),
  ).toBeVisible();
  await expect(details.locator('.skeleton-bar').first()).toBeVisible();
  expect(requests).toBe(0);
  loadPage.resolve();
  await expect.poll(() => requests).toBe(1);
  await expect(details.locator('.skeleton-bar').first()).toBeVisible();
  response.resolve();
  await expect(details.locator('.detail-value').first()).toContainText(/\d/);
  await expect(details.locator('.skeleton-bar')).toHaveCount(0);
});
test('a new receipt shows its form sections while the editor loads', async ({
  page,
}) => {
  await mockApi(page);
  const loadPage = await holdDestinationCode(page, 'stock-receipts/new');
  await page.goto('/stock-receipts');
  await page.getByRole('link', { name: 'New receipt' }).click();
  const heading = page.getByRole('heading', { name: 'Received fabric' });
  await expect(heading).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add line' })).toBeDisabled();
  loadPage.resolve();
  await page
    .getByRole('textbox', { name: 'Purchase-order number' })
    .fill('12345');
  await page.getByRole('button', { name: 'Add line' }).click();
  await expect(page.getByText('Roll group 2', { exact: true })).toBeVisible();
  await expect(heading).toBeVisible();
});
test('the week spanning New Year keeps its date range while the calendar loads', async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.addInitScript(() =>
    localStorage.setItem('roller-bay-work-orders-view', 'week'),
  );
  await page.clock.setFixedTime(new Date('2026-12-29T12:00:00-07:00'));
  const loadPage = await holdDestinationCode(page, 'work-orders');
  const response = Promise.withResolvers<void>();
  let requests = 0;
  await page.route('**/api/work-orders?**', async (route) => {
    if (
      new URL(route.request().url()).searchParams.get('shipDateFrom') ===
      '2026-12-28'
    ) {
      requests++;
      await response.promise;
    }
    await route.fallback();
  });
  await page.goto('/stock-receipts');
  await expect(
    page
      .getByRole('table', { name: 'stock receipts' })
      .getByRole('link')
      .first(),
  ).toBeVisible();
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Work orders' })
    .click();
  const label = page.getByRole('heading', { name: 'Dec 28 – Jan 1, 2027' });
  await expect(label).toBeVisible();
  expect(requests).toBe(0);
  loadPage.resolve();
  await expect.poll(() => requests).toBe(1);
  await expect(label).toBeVisible();
  response.resolve();
  await expect(page.locator('.week-board .skeleton-bar')).toHaveCount(0);
  await expect(label).toBeVisible();
});

test('allocation details show the required blinds table before the plan arrives', async ({
  page,
}) => {
  await mockApi(page);
  const response = Promise.withResolvers<void>();
  await page.route(`**/api/allocations/${ids.allocation}`, async (route) => {
    await response.promise;
    await route.fallback();
  });
  await page.goto(`/allocations/${ids.allocation}`);
  const table = page.getByRole('table', { name: 'required blinds' });
  await expect(
    table.getByRole('columnheader', { name: 'Quantity' }),
  ).toBeVisible();
  await expect(table.locator('tbody .skeleton-bar').first()).toBeVisible();
  response.resolve();
  await expect(
    table.getByRole('cell', { name: 'Blind 1', exact: true }),
  ).toBeVisible();
  await expect(table.locator('.skeleton-bar')).toHaveCount(0);
});
