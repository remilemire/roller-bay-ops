'use client';
import { useState } from 'react';
import { useCanManage } from '@/features/auth';
import { OrderCreateDialog } from './order-create-dialog';
import { OrderListView } from './order-list-view';
import { OrderMonthView } from './order-month-view';
import { OrderWeekView } from './order-week-view';
import { WorkOrdersLayout } from './work-orders-layout';
export function WorkOrdersScreen() {
  const canManage = useCanManage();
  const [prefill, setPrefill] = useState<string | null>(null);
  return (
    <>
      <WorkOrdersLayout
        onAdd={setPrefill}
        renderView={(view) =>
          view === 'list' ? (
            <OrderListView canManage={canManage} />
          ) : view === 'week' ? (
            <OrderWeekView canManage={canManage} />
          ) : (
            <OrderMonthView />
          )
        }
      />
      {prefill !== null && (
        <OrderCreateDialog
          orderNumber={prefill}
          close={() => setPrefill(null)}
          onCreated={() => setPrefill(null)}
        />
      )}
    </>
  );
}
