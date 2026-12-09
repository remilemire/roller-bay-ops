'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useListParams } from '@/lib/use-list-params';
import { useRememberedParam } from '@/lib/use-remembered-param';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { OrderListLoading } from './list-page-layout';
import { MonthLoading } from './month-layout';
import { WeekLoading } from './week-layout';
// The list is the searchable table; week and month lay orders out by ship date.
const views = [
  { value: 'list', label: 'List' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

type View = (typeof views)[number]['value'];
export function WorkOrdersLayout({
  renderView,
  onAdd,
}: {
  renderView?: (view: View) => ReactNode;
  onAdd?: (prefill: string) => void;
}) {
  const params = useListParams();
  const { value: view } = useRememberedParam(
    'view',
    'roller-bay-work-orders-view',
    views.map((item) => item.value),
    'list',
    !!renderView,
  );
  return (
    <>
      <PageHeading title="Work orders">
        <SegmentedControl
          label="View"
          value={view ?? ''}
          options={views}
          onChange={(value) =>
            params.set({ view: value }, ['workspace-navigation'])
          }
        />
        {/* Adding an order allocates nothing; it waits under To allocate,
            and gets a date once its fabric is allocated. */}
        <Button
          disabled={!onAdd}
          onClick={() =>
            onAdd?.(view === 'list' || view === 'week' ? params.search : '')
          }
        >
          <Plus size={17} />
          New order
        </Button>
      </PageHeading>
      {view &&
        (renderView ? (
          renderView(view)
        ) : view === 'month' ? (
          <MonthLoading />
        ) : view === 'week' ? (
          <WeekLoading />
        ) : (
          <OrderListLoading />
        ))}
    </>
  );
}
