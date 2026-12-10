import { expect, test } from '@playwright/test';
import { ids, mockApi } from './fixtures';

test('a silent session service times out without showing private data and can recover', async ({
  page,
}) => {
  await page.clock.install();
  await mockApi(page);
  const privateRequests: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/') && pathname !== '/api/auth/me') {
      privateRequests.push(pathname);
    }
  });
  let requests = 0;
  await page.route('**/api/auth/me', async (route) => {
    requests++;
    // Leave the first request open until the browser aborts it.
    if (requests > 1) await route.fallback();
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Loading your workspace…');
  for (const [table, column] of [
    ['work orders', 'Ship date'],
    ['allocations', 'Status'],
  ]) {
    const preview = page.locator(`table[aria-label="${table}"]`);
    await expect(preview.locator('th', { hasText: column })).toBeVisible();
    await expect(preview.locator('tbody .skeleton-bar').first()).toBeVisible();
  }
  await expect.poll(() => requests).toBe(1);
  expect(privateRequests).toEqual([]);
  await page.clock.fastForward(15_100);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'took too long',
  );
  await expect(page.getByRole('heading', { name: 'Overview' })).toHaveCount(0);
  await page.clock.fastForward(60_000);
  expect(requests).toBe(1);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  expect(requests).toBe(2);
});

test('a failed stock service exhausts its retries and leaves other overview panels usable', async ({
  page,
}) => {
  await mockApi(page);
  let requests = 0;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/stock-items?**', async (route) => {
    requests++;
    await route.fulfill({
      status: 503,
      json: { message: 'Stock service unavailable' },
    });
  });
  await page.goto('/');
  const stock = page.getByRole('link', { name: /Stock items on hand/ });
  await expect(stock.getByText('Loading count…')).toBeAttached();
  await expect(stock.locator('.skeleton-bar')).toBeVisible();
  await expect(stock.locator('.skeleton-bar')).toHaveCSS(
    'animation-name',
    'none',
  );
  await expect(
    page
      .getByRole('link', { name: /Orders to allocate/ })
      .locator('.stat-value'),
  ).toHaveText(/^[\d,]+$/);
  await expect(stock).toContainText('Unable to load', { timeout: 10_000 });
  expect(requests).toBe(3);
  await expect(stock.locator('.skeleton-bar')).toHaveCount(0);
  await page.unroute('**/api/stock-items?**');
  await stock.click();
  await expect(
    page.getByRole('link', { name: /C1-000/ }).first(),
  ).toBeVisible();
});

test('an unanswered receipt submission unlocks the form and only retries on request', async ({
  page,
}) => {
  await page.clock.install();
  const state = await mockApi(page);
  const bodies: string[] = [];
  await page.route(
    `**/api/stock-receipts/${ids.receipt}/submit`,
    async (route) => {
      bodies.push(route.request().postData()!);
      if (bodies.length > 1) await route.fallback();
    },
  );
  await page.goto(`/stock-receipts/${ids.receipt}`);
  await page
    .getByRole('button', { name: 'Submit receipt', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  const submit = dialog.getByRole('button', {
    name: 'Submit receipt',
    exact: true,
  });
  await submit.click();
  await expect.poll(() => bodies.length).toBe(1);
  await page.clock.fastForward(30_100);
  await expect(dialog.getByRole('alert')).toContainText('confirm the change');
  await expect(submit).toBeEnabled();
  await page.clock.fastForward(60_000);
  expect(bodies).toHaveLength(1);
  await submit.click();
  await expect(page.getByRole('heading', { name: '26048' })).toBeVisible();
  expect(bodies).toEqual([bodies[0], bodies[0]]);
  expect(state.stockCreations).toBe(1);
});

test('a timed-out new draft retains the entered values and original retry key', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.clock.install();
  const attempts: { key: string | undefined; body: string | null }[] = [];
  await page.route('**/api/stock-receipts/drafts', async (route) => {
    const request = route.request();
    attempts.push({
      key: request.headers()['idempotency-key'],
      body: request.postData(),
    });
    if (attempts.length > 1) await route.fallback();
  });
  await page.goto('/stock-receipts/new');
  const po = page.getByLabel('Purchase-order number');
  await po.fill('26048');
  const save = page.getByRole('button', { name: 'Save draft' });
  await save.click();
  await expect.poll(() => attempts.length).toBe(1);
  await page.clock.fastForward(30_100);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'confirm the change',
  );
  await expect(po).toHaveValue('26048');
  await save.click();
  await expect.poll(() => state.draftRequests.length).toBe(1);
  expect(attempts[0]!.key).toBeTruthy();
  expect(attempts).toEqual([attempts[0], attempts[0]]);
});

test('saving while offline fails visibly and reconnecting does not replay the write', async ({
  page,
  context,
}) => {
  const state = await mockApi(page);
  await page.goto('/stock-receipts/new');
  await page.getByLabel('Purchase-order number').fill('11111');
  // Intercepted routes can answer even in offline mode. Model the network
  // failure as well as the browser's offline/online notifications.
  let offlineAttempts = 0;
  await page.route('**/api/stock-receipts/drafts', async (route) => {
    offlineAttempts++;
    await route.abort('internetdisconnected');
  });
  await context.setOffline(true);
  const save = page.getByRole('button', { name: 'Save draft' });
  await save.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Connection lost',
  );
  expect(offlineAttempts).toBe(1);
  await page.unroute('**/api/stock-receipts/drafts');
  await context.setOffline(false);
  await expect(save).toBeEnabled();
  await expect(page.getByLabel('Purchase-order number')).toHaveValue('11111');
  expect(state.draftRequests).toHaveLength(0);
  await save.click();
  await expect(page).toHaveURL(new RegExp(`/stock-receipts/${ids.receipt}$`));
  expect(state.draftRequests).toHaveLength(1);
});
