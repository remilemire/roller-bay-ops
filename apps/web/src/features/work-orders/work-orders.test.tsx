import { beforeEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  QueryClient,
  QueryClientProvider,
  queryOptions,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';
import {
  updateWorkOrderSchema,
  type WorkOrder,
  type WorkOrderList,
} from '@roller-bay/shared/work-orders';
import { ApiError } from '@/lib/api';
import { calendarDateLabel } from '@/lib/format';
import { order } from '../../../tests/fixtures';
import { OrderDetailScreen } from './order-detail-screen';
import { OrderCreateForm } from './order-create-dialog';
import { OrderReschedule } from './order-reschedule';
import { AllocationWarning } from './allocation-warning';
// Other features' sections of the order, which the route composes.
const sections = {
  history: null,
  production: () => null,
  cancellation: () => null,
};
import { WorkOrdersScreen } from './work-orders-screen';
import {
  createOrder,
  deleteOrder,
  orderDetail,
  orderList,
  orderRange,
  unscheduledOrders,
  updateOrder,
} from './work-orders.api';

const state = vi.hoisted(() => ({
  canManage: true,
  search: '',
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(state.search),
  usePathname: () => '/work-orders',
  useRouter: () => ({ replace: state.replace, push: state.push }),
}));
vi.mock('@/features/auth/auth-boundary', () => ({
  useCanManage: () => state.canManage,
}));
vi.mock('@/lib/calendar-dates', async (original) => ({
  ...(await original<typeof import('@/lib/calendar-dates')>()),
  today: () => '2026-09-28',
}));
vi.mock('./work-orders.api', async (original) => ({
  ...(await original<typeof import('./work-orders.api')>()),
  orderList: vi.fn(),
  orderDetail: vi.fn(),
  orderRange: vi.fn(),
  unscheduledOrders: vi.fn(),
  createOrder: vi.fn(),
  updateOrder: vi.fn(),
  deleteOrder: vi.fn(),
}));
beforeEach(() => {
  Object.assign(state, { canManage: true, search: '' });
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  state.replace.mockReset();
  state.push.mockReset();
  vi.mocked(orderList)
    .mockReset()
    .mockImplementation((filters = {}) =>
      queryOptions({
        queryKey: ['work-orders', 'list', filters],
        queryFn: async () => ({
          items: [order],
          total: 1,
          page: 1,
          pageSize: 25,
        }),
      }),
    );
  vi.mocked(orderDetail)
    .mockReset()
    .mockImplementation((id) =>
      queryOptions({
        queryKey: ['work-orders', id],
        queryFn: async (): Promise<WorkOrder> => ({
          ...order,
        }),
      }),
    );
  // Monday 104790, Friday 104801 and 104820, and one order outside October.
  vi.mocked(orderRange)
    .mockReset()
    .mockImplementation((from, to) =>
      queryOptions({
        queryKey: ['work-orders', 'range', from, to],
        queryFn: async () =>
          (
            [
              order,
              { ...order, id: 'b', orderNumber: '104820', status: 'cut' },
              {
                ...order,
                id: 'c',
                orderNumber: '104790',
                shipDate: '2026-09-28',
              },
              ...['1', '2', '3', '4', '5', '6'].map((n) => ({
                ...order,
                id: `d${n}`,
                orderNumber: `10483${n}`,
                shipDate: '2026-10-13',
              })),
            ] as WorkOrder[]
          ).filter((row) => row.shipDate! >= from && row.shipDate! <= to),
      }),
    );
  // One allocated order is still waiting for a ship date.
  vi.mocked(unscheduledOrders)
    .mockReset()
    .mockImplementation(() =>
      queryOptions({
        queryKey: ['work-orders', 'unscheduled'],
        queryFn: async (): Promise<WorkOrderList> => ({
          items: [
            {
              ...order,
              id: 'w',
              orderNumber: '104850',
              quantity: 5,
              shipDate: null,
              scheduledAt: null,
              status: 'allocated',
            },
          ],
          total: 1,
          page: 1,
          pageSize: 100,
        }),
      }),
    );
  for (const write of [createOrder, updateOrder, deleteOrder])
    vi.mocked(write).mockReset();
});
function show(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

it('formats a ship date as its calendar day in every timezone', () => {
  // Midnight UTC is still Thursday evening west of Greenwich.
  expect(calendarDateLabel('2026-10-02')).toBe('Fri, Oct 2, 2026');
});

it('creates an order from its number and blind count, only when asked', async () => {
  vi.mocked(createOrder).mockResolvedValue({
    ...order,
    id: 'made',
    orderNumber: '104950',
  });
  const onCreated = vi.fn();
  show(<OrderCreateForm onCreated={onCreated} />);
  const user = userEvent.setup();
  const create = screen.getByRole('button', { name: 'Add order' });
  await user.type(screen.getByLabelText(/Order number/), '10-49x5');
  expect(screen.getByLabelText(/Order number/)).toHaveValue('10495');
  expect(create).toBeDisabled();
  await user.type(screen.getByLabelText(/Order number/), '0');
  // Both the number and the count are required.
  expect(create).toBeDisabled();
  await user.type(screen.getByLabelText(/Blinds/), '1x2');
  expect(screen.getByLabelText(/Blinds/)).toHaveValue('12');
  await user.type(screen.getByLabelText('Note'), ' Rush ');
  // Typing creates nothing.
  expect(createOrder).not.toHaveBeenCalled();
  await user.click(create);
  expect(createOrder).toHaveBeenCalledWith({
    orderNumber: '104950',
    quantity: 12,
    note: ' Rush ',
    backOrder: null,
    shipDate: null,
  });
  await waitFor(() =>
    expect(onCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'made' }),
    ),
  );
});

