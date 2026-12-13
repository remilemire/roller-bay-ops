import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { AuditChange } from '@roller-bay/shared/audit';
import type { Recut } from '@roller-bay/shared/production';
import { stock, ids, user, timestamp } from '../../../tests/fixtures';
import { History } from './history';
import { defaultMeasurementUnits } from '@roller-bay/shared/users';
vi.mock('@/features/auth/auth-boundary', () => ({
  useCurrentUser: () => ({
    ...user,
    measurementUnits: defaultMeasurementUnits,
  }),
  useCanManage: () => true,
}));
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function TestProvider({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}
beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());
it('shows audit actor, reason and before/after measurements without private profile fields', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      response({
        items: [
          {
            id: ids.receipt,
            actorId: user.id,
            actorName: 'Warehouse admin',
            createdAt: timestamp,
            action: 'stock.corrected',
            reason: 'Measured on the cutting table',
            changes: [
              {
                recordType: 'stock-items',
                recordId: stock.id,
                before: { type: 'stock-items', value: stock },
                after: {
                  type: 'stock-items',
                  value: { ...stock, widthMm: 2032, revision: 2 },
                },
              },
            ],
          },
        ],
        total: 1,
        page: 1,
        pageSize: 25,
      }),
    ),
  );
  render(<History type="stock-items" id={stock.id} />, { wrapper: wrapper() });
  const summary = await screen.findByText(/Warehouse admin/);
  await userEvent.click(summary);
  expect(screen.getByText('Measured on the cutting table')).toBeVisible();
  expect(screen.getByText('80 in')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Before' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'After' })).toBeVisible();
});

const recut: Recut = {
  id: ids.line,
  workOrderId: ids.order,
  requirementId: ids.requirement,
  reason: 'Damaged hem',
  quantity: 2,
  fabricColorCode: 'LINEN',
  widthMm: 609.6,
  lengthMm: 1219.2,
  stage: 'cutting',
  allocationId: ids.allocation,
  revision: 2,
  needsAssembly: true,
};

async function openOrderEvent(
  action: string,
  changes: AuditChange[],
  reason: string | null = null,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      response({
        items: [
          {
            id: ids.receipt,
            actorId: user.id,
            actorName: user.name,
            createdAt: timestamp,
            action,
            changes,
            reason,
          },
        ],
        total: 1,
        page: 1,
        pageSize: 25,
      }),
    ),
  );
  render(<History type="work-orders" id={ids.order} />, { wrapper: wrapper() });
  await userEvent.click(await screen.findByText(new RegExp(user.name)));
}

it('shows the request reason once and keeps the original snapshot accessible', async () => {
  await openOrderEvent(
    'recut.requested',
    [
      {
        recordType: 'recuts',
        recordId: recut.id,
        before: null,
        after: {
          type: 'recuts',
          value: { ...recut, stage: 'requested', allocationId: null },
        },
      },
    ],
    recut.reason,
  );
  expect(screen.getByTitle(recut.id)).toBeVisible();
  expect(screen.queryByText('Reason:')).toBeNull();
  expect(screen.getByText('Awaiting fabric')).not.toBeVisible();
  await userEvent.click(screen.getByText('Recut summary'));
  const recuts = screen.getByRole('list', { name: 'Recuts' });
  expect(within(recuts).getByText(recut.reason)).toBeVisible();
  expect(screen.getByText('Awaiting fabric')).toBeVisible();
  expect(screen.queryByRole('link')).toBeNull();
});

