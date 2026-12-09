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
import { PackagePlus, Plus } from 'lucide-react';
import Link from 'next/link';

const receiptListLayout = (draft: boolean) =>
  ({
    title: 'Stock receipts',
    searchPlaceholder: 'Search purchase-order number…',
    table: {
      label: 'stock receipts',
      leadingIcon: PackagePlus,
      columns: [
        ['Purchase order', 'two-line'],
        [draft ? 'Last saved' : 'Submitted', 'date'],
        ['Status', 'status'],
        ['Revision', 'number'],
      ],
    },
  }) as const;

const receiptTabs = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'draft', label: 'Drafts' },
] as const;

export function useReceiptListFilter(persist = true) {
  return useRememberedParam(
    'state',
    'roller-bay-receipts-state',
    receiptTabs.map((tab) => tab.value),
    'submitted',
    persist,
  ).value;
}
export function ReceiptListLayout({
  state,
  ...results
}: TableResults & {
  state: ReturnType<typeof useReceiptListFilter>;
}) {
  const params = useListParams();
  const layout = receiptListLayout(state === 'draft');
  return (
    <>
      <PageHeading title={layout.title}>
        <Button asChild>
          <Link href="/stock-receipts/new">
            <Plus size={17} />
            New receipt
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
          label="Receipt status"
          value={state ?? ''}
          options={receiptTabs}
          onChange={(value) => params.set({ state: value })}
        />
      </SearchToolbar>
      <RecordTablePanel table={layout.table} {...results} />
    </>
  );
}
export function ReceiptListLoading() {
  const state = useReceiptListFilter(false);
  return <ReceiptListLayout state={state} />;
}