it('leaves the note to admins when adding an order', async () => {
  state.canManage = false;
  vi.mocked(createOrder).mockResolvedValue(order);
  show(<OrderCreateForm onCreated={vi.fn()} />);
  const user = userEvent.setup();
  expect(screen.queryByLabelText('Note')).toBeNull();
  expect(screen.queryByLabelText('Back order')).toBeNull();
  await user.type(screen.getByLabelText(/Order number/), '104950');
  await user.type(screen.getByLabelText(/Blinds/), '3');
  await user.click(screen.getByRole('button', { name: 'Add order' }));
  expect(createOrder).toHaveBeenCalledWith({
    orderNumber: '104950',
    quantity: 3,
    note: null,
    backOrder: null,
    shipDate: null,
  });
});

it('adds an order from the schedule without leaving it or allocating', async () => {
  vi.mocked(createOrder).mockResolvedValue({ ...order, id: 'made' });
  state.search = 'view=list';
  show(<WorkOrdersScreen />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'New order' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Add order' }));
  await user.type(dialog.getByLabelText(/Order number/), '104950');
  await user.type(dialog.getByLabelText(/Blinds/), '4');
  await user.click(dialog.getByRole('button', { name: 'Add order' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(createOrder).toHaveBeenCalledOnce();
  expect(state.push).not.toHaveBeenCalled();
  expect(state.replace).not.toHaveBeenCalled();
});

it.each(['list', 'week'])(
  'prefills a new order from the %s search and allows editing',
  async (view) => {
    state.search = `view=${view}&search=004950`;
    show(<WorkOrdersScreen />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New order' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add order' }));
    const number = dialog.getByLabelText(/Order number/);
    expect(number).toHaveValue('004950');
    await user.clear(number);
    await user.type(number, '104951');
    expect(number).toHaveValue('104951');
    expect(createOrder).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'New order' }));
    expect(screen.getByLabelText(/Order number/)).toHaveValue('004950');
  },
);

