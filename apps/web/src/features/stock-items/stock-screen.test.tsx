import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ids, stock, user, timestamp } from '../../../tests/fixtures';
import { StockScreen } from './stock-screen';

const route = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(route.search),
  usePathname: () => '/stock-items',
  useRouter: () => ({
    replace(url: string) {
      route.search = new URL(url, location.href).search;
    },
  }),
}));
vi.mock('@/features/auth/auth-boundary', () => ({
  useCurrentUser: () => user,
  useCanManage: () => true,
}));
vi.mock('@/features/fabric-catalog', () => ({
  catalogKey: ['catalog'],
  lookupColors: async () => ({
    items: [{ id: ids.color, label: 'C1-000' }],
    total: 1,
  }),
}));
const zone = {
  id: ids.zone,
  name: 'Warehouse',
  sortOrder: 0,
  createdAt: timestamp,
  updatedAt: timestamp,
};
const section = {
  ...zone,
  id: ids.section,
  zoneId: zone.id,
  zoneName: zone.name,
  label: 'A',
};
const level = {
  ...section,
  id: ids.location,
  sectionId: section.id,
  sectionLabel: section.label,
  label: '2',
};

afterEach(() => {
  Reflect.deleteProperty(HTMLTableRowElement.prototype, 'scrollIntoView');
  localStorage.clear();
});

it.each([
  ['state=on-hand&search=C1', 1, 'state=on-hand&search=C1'],
  ['state=on-hand', 2, '?state=on-hand&page=2'],
  [
    'state=on-hand&locationId=' + ids.user,
    1,
    '?state=on-hand&search=' + stock.id,
  ],
  [
    'state=consumed&search=other&page=2',
    1,
    '?state=on-hand&search=' + stock.id,
  ],
])(
  'reveals only the newly saved row from %s',
  async (start, target, destination) => {
    route.search = start;
    const scroll = vi.fn();
    HTMLTableRowElement.prototype.scrollIntoView = scroll;
    const other = { ...stock, id: ids.item };
    let saved = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (init?.method === 'POST') {
        saved = true;
        return Response.json(stock, { status: 201 });
      }
      const url = new URL(String(input), location.href);
      if (url.pathname.endsWith('/locations'))
        return Response.json({
          items: [level],
          page: 1,
          pageSize: 25,
          total: 1,
        });
      if (url.pathname.endsWith('/locations/' + ids.user))
        return Response.json({ ...level, id: ids.user, label: '3' });
      const params = url.searchParams;
      const page = Number(params.get('page') ?? 1);
      const hidden =
        params.get('isConsumed') === 'true' ||
        params.get('locationId') === ids.user;
      const items = hidden
        ? []
        : saved && page === target
          ? [other, stock]
          : [other];
      return Response.json({
        items,
        page,
        pageSize: 25,
        total: hidden ? 0 : (target - 1) * 25 + items.length,
      });
    });
    const operator = userEvent.setup();
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30000, retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <StockScreen />
      </QueryClientProvider>,
    );
    await operator.click(
      screen.getByRole('button', { name: 'Add opening stock' }),
    );
    await operator.click(
      screen.getByRole('combobox', { name: 'Fabric color' }),
    );
    await operator.click(await screen.findByRole('option', { name: 'C1-000' }));
    await operator.selectOptions(screen.getByLabelText('Stock type'), 'new');
    await operator.type(screen.getByLabelText('Width (in)'), '118');
    await operator.type(screen.getByLabelText('Initial length (yd)'), '60');
    await operator.click(screen.getByRole('combobox', { name: 'Location' }));
    await operator.click(
      await screen.findByRole('option', { name: 'Warehouse / A / 2' }),
    );
    await operator.click(
      screen.getByRole('button', { name: 'Save stock item' }),
    );
    await waitFor(() => expect(scroll).toHaveBeenCalledOnce());
    expect(route.search).toBe(destination);
    const link = screen.getByRole('link', { name: /33333333/ });
    expect(link).toHaveFocus();
    expect(scroll.mock.contexts[0]).toBe(link.closest('tr'));
    expect(link.closest('tr')).toHaveClass('stock-added');
    expect(screen.getByRole('row', { name: /DDDDDDDD/ })).not.toHaveClass(
      'stock-added',
    );
  },
);

it.each([
  ['Zone', '/locations/zones', zone, 'zoneId', 'Warehouse'],
  ['Section', '/locations/sections', section, 'sectionId', 'Warehouse / A'],
  ['Level', '/locations', level, 'locationId', 'Warehouse / A / 2'],
] as const)(
  'filters by %s, keeps the search and status, and resets pagination',
  async (label, endpoint, record, key, address) => {
    route.search = 'state=remnant&search=C1&page=3';
    const requests: URLSearchParams[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input), location.href);
      if (url.pathname.endsWith('/stock-items')) {
        requests.push(url.searchParams);
        return Response.json({ items: [], page: 1, pageSize: 25, total: 0 });
      }
      if (url.pathname.endsWith(endpoint + '/' + record.id))
        return Response.json(record);
      const items = url.pathname.endsWith(endpoint) ? [record] : [];
      return Response.json({
        items,
        page: 1,
        pageSize: 25,
        total: items.length,
      });
    });
    const operator = userEvent.setup();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const view = () => (
      <QueryClientProvider client={client}>
        <StockScreen />
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    await operator.click(
      screen.getByRole('button', { name: /Filter by location/ }),
    );
    await operator.click(screen.getByRole('button', { name: label }));
    await operator.click(screen.getByRole('combobox', { name: label }));
    await operator.click(await screen.findByRole('option', { name: address }));
    rerender(view());
    expect(
      await screen.findByRole('button', {
        name: 'Filter by location, ' + address,
      }),
    ).toBeVisible();
    expect(Object.fromEntries(requests.at(-1)!)).toMatchObject({
      search: 'C1',
      isRemnant: 'true',
      page: '1',
      [key]: record.id,
    });
    await operator.click(
      screen.getByRole('button', { name: 'Clear location filter' }),
    );
    rerender(view());
    expect(route.search).toBe('?state=remnant&search=C1');
    expect(requests.at(-1)!.has(key)).toBe(false);
  },
);