it('shows each recut in a shared assignment with one status and allocation link', async () => {
  const requests = [
    recut,
    {
      ...recut,
      id: ids.item,
      quantity: 1,
      reason: 'Ink stain',
      widthMm: 812.8,
    },
  ];
  await openOrderEvent(
    'recut.assigned',
    requests.map((request) => ({
      recordType: 'recuts',
      recordId: request.id,
      before: {
        type: 'recuts',
        value: {
          ...request,
          stage: 'requested',
          allocationId: null,
          revision: 1,
        },
      },
      after: { type: 'recuts', value: request },
    })),
  );
  expect(screen.getByText(/Recuts assigned to fabric/)).toBeVisible();
  expect(screen.getAllByRole('heading', { name: 'Before' })).toHaveLength(2);
  const after = screen.getAllByRole('heading', { name: 'After' });
  expect(after).toHaveLength(2);
  expect(screen.getAllByText('48 in')).toHaveLength(4);
  const summary = screen.getByText('Recut summary');
  expect(after[1]!.compareDocumentPosition(summary)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const allocation = screen.getByRole('link', { name: 'View allocation' });
  expect(allocation).not.toBeVisible();
  await userEvent.click(summary);
  expect(allocation).toBeVisible();
  const list = screen.getByRole('list', { name: 'Recuts' });
  const items = within(list).getAllByRole('listitem');
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent('2 × LINEN');
  expect(items[0]).toHaveTextContent('24 in × 48 in');
  expect(items[0]).toHaveTextContent('Damaged hem');
  expect(items[1]).toHaveTextContent('1 × LINEN');
  expect(items[1]).toHaveTextContent('32 in × 48 in');
  expect(items[1]).toHaveTextContent('Ink stain');
  expect(screen.getByText('Awaiting fabric → Awaiting cutting')).toBeVisible();
  expect(screen.queryByText('Related records')).toBeNull();
  expect(allocation).toHaveAttribute('href', `/allocations/${ids.allocation}`);
});

it('distinguishes a withdrawal from the remaining blind returning to the queue', async () => {
  const peer = { ...recut, id: ids.item, reason: 'Mark on fabric' };
  await openOrderEvent(
    'recut.withdrawn',
    [
      {
        recordType: 'recuts',
        recordId: recut.id,
        before: { type: 'recuts', value: recut },
        after: { type: 'recuts', value: { ...recut, stage: 'withdrawn' } },
      },
      {
        recordType: 'recuts',
        recordId: peer.id,
        before: { type: 'recuts', value: peer },
        after: {
          type: 'recuts',
          value: { ...peer, stage: 'requested', allocationId: null },
        },
      },
    ],
    'Original blind repaired',
  );
  expect(screen.getByText('Original blind repaired')).toBeVisible();
  await userEvent.click(screen.getByText('Recut summary'));
  expect(screen.getByText('Awaiting cutting → Withdrawn')).toBeVisible();
  expect(screen.getByText('Awaiting cutting → Awaiting fabric')).toBeVisible();
  expect(
    screen.getByRole('link', { name: 'Previous allocation' }),
  ).toHaveAttribute('href', `/allocations/${ids.allocation}`);
  expect(screen.queryByText('Related records')).toBeNull();
});

it('keeps employee attribution separate from the actor and links only to record pages', async () => {
  await openOrderEvent('recut.assembled', [
    {
      recordType: 'recuts',
      recordId: recut.id,
      before: { type: 'recuts', value: { ...recut, stage: 'assembly' } },
      after: {
        type: 'recuts',
        value: {
          ...recut,
          stage: 'checking',
          employees: [
            {
              employeeId: ids.zone,
              employeeName: 'Alex Reed',
              employeeInitials: 'AR',
            },
          ],
        },
      },
    },
    {
      recordType: 'stock-items',
      recordId: stock.id,
      before: null,
      after: { type: 'stock-items', value: stock },
    },
  ]);
  expect(screen.getByText(/Recut assembled — Jamie Chen/)).toBeVisible();
  expect(screen.getByText('Alex Reed')).toBeVisible();
  await userEvent.click(screen.getByText('Recut summary'));
  expect(screen.getByText('Alex Reed (AR)')).toBeVisible();
  await userEvent.click(screen.getByText('Related records'));
  expect(screen.getByRole('link', { name: /stock-items/ })).toHaveAttribute(
    'href',
    `/stock-items/${stock.id}`,
  );
  expect(screen.queryByRole('link', { name: /recuts/ })).toBeNull();
});