it.each([
  ['list', '', ''],
  ['week', '', ''],
  ['list', '004', '004'],
  ['week', '004', '004'],
  ['month', '004950', ''],
])(
  'starts a new order in %s with search "%s" as "%s"',
  async (view, search, expected) => {
    state.search = `view=${view}&search=${search}`;
    show(<WorkOrdersScreen />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New order' }));
    expect(screen.getByLabelText(/Order number/)).toHaveValue(expected);
  },
);

it('says where an order is when its number is already taken', async () => {
  const taken = new ApiError(
    409,
    'A work order with this number already exists.',
    undefined,
    [
      {
        code: 'order_already_exists',
        path: ['orderNumber'],
        message: 'Already exists.',
      },
    ],
  );
  vi.mocked(createOrder).mockRejectedValue(taken);
  const onCreated = vi.fn();
  show(<OrderCreateForm onCreated={onCreated} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Order number/), '104801');
  await user.type(screen.getByLabelText(/Blinds/), '2');
  await user.click(screen.getByRole('button', { name: 'Add order' }));
  // The refusal names no order, so the one it means is read by its number.
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Order 104801 already exists.',
  );
  expect(orderList).toHaveBeenLastCalledWith({ search: '104801', pageSize: 1 });
  expect(screen.getByRole('link', { name: 'Open the order' })).toHaveAttribute(
    'href',
    `/work-orders/${order.id}`,
  );
  // One that still needs fabric is a click from being planned.
  vi.mocked(orderList).mockImplementation((filters = {}) =>
    queryOptions({
      queryKey: ['work-orders', 'list', filters],
      queryFn: async (): Promise<WorkOrderList> => ({
        items: [{ ...order, status: 'new', allocatedAt: null }],
        total: 1,
        page: 1,
        pageSize: 1,
      }),
    }),
  );
  await user.click(screen.getByRole('button', { name: 'Add order' }));
  expect(
    await screen.findByRole('link', { name: 'Allocate it' }),
  ).toHaveAttribute('href', `/allocations/new?workOrder=${order.id}`);
  expect(onCreated).not.toHaveBeenCalled();
});

it('opens the list on unshipped orders and keeps the filter in the URL', async () => {
  state.search = 'view=list&status=bogus';
  show(<WorkOrdersScreen />);
  const user = userEvent.setup();
  const row = (await screen.findByText('104801')).closest('tr')!;
  expect(row).toHaveTextContent('Fri, Oct 2, 2026');
  expect(row).toHaveTextContent('scheduled');
  expect(row).toHaveTextContent('Rush');
  expect(within(row).getByRole('cell', { name: '1' })).toBeInTheDocument();
  expect(within(row).getByRole('link', { name: '104801' })).toHaveAttribute(
    'href',
    `/work-orders/${order.id}`,
  );
  expect(orderList).toHaveBeenLastCalledWith({
    search: '',
    page: 1,
    status: 'open',
  });
  await user.click(screen.getByRole('button', { name: 'Shipped' }));
  expect(state.replace).toHaveBeenLastCalledWith(
    '/work-orders?view=list&status=shipped',
    { scroll: false },
  );
  // The two work queues: orders needing fabric, then orders needing a date.
  for (const [name, status] of [
    ['To allocate', 'new'],
    ['To schedule', 'unscheduled'],
  ]) {
    await user.click(screen.getByRole('button', { name }));
    expect(state.replace).toHaveBeenLastCalledWith(
      `/work-orders?view=list&status=${status}`,
      { scroll: false },
    );
  }
  // Even the default is named, since a bare URL reopens the last tab.
  await user.click(screen.getByRole('button', { name: 'Open' }));
  expect(state.replace).toHaveBeenLastCalledWith(
    '/work-orders?view=list&status=open',
    { scroll: false },
  );
});

it('asks the API for every order on the All orders tab', async () => {
  state.search = 'view=list&status=all&search=1048&page=2';
  show(<WorkOrdersScreen />);
  await screen.findByText('104801');
  expect(orderList).toHaveBeenLastCalledWith({
    search: '1048',
    page: 2,
    status: '',
  });
});

