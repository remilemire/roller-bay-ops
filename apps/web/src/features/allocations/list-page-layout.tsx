'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import {
  RecordTablePanel,
  type TableResults,
} from '@/components/ui/record-table';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useListParams } from '@/lib/use-list-params';
import { useRememberedParam } from '@/lib/use-remembered-param';
import { Plus, Scissors } from 'lucide-react';
import Link from 'next/link';

const layout = {
  title: 'Allocations',
  searchPlaceholder: 'Search order number…',
  tabs: [
    { value: 'active', label: 'Active' },
    { value: 'draft', label: 'Drafts' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'all', label: 'All allocations' },
  ],
  table: {
    label: 'allocations',
    leadingIcon: Scissors,
    columns: [
      ['Order', 'two-line'],
      ['Last updated', 'date'],
      ['Status', 'status'],
      ['Actions', 'action'],
    ],
  },
} as const;

export function useAllocationListFilter(persist = true) {
  return useRememberedParam(
    'state',
    'roller-bay-allocations-state',
    layout.tabs.map((tab) => tab.value),
    'active',
    persist,
  ).value;
}
export function AllocationListLayout({
  state,
  ...results
}: TableResults & {
  state: ReturnType<typeof useAllocationListFilter>;
}) {
  const params = useListParams();
  return (
    <>
      <PageHeading title={layout.title}>
        <Button asChild>
          <Link href="/allocations/new">
            <Plus size={17} />
            New allocation
          </Link>
        </Button>
      </PageHeading>
      <SearchToolbar
        inert={results.pending === undefined}
        search={params.search}
        onSearch={(search) => params.set({ search })}
        placeholder={layout.searchPlaceholder}
      >
        <SegmentedControl
          label="Allocation status"
          value={state ?? ''}
          options={layout.tabs}
          onChange={(value) => params.set({ state: value })}
        />
      </SearchToolbar>
      <RecordTablePanel table={layout.table} {...results} />
    </>
  );
}
export function AllocationListLoading() {
  const state = useAllocationListFilter(false);
  return <AllocationListLayout state={state} />;
}
