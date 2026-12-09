'use client';
import { OrderListLayout, useOrderListFilter } from './list-page-layout';
import { AllocationWarning } from './allocation-warning';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import type { WorkOrder } from '@roller-bay/shared/work-orders';
import { Button } from '@/components/ui/button';
import {
  Empty,
  ErrorNotice,
  Pagination,
  Status,
} from '@/components/ui/feedback';
import { calendarDateLabel } from '@/lib/format';
import { keepRowsInView, useListParams } from '@/lib/use-list-params';
import { OrderReschedule, scheduleLabel } from './order-reschedule';
import { orderList } from './work-orders.api';

// The schedule opens on orders that still need work; `all` includes shipped.

export function OrderListView({ canManage }: { canManage: boolean }) {
  const params = useListParams();
  const [rescheduling, setRescheduling] = useState<WorkOrder | null>(null);
  const status = useOrderListFilter();
  const query = useQuery({
    ...orderList({
      search: params.search,
      page: params.page,
      status: status === 'all' ? '' : (status ?? ''),
    }),
    enabled: !!status,
    ...keepRowsInView(status),
  });
  return (
    <>
      <OrderListLayout
        status={status}
        pending={query.isPending}
        notice={
          query.error ? (
            <ErrorNotice
              error={query.error}
              retry={() => void query.refetch()}
            />
          ) : !query.isPending && !query.data.items.length ? (
            <Empty title="No orders here">
              Use New order to enter an order and allocate its fabric.
            </Empty>
          ) : null
        }
        footer={
          query.data && (
            <Pagination
              page={params.page}
              total={query.data.total}
              onPage={(page) => params.set({ page })}
            />
          )
        }
      >
        {query.data?.items.map((order) => (
          <tr key={order.id}>
            <td>
              <Link className="cell-leading" href={`/work-orders/${order.id}`}>
                <span className="cell-icon">
                  <CalendarDays size={17} />
                </span>
                <strong>{order.orderNumber}</strong>
              </Link>
            </td>
            <td>{order.shipDate ? calendarDateLabel(order.shipDate) : '—'}</td>
            <td>{order.quantity}</td>
            <td>
              <Status value={order.status} />
              <AllocationWarning order={order} />
            </td>
            <td className="table-cell-wrap">{order.note}</td>
            <td className="table-actions">
              <div className="inline-actions">
                {/* Planning fabric is open to everyone; the rest of
                            an order's changes are an admin's. */}
                {!order.allocatedAt &&
                  !order.cancelledAt &&
                  !order.shippedAt && (
                    <Button asChild variant="ghost" size="sm">
                      <Link
                        href={`/allocations/new?workOrder=${order.id}`}
                        aria-label={`Allocate order ${order.orderNumber}`}
                      >
                        Allocate
                      </Link>
                    </Button>
                  )}
                {/* An order without fabric is scheduled as a back
                            order. */}
                {canManage && !order.cancelledAt && !order.shippedAt && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${scheduleLabel(order)} order ${order.orderNumber}`}
                    onClick={() => setRescheduling(order)}
                  >
                    {scheduleLabel(order)}
                  </Button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </OrderListLayout>
      {rescheduling && (
        <OrderReschedule
          order={rescheduling}
          close={() => setRescheduling(null)}
        />
      )}
    </>
  );
}