it('hides schedule writes from employees who cannot manage', async () => {
  state.canManage = false;
  state.search = 'view=list';
  show(<WorkOrdersScreen />);
  await screen.findByText('104801');
  expect(screen.queryByRole('button', { name: /Mark order/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /chedule order/ })).toBeNull();
  // Adding an order and planning its fabric are open to everyone.
  expect(screen.getByRole('button', { name: 'New order' })).toBeInTheDocument();
});

it('sends an order with no allocation to be planned, whoever is signed in', async () => {
  state.canManage = false;
  state.search = 'view=list';
  const unallocated: WorkOrder = {
    ...order,
    id: 'n',
    orderNumber: '104877',
    status: 'new',
    allocatedAt: null,
    shipDate: null,
    scheduledAt: null,
  };
  vi.mocked(orderList).mockImplementation((filters = {}) =>
    queryOptions({
      queryKey: ['work-orders', 'list', filters],
      queryFn: async () => ({
        items: [order, unallocated],
        total: 2,
        page: 1,
        pageSize: 25,
      }),
    }),
  );
  vi.mocked(orderDetail).mockImplementation((id) =>
    queryOptions({
      queryKey: ['work-orders', id],
      queryFn: async (): Promise<WorkOrder> => ({
        ...unallocated,
      }),
    }),
  );
  show(<WorkOrdersScreen />);
  expect(
    await screen.findByRole('link', { name: 'Allocate order 104877' }),
  ).toHaveAttribute('href', '/allocations/new?workOrder=n');
  // An allocated order has its plan already.
  expect(
    screen.queryByRole('link', { name: 'Allocate order 104801' }),
  ).toBeNull();
  cleanup();
  show(<OrderDetailScreen id="n" {...sections} />);
  expect(await screen.findByRole('link', { name: 'Allocate' })).toHaveAttribute(
    'href',
    '/allocations/new?workOrder=n',
  );
});

