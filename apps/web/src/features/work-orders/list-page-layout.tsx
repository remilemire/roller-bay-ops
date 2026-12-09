'use client';
import {
  RecordTablePanel,
  type TableResults,
} from '@/components/ui/record-table';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useListParams } from '@/lib/use-list-params';
import { useRememberedParam } from '@/lib/use-remembered-param';
import { CalendarDays } from 'lucide-react';

const layout = {
  title: 'Work orders',
  searchPlaceholder: 'Search order number…',
  tabs: [
    { value: 'open', label: 'Open' },
    // The two work queues: fabric to allocate, then a date to set.
    { value: 'new', label: 'To allocate' },
    { value: 'unscheduled', label: 'To schedule' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'cut', label: 'Cut' },
    { value: 'assembled', label: 'Assembled' },
    { value: 'checked', label: 'Checked' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'all', label: 'All orders' },
  ],
  table: {
    label: 'work orders',
    leadingIcon: CalendarDays,
    columns: [
      ['Order', 'text'],
      ['Ship date', 'date'],
      ['Blinds', 'number'],
      ['Status', 'status'],
      ['Note', 'text'],
      ['Actions', 'action'],
    ],
  },
} as const;

export function useOrderListFilter(persist = true) {
  return useRememberedParam(
    'status',
    'roller-bay-work-orders-status',
    layout.tabs.map((tab) => tab.value),
    'open',
    persist,
  ).value;
}
export function OrderListLayout({
  status,
  ...results
}: TableResults & {
  status: ReturnType<typeof useOrderListFilter>;
}) {
  const params = useListParams();
  return (
    <>
      <SearchToolbar
        inert={results.pending === undefined}
        search={params.search}
        // The API caps the search at an order number's six characters.
        onSearch={(search) => params.set({ search: search.trim().slice(0, 6) })}
        placeholder={layout.searchPlaceholder}
      >
        <SegmentedControl
          label="Order status"
          value={status ?? ''}
          options={layout.tabs}
          onChange={(value) => params.set({ status: value })}
        />
      </SearchToolbar>
      <RecordTablePanel table={layout.table} {...results} />
    </>
  );
}
export function OrderListLoading() {
  const status = useOrderListFilter(false);
  return <OrderListLayout status={status} />;
}
