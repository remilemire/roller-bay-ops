import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ids, stock, user } from '../../../tests/fixtures';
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
vi.mock('@/features/locations', () => ({
  locationsKey: ['locations'],
  lookupLocations: async () => ({
    items: [{ id: ids.location, label: 'Warehouse' }],
    total: 1,
  }),
}));

afterEach(() => {
  Reflect.deleteProperty(HTMLTableRowElement.prototype, 'scrollIntoView');
  localStorage.clear();
});

it.each([
  ['state=on-hand&search=C1', 1, 'state=on-hand&search=C1'],
  ['state=on-hand', 2, '?state=on-hand&page=2'],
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
      const params = new URL(String(input), location.href).searchParams;
      const page = Number(params.get('page') ?? 1);
      const hidden = params.get('isConsumed') === 'true';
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
      await screen.findByRole('option', { name: 'Warehouse' }),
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
