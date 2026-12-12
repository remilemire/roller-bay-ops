import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CatalogScreen } from './catalog-screen';
import { listCatalog, saveCatalog } from './catalog.api';
import { ApiError } from '@/lib/api';

const state = vi.hoisted(() => ({ canManage: true, search: '' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams({ search: state.search }),
  usePathname: () => '/fabric-catalog',
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('@/features/auth/auth-boundary', async () => {
  const { defaultMeasurementUnits } = await import('@roller-bay/shared/users');
  return {
    useCanManage: () => state.canManage,
    useCurrentUser: () => ({ measurementUnits: defaultMeasurementUnits }),
  };
});
vi.mock('./catalog.api', async (original) => ({
  ...(await original<typeof import('./catalog.api')>()),
  listCatalog: vi.fn(),
  saveCatalog: vi.fn(),
}));
const manufacturer = {
  id: 'manufacturer-1',
  name: 'Acme',
  parentId: '',
  parent: '',
  manufacturer: '',
  thicknessMm: null,
};
const material = {
  id: 'material-1',
  name: 'Blackout',
  parentId: manufacturer.id,
  parent: 'Acme',
  manufacturer: 'Acme',
  thicknessMm: null,
};
const color = {
  id: 'color-1',
  name: 'AB-12',
  parentId: material.id,
  parent: 'Blackout',
  manufacturer: 'Acme',
  thicknessMm: 0.425,
};
beforeEach(() => {
  state.canManage = true;
  state.search = '';
  vi.mocked(listCatalog)
    .mockReset()
    .mockImplementation(async (kind, _search, page) => ({
      items: [
        kind === 'manufacturers'
          ? manufacturer
          : kind === 'materials'
            ? material
            : color,
      ],
      total: 1,
      page,
      pageSize: 25,
    }));
  vi.mocked(saveCatalog).mockReset();
});
function showCatalog() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<CatalogScreen />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
async function openManufacturer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: 'Acme manufacturer' }),
  );
}
it('loads only manufacturers on entry and fetches each branch when opened', async () => {
  showCatalog();
  const user = userEvent.setup();
  const manufacturerToggle = await screen.findByRole('button', {
    name: 'Acme manufacturer',
  });
  expect(manufacturerToggle).toHaveAttribute('aria-expanded', 'false');
  expect(listCatalog).toHaveBeenCalledTimes(1);
  await user.click(manufacturerToggle);
  const materialToggle = await screen.findByRole('button', {
    name: 'Blackout material',
  });
  expect(materialToggle).toHaveAttribute('aria-expanded', 'false');
  expect(listCatalog).toHaveBeenCalledTimes(2);
  await user.click(materialToggle);
  const leaf = await screen.findByText('AB-12');
  const materialBranch = materialToggle.closest('li')!;
  expect(listCatalog).toHaveBeenCalledTimes(3);
  const manufacturerBranch = manufacturerToggle.closest('li')!;
  expect(materialBranch).toContainElement(leaf);
  expect(manufacturerBranch).toContainElement(materialBranch);
  expect(listCatalog).toHaveBeenCalledWith(
    'materials',
    '',
    1,
    expect.any(AbortSignal),
    manufacturer.id,
  );
  expect(listCatalog).toHaveBeenCalledWith(
    'colors',
    '',
    1,
    expect.any(AbortSignal),
    material.id,
  );
});
it('creates a color using the material where Add color was clicked', async () => {
  showCatalog();
  const user = userEvent.setup();
  await openManufacturer(user);
  await user.click(
    await screen.findByRole('button', {
      name: 'Add color to Acme / Blackout',
    }),
  );
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Material: Acme / Blackout')).toBeVisible();
  await user.type(dialog.getByLabelText('Color code'), 'CD-34');
  await user.type(dialog.getByLabelText(/^Thickness \(mm\)/), '0.5');
  await user.click(dialog.getByRole('button', { name: 'Save record' }));
  await waitFor(() =>
    expect(saveCatalog).toHaveBeenCalledWith('colors', undefined, {
      name: 'CD-34',
      parentId: material.id,
      thicknessMm: 0.5,
    }),
  );
});
it('shows rejected values beside the color code and thickness fields', async () => {
  vi.mocked(saveCatalog).mockRejectedValue(
    new ApiError(400, 'Validation failed', undefined, [
      { path: ['code'], message: 'Use letters, digits, and hyphens.' },
      { path: 'thicknessMm', message: 'Too small: expected number to be >0' },
    ]),
  );
  showCatalog();
  const user = userEvent.setup();
  await openManufacturer(user);
  await user.click(
    await screen.findByRole('button', {
      name: 'Add color to Acme / Blackout',
    }),
  );
  const dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByLabelText('Color code'), 'CD 34');
  await user.type(dialog.getByLabelText(/^Thickness \(mm\)/), '0');
  await user.click(dialog.getByRole('button', { name: 'Save record' }));
  const notice = await dialog.findByRole('alert');
  expect(notice).toHaveTextContent('Validation failed');
  expect(notice).not.toHaveTextContent(/code|thickness/i);
  expect(dialog.getByLabelText('Color code')).toHaveAccessibleDescription(
    'Use letters, digits, and hyphens.',
  );
  const thickness = dialog.getByLabelText(/^Thickness \(mm\)/);
  expect(thickness).toHaveAccessibleDescription('Must be greater than 0.');
  await user.type(thickness, '.5');
  expect(thickness).not.toBeInvalid();
});

