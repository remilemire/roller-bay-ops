'use client';
import { RecordHeading } from '@/components/ui/record-heading';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { calendarDateLabel, dateLabel } from '@/lib/format';
import {
  orderQuantitySchema,
  type WorkOrder,
} from '@roller-bay/shared/work-orders';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { AllocationWarning } from './allocation-warning';
import { OrderField } from './order-field';
export function OrderDetailLayout({
  order,
  actions,
  editable = false,
  children,
}: {
  order?: WorkOrder;
  actions?: ReactNode;
  editable?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="stack">
      <RecordHeading
        kind="production order"
        eyebrow="PRODUCTION ORDER"
        title={order?.orderNumber}
        description={
          order &&
          (order.shipDate
            ? `Ships ${calendarDateLabel(order.shipDate)}`
            : 'No ship date')
        }
      >
        {actions}
      </RecordHeading>
      {order && <AllocationWarning order={order} />}
      <section className="panel">
        <div className="panel-body stack">
          <div className="details-grid">
            {/* An order's own fields are edited where they are shown. */}
            {order ? (
              <OrderField
                order={order}
                field="quantity"
                label="Blinds"
                display={String(order.quantity)}
                // Its allocation's blinds were checked against the count.
                editable={editable && !order.allocatedAt}
                note={
                  editable && order.allocatedAt
                    ? "Can't be changed while the order has an allocation."
                    : undefined
                }
                inputMode="numeric"
                maxLength={5}
                sanitize={(text) => text.replace(/\D/g, '')}
                validate={(text) =>
                  orderQuantitySchema.safeParse(Number(text)).success
                    ? undefined
                    : 'Enter a whole number from 1 to 10,000.'
                }
                body={(text) => ({ quantity: Number(text) })}
              />
            ) : (
              <PendingField label="Blinds" />
            )}
            <MilestoneFields order={order} />
            {order?.backOrder && (
              <div>
                <div className="detail-label">Back-order POs</div>
                <div className="detail-value">
                  {order.backOrder.purchaseOrderNumbers.map((number, index) => (
                    <Fragment key={number}>
                      {index > 0 && ', '}
                      <span className="record-identifier" title={number}>
                        {number}
                      </span>{' '}
                      (
                      {order.backOrder?.awaitingPurchaseOrderNumbers.includes(
                        number,
                      )
                        ? 'awaited'
                        : 'received'}
                      )
                    </Fragment>
                  ))}
                </div>
              </div>
            )}
            {order ? (
              <OrderField
                order={order}
                field="note"
                label="Note"
                display={order.note ?? '—'}
                editable={editable}
                maxLength={1000}
                body={(note) => ({ note })}
              />
            ) : (
              <PendingField label="Note" />
            )}
          </div>
          {order?.allocatedAt && (
            <p>
              <Link
                className="text-link"
                href={`/allocations?state=all&search=${order.orderNumber}`}
              >
                View allocation
              </Link>
            </p>
          )}
        </div>
      </section>
      {children}
    </div>
  );
}
function PendingField({ label }: { label: string }) {
  return (
    <div>
      <div className="detail-label">{label}</div>
      <div className="detail-value">
        <SkeletonText />
      </div>
    </div>
  );
}
function MilestoneFields({ order }: { order?: WorkOrder }) {
  const fields = [
    ['Created', order?.createdAt],
    ['Allocated', order?.allocatedAt],
    ['Scheduled', order?.scheduledAt],
    ['Cut', order?.cutAt],
    ['Assembled', order?.assembledAt],
    ['Checked', order?.checkedAt],
    ['Shipped', order?.shippedAt],
  ] as const;
  return fields.map(([label, date]) => (
    <div key={label}>
      <div className="detail-label">{label}</div>
      <div className="detail-value">
        {!order ? <SkeletonText width="10ch" /> : date ? dateLabel(date) : '—'}
      </div>
    </div>
  ));
}
