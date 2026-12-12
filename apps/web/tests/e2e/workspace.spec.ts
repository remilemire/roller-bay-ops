import { test, expect } from '@playwright/test';
import { mockApi, ids } from './fixtures';

test('workspace navigation slides between views and respects reduced motion', async ({
  page,
}) => {
  await mockApi(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const card = page.getByRole('link', { name: /Orders to allocate/ });
  await expect(card).toHaveCSS('animation-name', 'none');
  const slides = await page.evaluateHandle(() => {
    const views: string[] = [];
    // Sample a painted frame: the live controls should receive pointer input
    // even while the incoming workspace is still sliding into position.
    function sample() {
      const main = document.querySelector('main');
      const control = main?.querySelector('button[aria-pressed="true"]');
      if (
        control &&
        main?.getAnimations().some((slide) => slide.id === 'workspace-slide-in')
      ) {
        const rect = control.getBoundingClientRect();
        if (
          control.contains(
            document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
            ),
          )
        )
          views.push(location.pathname + location.search);
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
    return views;
  });
  await card.click();
  await expect
    .poll(() =>
      slides.evaluate((views) =>
        views.some((url) => url.includes('view=list')),
      ),
    )
    .toBe(true);
  const views = page.getByRole('group', { name: 'View', exact: true });
  await views.getByRole('button', { name: 'Week' }).click();
  await expect
    .poll(() =>
      slides.evaluate((views) =>
        views.some((url) => url.includes('view=week')),
      ),
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await views.getByRole('button', { name: 'Month' }).click();
  await expect(page.locator('.month-grid')).toBeVisible();
  expect(
    await slides.evaluate((views) =>
      views.some((url) => url.includes('view=month')),
    ),
  ).toBe(false);
});

test('a sidebar click reports its destination while the route is still in flight', async ({
  page,
}, testInfo) => {
  await mockApi(page);
  const gate = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === '/locations',
    async (route) => {
      await gate.promise;
      await route.continue();
    },
  );
  await page.goto('/stock-receipts');
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  const locations = page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Locations', exact: true });
  try {
    await locations.click();
    if (testInfo.project.name === 'desktop') {
      await expect(locations).toHaveClass(/active/);
      await expect(locations).not.toHaveAttribute('aria-current');
    }
    await expect(
      page.getByRole('status').filter({ hasText: 'Opening Locations…' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Stock receipts', exact: true }),
    ).toBeVisible();
  } finally {
    gate.resolve();
  }
  await expect(
    page.getByRole('heading', { name: 'Locations', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Opening Locations…')).toHaveCount(0);
});

test('session bootstrap and reload hydrate without recoverable React errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /hydration|Minified React error #(?:418|423)/i.test(message.text())
    )
      errors.push(message.text());
  });
  await mockApi(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Overview', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Overview', exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test('workspace renders real-contract data and persists accessible light/dark preferences', async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Overview', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('248', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dark mode', exact: true }).click();
  await expect(page.locator('html')).toHaveClass('dark');
  await page.reload();
  await expect(page.locator('html')).toHaveClass('dark');
  await expect(
    page.getByRole('button', { name: 'Dark mode', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({
    path: `/tmp/roller-bay-${testInfo.project.name}-dark.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Light mode', exact: true }).click();
  await expect(page.locator('html')).toHaveClass('light');
  await page.screenshot({
    path: `/tmp/roller-bay-${testInfo.project.name}-light.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(
    await page
      .locator('body')
      .evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe('0s');
});
test('touch navigation and role visibility follow the current session', async ({
  page,
}, testInfo) => {
  await mockApi(page, { role: 'staff' });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Overview', exact: true }),
  ).toBeVisible();
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Fabric stock', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Fabric stock' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add opening stock' }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: /C1-000/ }).click();
  await expect(page.getByRole('heading', { name: 'C1-000' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit stock' })).toHaveCount(0);
});
test('a pending account sees only the approval state', async ({ page }) => {
  await mockApi(page, { role: 'pending' });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Access pending' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Fabric stock' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
});
test('an unauthenticated visitor sees the Microsoft sign-in screen', async ({
  page,
}) => {
  await mockApi(page, { signedIn: false });
  const loginRoute = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === '/login',
    async (route) => {
      await loginRoute.promise;
      await route.continue();
    },
  );
  await page.goto('/stock-items');
  try {
    // The sign-in form is already usable while the router fetches /login.
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Continue with Microsoft' }),
    ).toBeVisible();
    await expect(page.locator('.workspace')).toHaveCount(0);
  } finally {
    loginRoute.resolve();
  }
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('link', { name: 'Continue with Microsoft' }),
  ).toHaveAttribute('href', /\/api\/auth\/login$/);
  await expect(page.getByRole('heading', { name: 'Fabric stock' })).toHaveCount(
    0,
  );
});
test('Microsoft account rejection is shown on the login screen with a same-tab retry', async ({
  page,
}, testInfo) => {
  await mockApi(page, { signedIn: false });
  await page.goto('/login?error=account_not_eligible');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'This Microsoft account is not eligible to sign in. Choose your company Microsoft account and try again.',
  );
  const retry = page.getByRole('link', { name: 'Continue with Microsoft' });
  await expect(retry).toHaveAttribute('href', /\/api\/auth\/login$/);
  expect(await retry.getAttribute('target')).toBeNull();
  await page.screenshot({ path: testInfo.outputPath('sign-in-error.png') });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test('unknown and repeated login errors use a safe fallback message', async ({
  page,
}) => {
  await mockApi(page, { signedIn: false });
  for (const query of [
    'error=private-provider-message',
    'error=account_not_eligible&error=unavailable',
  ]) {
    await page.goto(`/login?${query}`);
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'Sign-in could not be completed or has expired. Choose your company Microsoft account and try again.',
    );
    await expect(page.getByText('private-provider-message')).toHaveCount(0);
  }
});
test('receipt drafts preserve partial imperial input and unsaved edits on conflict', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.goto('/stock-receipts/new');
  await page.getByLabel('Purchase-order number').fill('260');
  await page.getByLabel('Width (in)', { exact: true }).fill('54');
  await page.getByRole('button', { name: 'Add line', exact: true }).click();
  await expect(page.getByLabel('Color', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/stock-receipts/${ids.receipt}$`));
  await expect(page.getByText(/REVISION 1/)).toBeVisible();
  expect(state.draftRequests[0]!.body.data.purchaseOrderNumber).toBe('260');
  expect(state.draftRequests[0]!.body.data.items[0]).toMatchObject({
    widthMm: 1371.6,
    initialLengthMm: null,
    quantity: null,
  });
  expect(state.draftRequests[0]!.key).toMatch(/^[\da-f-]{36}$/);
  state.receiptConflict = true;
  await page.getByLabel('Purchase-order number').fill('26049');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Receipt changed' }),
  ).toBeVisible();
  await expect(page.getByLabel('Purchase-order number')).toHaveValue('26049');
});
test('submitting a new receipt opens its submitted detail without reloading', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.goto('/stock-receipts/new');
  await page.getByLabel('Purchase-order number').fill('26048');
  await page.getByRole('combobox', { name: 'Color', exact: true }).click();
  await page
    .getByRole('option', { name: 'C1-000 · Linen voile', exact: true })
    .click();
  await page.getByLabel('Width (in)', { exact: true }).fill('54');
  await page.getByLabel('Length per roll (yd)').fill('2.5');
  await page.getByLabel('Quantity', { exact: true }).fill('2');
  await page.getByRole('combobox', { name: 'Destination' }).click();
  await page.getByRole('option', { name: /Warehouse \/ A \// }).click();
  await page
    .getByRole('button', { name: 'Submit receipt', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Submit receipt', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '2 rolls received' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Discard draft' })).toHaveCount(
    0,
  );
  expect(state.stockCreations).toBe(1);
});

test('receipt submission retries the same saved revision after an uncertain response', async ({
  page,
}) => {
  const state = await mockApi(page);
  state.failFirstSubmit = true;
  await page.goto(`/stock-receipts/${ids.receipt}`);
  await page
    .getByRole('button', { name: 'Submit receipt', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', { name: 'Submit receipt', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText(
    'Temporarily unavailable',
  );
  await dialog
    .getByRole('button', { name: 'Submit receipt', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: '26048' })).toBeVisible();
  expect(state.submitAttempts).toBe(2);
  expect(state.stockCreations).toBe(1);
});
test('cutting completion preserves the stock revision and sends tube measurements in mm', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.goto('/allocations');
  await page
    .getByRole('link', { name: 'Record cutting results for allocation 104801' })
    .click();
  await page
    .getByLabel('What happened to this stock item?')
    .selectOption('consumed');
  await page.getByLabel('Tube outer diameter (mm)').fill('50');
  await page.getByRole('button', { name: 'Review and reconcile' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Reconcile allocation' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Cutting results recorded' }),
  ).toBeVisible();
  expect(state.completionRequests[0]).toMatchObject({
    expectedRevision: 1,
    items: [
      {
        stockItemId: ids.stock,
        outcome: 'consumed',
        tubeOuterDiameterMm: 50,
        expectedRevision: 1,
      },
    ],
  });
});

test('the cutting sheet opens from the allocation and hides its toolbar when printed', async ({
  page,
}) => {
  await mockApi(page);
  await page.goto(`/allocations/${ids.allocation}`);
  await page.getByRole('link', { name: 'Cutting sheet' }).click();
  await expect(page).toHaveURL(
    new RegExp(`/allocations/${ids.allocation}/cutting-sheet$`),
  );
  await expect(page.getByText('Warehouse / A / 2')).toBeVisible();
  await expect(page.getByText('Tube outer diameter (mm)')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
  await expect(page.getByText('Tube outer diameter (mm)')).toBeVisible();
});

test('expired sessions unmount private workflows and return to sign-in', async ({
  page,
}, testInfo) => {
  const state = await mockApi(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Overview', exact: true }),
  ).toBeVisible();
  state.authenticated = false;
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Fabric stock', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('link', { name: 'Continue with Microsoft' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fabric stock' })).toHaveCount(
    0,
  );
});
test('logging out closes the workspace and clears pending submissions', async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Overview', exact: true }),
  ).toBeVisible();
  await page.evaluate(() =>
    sessionStorage.setItem('roller-bay:pending:example', 'private'),
  );
  if (testInfo.project.name === 'tablet')
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('button', { name: 'Account options for Jamie Chen' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Sign out', exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('roller-bay:pending:example'),
    ),
  ).toBeNull();
});

test('allocation optimization is a preview until the shared draft is confirmed', async ({
  page,
}, testInfo) => {
  const state = await mockApi(page);
  await page.goto('/allocations/new');
  // An allocation starts from its order: picked from those with no
  // allocation yet, or added in a modal by a request of its own.
  await expect(
    page.getByRole('heading', { name: 'Allocate order' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save draft', exact: true }),
  ).toBeDisabled();
  const picker = page.getByRole('combobox', { name: 'Order' });
  await picker.click();
  await expect(
    page.getByRole('option', { name: '104877 · 1 blind', exact: true }),
  ).toBeVisible();
  // A number that matches no listed order offers to create it, which opens
  // the add-order modal with that number.
  await picker.fill('104950');
  await page
    .getByRole('option', { name: 'Create order 104950', exact: true })
    .click();
  const adding = page.getByRole('dialog', { name: 'Add order' });
  const orderNumber = adding.getByLabel('Order number');
  await expect(orderNumber).toHaveValue('104950');
  const create = adding.getByRole('button', { name: 'Add order' });
  await expect(create).toBeDisabled();
  await adding.getByLabel('Blinds').fill('1');
  await orderNumber.fill('1049');
  await expect(create).toBeDisabled();
  // A number that is taken says where its order is.
  await orderNumber.fill('104801');
  await create.click();
  await expect(adding.getByText('Order 104801 already exists.')).toBeVisible();
  await expect(
    adding.getByRole('link', { name: 'Open the order' }),
  ).toHaveAttribute('href', `/work-orders/${ids.order}`);
  state.orderRequests.length = 0;
  await orderNumber.fill('104950');
  expect(state.orderRequests).toEqual([]);
  await create.click();
  // The modal closes on the created order, picked for this allocation.
  await expect(adding).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Allocate 104950' }),
  ).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Order' })).toHaveValue(
    '104950 · 1 blind',
  );
  expect(state.orderRequests).toEqual([
    {
      method: 'POST',
      body: {
        orderNumber: '104950',
        quantity: 1,
        note: null,
        backOrder: null,
        shipDate: null,
      },
    },
  ]);
  await page.getByRole('button', { name: 'Add blind', exact: true }).click();
  await page.getByLabel('Color · blind 1', { exact: true }).click();
  await page
    .getByRole('option', { name: 'C1-000 · Linen voile', exact: true })
    .click();
  await page.getByLabel('Width (in)', { exact: true }).fill('54');
  await page.getByLabel('Finished drop (in)').fill('90');
  await expect(
    page.getByLabel(/Drop allowance|Edge trim|Minimum reusable/),
  ).toHaveCount(0);
  await page.getByLabel('Quantity', { exact: true }).fill('1');
  // The blinds are the allocation's, sent with its plan; generating plans
  // the blinds entered and saves nothing.
  const generate = page.getByRole('button', {
    name: 'Generate plan',
    exact: true,
  });
  expect(state.allocationRequests).toEqual([]);
  await generate.click();
  await expect(
    page.getByText('Valid cutting plan', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(/Cut length/)).toHaveCount(0);
  await expect(
    page.getByLabel('Quantity in this cut', { exact: true }),
  ).toHaveValue('1');
  expect(state.allocationRequests).toMatchObject([
    {
      path: expect.stringMatching(/^\/allocations\/planning-jobs\//),
      body: {
        requirements: [{ widthMm: 1371.6, lengthMm: 2286, quantity: 1 }],
      },
    },
  ]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `/tmp/roller-bay-${testInfo.project.name}-allocation.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/allocations/${ids.allocation}$`));
  await expect(page.getByText(/SHARED DRAFT · REVISION 1/)).toBeVisible();
  expect(state.allocationDraft!.data.requirements[0]).toMatchObject({
    widthMm: 1371.6,
    lengthMm: 2286,
    lengthAllowanceMm: 254,
    quantity: 1,
  });
  await page
    .getByRole('button', { name: 'Confirm allocation', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirm allocation', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '104950', exact: true }),
  ).toBeVisible();
  expect(state.allocationRequests.at(-1)).toEqual({
    path: `/allocations/${ids.allocation}/submit`,
    body: { expectedRevision: 1 },
  });
});
test('disabled accounts see a clear access error without mounting workflows', async ({
  page,
}) => {
  const state = await mockApi(page);
  state.disabled = true;
  await page.goto('/stock-items');
  await expect(
    page.getByRole('heading', { name: 'Account unavailable' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fabric stock' })).toHaveCount(
    0,
  );
});

test('catalog editing normalizes color codes and retains thousandth-mm thickness', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.goto('/fabric-catalog');
  await page
    .getByRole('button', { name: 'Textile House manufacturer', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Linen voile material', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: 'Edit color Textile House / Linen voile / C1-000',
      exact: true,
    })
    .click();
  const code = page.getByLabel('Color code', { exact: true });
  await code.fill('C2 001');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save record' })
    .click();
  await expect(code).toHaveAccessibleDescription(
    'Use 1–10 letters (A–Z), digits, periods, slashes, or hyphens.',
  );
  expect(state.catalogWrites).toHaveLength(0);
  await code.fill('c2-001');
  await page.getByLabel('Thickness (mm)').fill('0.357');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save record', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(state.catalogWrites[0]).toEqual({
    code: 'C2-001',
    materialId: ids.material,
    thicknessMm: 0.357,
  });
  const edited = page.getByRole('button', {
    name: 'Edit color Textile House / Linen voile / C2-001',
    exact: true,
  });
  await expect(edited).toBeVisible();
  await edited.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(edited).toBeFocused();
});

test('initial results can replace an unused roll and recover the exact request after reload', async ({
  page,
}, testInfo) => {
  const state = await mockApi(page);
  const { stock } = await import('../fixtures');
  const extra = { ...stock, id: ids.receipt, revision: 7 };
  await page.route('**/api/stock-items?*', (route) =>
    route.fulfill({
      json: { items: [extra], total: 1, page: 1, pageSize: 25 },
    }),
  );
  await page.route(`**/api/stock-items/${extra.id}`, (route) =>
    route.fulfill({ json: extra }),
  );
  const attempts: { body: unknown; key: string | undefined }[] = [];
  await page.route(
    `**/api/allocations/${ids.allocation}/complete`,
    async (route) => {
      attempts.push({
        body: route.request().postDataJSON(),
        key: route.request().headers()['idempotency-key'],
      });
      if (attempts.length === 1)
        await route.fulfill({
          status: 503,
          json: { message: 'Temporarily unavailable' },
        });
      else await route.fallback();
    },
  );
  await page.goto(
    `/allocations/${ids.allocation}?action=record-cutting-results`,
  );
  await page
    .getByLabel('What happened to this stock item?')
    .selectOption('unused');
  await expect(page.getByLabel('Tube outer diameter (mm)')).toHaveCount(0);
  await page
    .getByRole('combobox', { name: 'Additional roll used' })
    .fill('5555');
  await page
    .getByRole('listbox', { name: 'Additional roll used' })
    .getByRole('option')
    .first()
    .click();
  await page
    .getByRole('button', { name: 'Add roll used', exact: true })
    .click();
  await page
    .getByLabel('What happened to this stock item?')
    .nth(1)
    .selectOption('consumed');
  await page.getByLabel('Tube outer diameter (mm)').fill('50');
  await page.screenshot({
    path: testInfo.outputPath('actual-roll-usage.png'),
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Review and reconcile' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'Planned stock items not used: 1',
  );
  await expect(page.getByRole('dialog')).toContainText('(1 additional)');
  await page.screenshot({
    path: testInfo.outputPath('actual-roll-review.png'),
  });
  await page
    .getByRole('button', { name: 'Reconcile allocation', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'Temporarily unavailable',
  );
  await page.reload();
  await expect(
    page.getByLabel('What happened to this stock item?').first(),
  ).toHaveValue('unused');
  await expect(
    page.getByLabel('What happened to this stock item?').nth(1),
  ).toHaveValue('consumed');
  await page.getByRole('button', { name: 'Review and reconcile' }).click();
  await page
    .getByRole('button', { name: 'Reconcile allocation', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Cutting results recorded' }),
  ).toBeVisible();
  await expect(page.getByText('Not used', { exact: true })).toBeVisible();
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toEqual(attempts[0]);
  expect(state.completionRequests[0]).toMatchObject({
    unusedStockItemIds: [ids.stock],
    items: [
      {
        stockItemId: extra.id,
        expectedRevision: 7,
        outcome: 'consumed',
        tubeOuterDiameterMm: 50,
      },
    ],
  });
  expect(
    (state.completionRequests[0] as { items: unknown[] }).items,
  ).toHaveLength(1);
});