it('allows employees to browse the hierarchy without management controls', async () => {
  state.canManage = false;
  showCatalog();
  const user = userEvent.setup();
  await openManufacturer(user);
  await user.click(
    await screen.findByRole('button', { name: 'Blackout material' }),
  );
  expect(await screen.findByText('AB-12')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /Add|Edit|Delete/ }),
  ).not.toBeInTheDocument();
});
it('opens the unique manufacturer and material that match a color code', async () => {
  state.search = 'ab-1';
  showCatalog();
  expect(await screen.findByText('AB-12')).toBeVisible();
  for (const [kind, parentId] of [
    ['manufacturers', ''],
    ['materials', manufacturer.id],
    ['colors', material.id],
  ])
    expect(listCatalog).toHaveBeenCalledWith(
      kind,
      'ab-1',
      1,
      expect.any(AbortSignal),
      parentId,
    );
});
it('leaves a material closed when the search found it by name', async () => {
  state.search = 'black';
  showCatalog();
  expect(
    await screen.findByRole('button', { name: 'Blackout material' }),
  ).toHaveAttribute('aria-expanded', 'false');
});

it('loads another page of manufacturers without fetching their materials', async () => {
  const manufacturers = Array.from({ length: 26 }, (_, i) => ({
    ...manufacturer,
    id: `manufacturer-${i}`,
    name: `Supplier ${i + 1}`,
  }));
  vi.mocked(listCatalog).mockImplementation(async (_kind, _search, page) => ({
    items: manufacturers.slice((page - 1) * 25, page * 25),
    total: manufacturers.length,
    page,
    pageSize: 25,
  }));
  showCatalog();
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Load more manufacturers' }),
  );
  expect(
    await screen.findByRole('button', { name: 'Supplier 26 manufacturer' }),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Supplier 1 manufacturer' }),
  ).toBeVisible();
  expect(
    vi.mocked(listCatalog).mock.calls.map(([kind, , page]) => [kind, page]),
  ).toEqual([
    ['manufacturers', 1],
    ['manufacturers', 2],
  ]);
});

it('waits for the new search results before opening any matching branches', async () => {
  state.search = 'ab-12';
  const broad =
    Promise.withResolvers<Awaited<ReturnType<typeof listCatalog>>>();
  vi.mocked(listCatalog).mockImplementation(async (kind, search, page) => {
    if (kind === 'manufacturers' && search === 'ab') return broad.promise;
    return {
      items: [
        kind === 'manufacturers'
          ? manufacturer
          : kind === 'materials'
            ? material
            : color,
      ],
      total: 1,
      page,
      pageSize: 25,
    };
  });
  const { rerender } = showCatalog();
  await screen.findByText('AB-12');

  state.search = 'ab';
  rerender(<CatalogScreen />);
  await waitFor(() =>
    expect(listCatalog).toHaveBeenCalledWith(
      'manufacturers',
      'ab',
      1,
      expect.any(AbortSignal),
      '',
    ),
  );
  expect(
    screen.getByRole('button', { name: 'Acme manufacturer' }),
  ).toHaveAttribute('aria-expanded', 'false');
  broad.resolve({
    items: [
      manufacturer,
      { ...manufacturer, id: 'manufacturer-2', name: 'Contoso' },
    ],
    total: 2,
    page: 1,
    pageSize: 25,
  });
  await screen.findByRole('button', { name: 'Contoso manufacturer' });
  expect(
    vi.mocked(listCatalog).mock.calls.filter(([, search]) => search === 'ab'),
  ).toHaveLength(1);
});

it('waits for a material choice when colors in several materials match', async () => {
  state.search = 'ab-';
  vi.mocked(listCatalog).mockImplementation(async (kind, _search, page) => {
    const items =
      kind === 'materials'
        ? [material, { ...material, id: 'material-2', name: 'Voile' }]
        : [kind === 'manufacturers' ? manufacturer : color];
    return { items, total: items.length, page, pageSize: 25 };
  });
  showCatalog();
  const user = userEvent.setup();
  expect(
    await screen.findByRole('button', { name: 'Voile material' }),
  ).toHaveAttribute('aria-expanded', 'false');
  const toggle = screen.getByRole('button', { name: 'Blackout material' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(listCatalog).toHaveBeenCalledTimes(2);
  await user.click(toggle);
  expect(await screen.findByText('AB-12')).toBeVisible();
  expect(listCatalog).toHaveBeenCalledTimes(3);
});
