'use client';
import { OrderDetailLayout } from './order-detail-layout';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { type WorkOrder } from '@roller-bay/shared/work-orders';
import { useCanManage } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorNotice, Status } from '@/components/ui/feedback';
import { OrderReschedule, scheduleLabel } from './order-reschedule';
import { deleteOrder, orderDetail, workOrdersKey } from './work-orders.api';

/** Other features' sections of an order, composed by the route. */
type OrderSections = {
  history: ReactNode;
  production: (order: WorkOrder) => ReactNode;
  cancellation: (close: () => void) => ReactNode;
};
export function OrderDetailScreen({
  id,
  ...sections
}: { id: string } & OrderSections) {
  const query = useQuery(orderDetail(id));
  if (query.isPending) return <OrderDetailLayout />;
  if (!query.data)
    return (
      <ErrorNotice error={query.error} retry={() => void query.refetch()} />
    );
  return (
    <>
      {query.error && (
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      )}
      <OrderRecord order={query.data} {...sections} />
    </>
  );
}
function OrderRecord({
  order,
  history,
  production,
  cancellation,
}: { order: WorkOrder } & OrderSections) {
  const canManage = useCanManage();
  const client = useQueryClient();
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteOrder(order.id, order.revision),
    // Leave before refreshing: refetching this record would only report 404.
    onSuccess: () => {
      router.push('/work-orders');
      return client.invalidateQueries({
        queryKey: [...workOrdersKey, 'list'],
      });
    },
  });
  const editable = canManage && !order.cancelledAt;
  return (
    <OrderDetailLayout
      order={order}
      editable={editable}
      actions={
        <>
          <Status value={order.status} />
          {canManage && !order.cancelledAt && (
            <>
              {!order.allocatedAt &&
                !order.shipDate &&
                !order.cutAt &&
                !order.assembledAt &&
                !order.checkedAt &&
                !order.shippedAt && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      remove.reset();
                      setDeleting(true);
                    }}
                  >
                    Delete
                  </Button>
                )}
              {!order.shippedAt && (
                <Button variant="outline" onClick={() => setCancelling(true)}>
                  Cancel work order
                </Button>
              )}
              {/* An order without fabric is scheduled as a back order. */}
              {!order.shippedAt && (
                <Button
                  variant={order.allocatedAt ? 'default' : 'outline'}
                  onClick={() => setRescheduling(true)}
                >
                  {scheduleLabel(order)}
                </Button>
              )}
            </>
          )}
          {!order.allocatedAt && !order.cancelledAt && !order.shippedAt && (
            <Button asChild>
              <Link href={`/allocations/new?workOrder=${order.id}`}>
                Allocate
              </Link>
            </Button>
          )}
        </>
      }
    >
      {(order.allocatedAt ||
        order.cutAt ||
        order.assembledAt ||
        order.checkedAt) &&
        production(order)}
      {order.cancelledAt && (
        <p className="notice">Cancelled: {order.cancellationReason}</p>
      )}
      {history}
      {cancelling && cancellation(() => setCancelling(false))}
      {rescheduling && (
        <OrderReschedule order={order} close={() => setRescheduling(false)} />
      )}
      <Dialog
        open={deleting}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleting(false);
        }}
        title={`Delete order ${order.orderNumber}?`}
        description="An order with an allocation cannot be deleted; cancel the allocation first. Adding the order number again restores a deleted order."
      >
        {remove.error && <ErrorNotice error={remove.error} />}
        <div className="form-actions">
          <Button
            variant="outline"
            disabled={remove.isPending}
            onClick={() => setDeleting(false)}
          >
            Keep order
          </Button>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {remove.isPending ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </Dialog>
    </OrderDetailLayout>
  );
}
