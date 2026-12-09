'use client';
import { useQuery } from '@tanstack/react-query';
import { pendingRecutCount } from '@/features/production';
import { stockList } from '@/features/stock-items';
import { receiptList } from '@/features/stock-receipts';
import { allocationList } from '@/features/allocations';
import { orderList, orderRange } from '@/features/work-orders';
import { addDays, mondayOf, nextWeekday, today } from '@/lib/calendar-dates';
import { OverviewContent } from './overview-content';

function useOverviewData() {
  const stock = useQuery(stockList({ pageSize: 1 }));
  const active = useQuery(allocationList({ state: 'active', pageSize: 5 }));
  const recuts = useQuery(pendingRecutCount());
  const allocationDrafts = useQuery(
    allocationList({ state: 'draft', pageSize: 1 }),
  );
  const receipts = useQuery(receiptList({ pageSize: 4 }));
  // The two order queues: fabric to allocate, then a ship date to set.
  const toAllocate = useQuery(orderList({ status: 'new', pageSize: 1 }));
  const toSchedule = useQuery(
    orderList({ status: 'unscheduled', pageSize: 1 }),
  );
  // As on the schedule, a weekend looks at the working week ahead.
  const monday = mondayOf(nextWeekday(today()));
  const week = useQuery(orderRange(monday, addDays(monday, 4)));
  return {
    stock,
    active,
    recuts,
    allocationDrafts,
    receipts,
    toAllocate,
    toSchedule,
    week,
  };
}
export type OverviewData = ReturnType<typeof useOverviewData>;
export function DashboardScreen() {
  const data = useOverviewData();
  return <OverviewContent data={data} />;
}