it('edits the note and unschedules an order with the revision it shows', async () => {
  vi.mocked(updateOrder).mockResolvedValue(order);
  vi.mocked(deleteOrder).mockResolvedValue(undefined);
  show(<OrderDetailScreen id={order.id} {...sections} />);
  const user = userEvent.setup();
  expect(
    await screen.findByRole('heading', { name: '104801' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Ships Fri, Oct 2, 2026')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View allocation' })).toHaveAttribute(
    'href',
    '/allocations?state=all&search=104801',
  );

  // The blind count and note are edited where they are shown; the count is
  // fixed while the order has an allocation.
  expect(screen.queryByRole('button', { name: 'Edit blinds' })).toBeNull();
  expect(
    screen.getByText("Can't be changed while the order has an allocation."),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Edit note' }));
  await user.clear(screen.getByLabelText('Note'));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(updateOrder).toHaveBeenLastCalledWith(order.id, {
      expectedRevision: 3,
      note: '',
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('textbox', { name: 'Note' })).toBeNull(),
  );

  // An allocated order can be taken off the schedule without touching the rest.
  await user.click(screen.getByRole('button', { name: 'Reschedule' }));
  await user.click(
    within(screen.getByRole('dialog', { name: /Reschedule order/ })).getByRole(
      'button',
      { name: 'Unschedule' },
    ),
  );
  await waitFor(() =>
    expect(updateOrder).toHaveBeenLastCalledWith(order.id, {
      expectedRevision: 3,
      shipDate: null,
    }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Cancel work order' }),
  ).toBeInTheDocument();
});

it("edits an unallocated order's blind count in place, keeping the revision it started from", async () => {
  let revision = 3;
  vi.mocked(orderDetail).mockImplementation((id) =>
    queryOptions({
      queryKey: ['work-orders', id],
      queryFn: async (): Promise<WorkOrder> => ({
        ...order,
        allocatedAt: null,
        revision,
      }),
    }),
  );
  vi.mocked(updateOrder).mockRejectedValueOnce(
    new ApiError(409, 'Order changed; refresh before saving.'),
  );
  show(<OrderDetailScreen id={order.id} {...sections} />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Edit blinds' }));
  const blinds = screen.getByLabelText('Blinds');
  await user.clear(blinds);
  await user.type(blinds, '0');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(blinds).toHaveAccessibleDescription(
    'Enter a whole number from 1 to 10,000.',
  );
  expect(updateOrder).not.toHaveBeenCalled();
  // Escape leaves the edit without saving.
  await user.keyboard('{Escape}');
  expect(screen.queryByLabelText('Blinds')).toBeNull();
  expect(screen.getByRole('button', { name: 'Edit blinds' })).toHaveFocus();

  await user.click(screen.getByRole('button', { name: 'Edit blinds' }));
  await user.clear(screen.getByLabelText('Blinds'));
  await user.type(screen.getByLabelText('Blinds'), '1x2');
  revision = 4;
  await user.click(screen.getByRole('button', { name: 'Save' }));
  // A stale save keeps what was typed.
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Order changed; refresh before saving.',
  );
  expect(screen.getByLabelText('Blinds')).toHaveValue('12');
  expect(updateOrder).toHaveBeenLastCalledWith(order.id, {
    expectedRevision: 3,
    quantity: 12,
  });
});

it('keeps a refused delete in its dialog', async () => {
  vi.mocked(orderDetail).mockImplementation((id) =>
    queryOptions({
      queryKey: ['work-orders', id],
      queryFn: async (): Promise<WorkOrder> => ({
        ...order,
        allocatedAt: null,
        shipDate: null,
        scheduledAt: null,
        status: 'new' as const,
      }),
    }),
  );
  vi.mocked(deleteOrder).mockRejectedValue(
    new ApiError(
      409,
      'This order has an allocation. Cancel it before deleting the order.',
    ),
  );
  show(<OrderDetailScreen id={order.id} {...sections} />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Delete' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'This order has an allocation. Cancel it before deleting the order.',
  );
  expect(state.push).not.toHaveBeenCalled();
});

it('shows employees the order without its admin actions', async () => {
  state.canManage = false;
  show(<OrderDetailScreen id={order.id} {...sections} />);
  await screen.findByRole('heading', { name: '104801' });
  for (const name of ['Edit', 'Mark shipped', 'Delete'])
    expect(screen.queryByRole('button', { name })).toBeNull();
});

it('reschedules an order from its row with the calendar already open', async () => {
  state.search = 'view=list';
  vi.mocked(updateOrder).mockResolvedValue(order);
  show(<WorkOrdersScreen />);
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Reschedule order 104801' }),
  );
  const dialog = within(
    screen.getByRole('dialog', { name: /Reschedule order/ }),
  );
  const save = dialog.getByRole('button', { name: 'Reschedule' });
  // Nothing to save until the date changes.
  expect(save).toBeDisabled();
  await user.click(dialog.getByRole('button', { name: 'Tue, Oct 6, 2026' }));
  await user.click(save);
  await waitFor(() =>
    expect(updateOrder).toHaveBeenLastCalledWith(order.id, {
      expectedRevision: 3,
      shipDate: '2026-10-06',
    }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

const backOrder = { purchaseOrderNumbers: ['43142', '43150'] };
const unallocated: WorkOrder = {
  ...order,
  allocatedAt: null,
  shipDate: null,
  scheduledAt: null,
  status: 'new',
  backOrder: null,
};

it('schedules an order without fabric as a back order on its purchase orders', async () => {
  vi.mocked(updateOrder).mockResolvedValue(order);
  const close = vi.fn();
  show(<OrderReschedule order={unallocated} close={close} />);
  const user = userEvent.setup();
  const dialog = within(
    screen.getByRole('dialog', { name: 'Schedule order 104801' }),
  );
  await user.type(dialog.getByLabelText('PO numbers'), '4314243150');
  expect(
    dialog.getByRole('button', { name: 'Remove PO 43150' }),
  ).toBeInTheDocument();
  await user.click(dialog.getByLabelText('Ship date'));
  await user.click(dialog.getByRole('button', { name: 'Fri, Oct 2, 2026' }));
  await user.click(dialog.getByRole('button', { name: 'Schedule' }));
  await waitFor(() =>
    expect(updateOrder).toHaveBeenLastCalledWith(order.id, {
      expectedRevision: 3,
      shipDate: '2026-10-02',
      backOrder,
    }),
  );
  await waitFor(() => expect(close).toHaveBeenCalled());
});

it('shows a refused purchase order beside the numbers', async () => {
  // As the real request does, the contract refuses before anything is sent.
  vi.mocked(updateOrder).mockImplementation(async (_, body) => {
    updateWorkOrderSchema.parse(body);
    return order;
  });
  show(<OrderReschedule order={unallocated} close={vi.fn()} />);
  const user = userEvent.setup();
  const dialog = within(screen.getByRole('dialog'));
  const numbers = dialog.getByLabelText('PO numbers');
  await user.type(numbers, '43142 4314');
  await user.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(numbers).toHaveAccessibleDescription('Must be 5 digits.'),
  );
});

it('adds an order with a back order and ship date for admins', async () => {
  vi.mocked(createOrder).mockResolvedValue(order);
  show(<OrderCreateForm onCreated={vi.fn()} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Order number/), '104950');
  await user.type(screen.getByLabelText(/Blinds/), '3');
  // The back order's fields show once it is chosen.
  expect(screen.queryByLabelText('PO numbers')).toBeNull();
  expect(screen.queryByLabelText('Ship date')).toBeNull();
  await user.click(screen.getByLabelText('Back order'));
  expect(screen.getByLabelText('PO numbers')).toHaveAttribute(
    'aria-required',
    'true',
  );
  await user.type(screen.getByLabelText('PO numbers'), '43142,43150');
  await user.click(screen.getByLabelText('Ship date'));
  await user.click(screen.getByRole('button', { name: 'Fri, Oct 2, 2026' }));
  await user.click(screen.getByRole('button', { name: 'Add order' }));
  expect(createOrder).toHaveBeenCalledWith({
    orderNumber: '104950',
    quantity: 3,
    note: '',
    backOrder,
    shipDate: '2026-10-02',
  });
});

it('names the purchase orders a back order still waits on, until it is allocated', () => {
  const waiting = { ...backOrder, awaitingPurchaseOrderNumbers: ['43150'] };
  const { rerender } = render(
    <AllocationWarning
      order={{ ...unallocated, backOrder: waiting, shipDate: '2026-10-02' }}
    />,
  );
  expect(
    screen.getByText('Back order · awaiting PO 43150'),
  ).toBeInTheDocument();
  rerender(
    <AllocationWarning
      order={{
        ...unallocated,
        backOrder: { ...backOrder, awaitingPurchaseOrderNumbers: [] },
      }}
    />,
  );
  expect(
    screen.getByText('Back order · received, ready to allocate'),
  ).toBeInTheDocument();
  rerender(
    <AllocationWarning order={{ ...unallocated, shipDate: '2026-10-02' }} />,
  );
  expect(screen.getByText('Needs fabric allocation')).toBeInTheDocument();
  rerender(<AllocationWarning order={{ ...order, backOrder: waiting }} />);
  expect(screen.queryByText(/Back order|Needs fabric/)).toBeNull();
});

it('opens on the list, then on whichever view and status were last shown', async () => {
  show(<WorkOrdersScreen />);
  expect(
    await screen.findByRole('group', { name: 'Order status' }),
  ).toBeInTheDocument();
  expect(orderList).toHaveBeenLastCalledWith({
    search: '',
    page: 1,
    status: 'open',
  });
  // A bare URL gains the view and filter it shows, so a copied link means them.
  const shown = new URLSearchParams(window.location.search);
  expect([shown.get('view'), shown.get('status')]).toEqual(['list', 'open']);
  cleanup();

  state.search = 'view=list&status=new';
  show(<WorkOrdersScreen />);
  await screen.findByText('104801');
  cleanup();
  state.search = 'view=month';
  show(<WorkOrdersScreen />);
  cleanup();
  state.search = 'month=2026-10';
  show(<WorkOrdersScreen />);
  expect(
    await screen.findByRole('grid', { name: 'October 2026' }),
  ).toBeInTheDocument();
  cleanup();
  state.search = 'view=list';
  show(<WorkOrdersScreen />);
  await screen.findByText('104801');
  expect(orderList).toHaveBeenLastCalledWith({
    search: '',
    page: 1,
    status: 'new',
  });
});

it('groups the working week by day with totals', async () => {
  state.search = 'view=week';
  show(<WorkOrdersScreen />);
  const user = userEvent.setup();
  // Today is Monday 28 September, so this is the week on show.
  expect(
    await screen.findByRole('heading', { name: 'Sep 28 – Oct 2, 2026' }),
  ).toBeInTheDocument();
  expect(orderRange).toHaveBeenLastCalledWith('2026-09-28', '2026-10-02');
  expect(
    await screen.findByText('3 orders · 3 blinds · 2 scheduled · 1 cut'),
  ).toBeInTheDocument();
  const friday = within(
    screen.getByRole('region', { name: 'Fri, Oct 2, 2026' }),
  );
  // Each day's totals sit in its footer.
  expect(
    screen.getByRole('region', { name: 'Fri, Oct 2, 2026' }),
  ).toHaveTextContent(/Fri\s*Oct 2.*2 orders\s*2 blinds$/);
  expect(friday.getAllByRole('link').map((link) => link.textContent)).toEqual([
    '104801',
    '104820',
  ]);
  // Allocated orders with no date wait in a tray above the days, outside the
  // week's totals, to be dragged onto one.
  const tray = within(screen.getByRole('region', { name: 'To schedule' }));
  expect(tray.getByText('1 order · 5 blinds')).toBeInTheDocument();
  expect(tray.getByRole('link', { name: '104850' })).toHaveAttribute(
    'href',
    '/work-orders/w',
  );
  expect(
    tray.getByRole('button', { name: 'Move order 104850 to a day' }),
  ).toBeInTheDocument();
  // An order reaches a day by being scheduled, never by being added to it.
  const tuesday = screen.getByRole('region', { name: 'Tue, Sep 29, 2026' });
  expect(tuesday).toHaveTextContent(/No orders\s*0 orders\s*0 blinds$/);
  expect(screen.queryByRole('button', { name: /Add order on/ })).toBeNull();

  await user.click(screen.getByRole('button', { name: 'Next week' }));
  expect(state.replace).toHaveBeenLastCalledWith(
    '/work-orders?view=week&week=2026-10-05',
    { scroll: false },
  );

  await user.click(screen.getByRole('button', { name: 'List' }));
  expect(state.replace).toHaveBeenLastCalledWith('/work-orders?view=list', {
    scroll: false,
    transitionTypes: ['workspace-navigation'],
  });
});

it('finds an order on the week board: marks it there, and says where its other matches are', async () => {
  state.search = 'view=week&search=10482';
  const nextWeek: WorkOrder = {
    ...order,
    id: 'x',
    orderNumber: '104825',
    shipDate: '2026-10-13',
  };
  const unallocated: WorkOrder = {
    ...order,
    id: 'y',
    orderNumber: '104826',
    status: 'new',
    allocatedAt: null,
    shipDate: null,
    scheduledAt: null,
  };
  vi.mocked(orderList).mockImplementation((filters = {}) =>
    queryOptions({
      queryKey: ['work-orders', 'list', filters],
      queryFn: async (): Promise<WorkOrderList> => ({
        // The first is on this week already.
        items: [
          { ...order, id: 'b', orderNumber: '104820' },
          nextWeek,
          unallocated,
        ],
        total: 3,
        page: 1,
        pageSize: 6,
      }),
    }),
  );
  show(<WorkOrdersScreen />);
  const card = async (number: string) =>
    (await screen.findByRole('link', { name: number })).closest('.order-card');
  // Every order stays where it is, so the days' totals still mean the day.
  expect(await card('104820')).toHaveClass('is-match');
  expect(await card('104801')).toHaveClass('is-dim');
  // The tray, which can hold a hundred orders, is searched by the API.
  expect(unscheduledOrders).toHaveBeenLastCalledWith('10482');
  expect(
    await screen.findByText('1 order marked on this page.'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: '104825 · Tue, Oct 13, 2026' }),
  ).toHaveAttribute(
    'href',
    '/work-orders?view=week&week=2026-10-13&search=10482',
  );
  expect(
    screen.getByRole('link', { name: '104826 · to allocate' }),
  ).toHaveAttribute('href', '/allocations/new?workOrder=y');

  const user = userEvent.setup();
  const box = screen.getByRole('searchbox', { name: 'Find order number…' });
  await user.clear(box);
  await user.type(box, ' 1048011{Enter}');
  // The API caps the search at an order number's six characters.
  expect(state.replace).toHaveBeenLastCalledWith(
    '/work-orders?view=week&search=104801',
    { scroll: false },
  );
});

it('shows any day of a week as that week, and employees a read-only board', async () => {
  state.canManage = false;
  state.search = 'view=week&week=2026-10-14';
  show(<WorkOrdersScreen />);
  expect(
    await screen.findByRole('heading', { name: 'Oct 12 – Oct 16, 2026' }),
  ).toBeInTheDocument();
  await screen.findByText('6 orders · 6 blinds · 6 scheduled');
  expect(screen.queryByRole('button', { name: /Add order/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Move order/ })).toBeNull();
  expect(
    within(screen.getByRole('region', { name: 'Mon, Oct 12, 2026' })).getByText(
      'No orders',
    ),
  ).toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole('button', { name: 'Today' }));
  expect(state.replace).toHaveBeenLastCalledWith('/work-orders?view=week', {
    scroll: false,
  });
});

it('lays the month out Monday to Friday', async () => {
  state.search = 'view=month&month=2026-10';
  show(<WorkOrdersScreen />);
  const user = userEvent.setup();
  expect(
    await screen.findByRole('heading', { name: 'October 2026' }),
  ).toBeInTheDocument();
  // The grid runs from the Monday before the 1st to the Friday after the 31st.
  expect(orderRange).toHaveBeenLastCalledWith('2026-09-28', '2026-10-30');
  // September's order shows in its edge day but is not an October order.
  expect(
    await screen.findByText('8 orders · 8 blinds · 7 scheduled · 1 cut'),
  ).toBeInTheDocument();
  expect(
    within(
      screen.getByRole('gridcell', { name: 'Mon, Sep 28, 2026' }),
    ).getByRole('link'),
  ).toHaveTextContent('104790');
  const busy = within(
    screen.getByRole('gridcell', { name: 'Tue, Oct 13, 2026' }),
  );
  expect(busy.getByText('6 orders · 6 blinds')).toBeInTheDocument();
  expect(busy.getByRole('link', { name: '+2 more' })).toHaveAttribute(
    'href',
    '/work-orders?view=week&week=2026-10-13',
  );
  expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  );
  expect(screen.queryByRole('button', { name: /Add order on/ })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Today' }));
  expect(state.replace).toHaveBeenLastCalledWith('/work-orders?view=month', {
    scroll: false,
  });
  await user.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(state.replace).toHaveBeenLastCalledWith(
    '/work-orders?view=month&month=2026-09',
    { scroll: false },
  );
});
