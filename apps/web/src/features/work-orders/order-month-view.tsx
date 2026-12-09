'use client';
import { useQuery } from '@tanstack/react-query';
import { MonthLayout, useOrderMonth } from './month-layout';
import { orderRange } from './work-orders.api';

export function OrderMonthView() {
  const period = useOrderMonth();
  const { weeks } = period;
  const query = useQuery(orderRange(weeks[0]![0]!, weeks.at(-1)!.at(-1)!));
  return (
    <MonthLayout
      period={period}
      orders={query.data}
      error={query.error}
      retry={() => void query.refetch()}
    />
  );
}
