'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import {
  RecordTablePanel,
  type TableResults,
} from '@/components/ui/record-table';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useCanManage } from '@/features/auth';
import { useListParams } from '@/lib/use-list-params';
import { useRememberedParam } from '@/lib/use-remembered-param';
import { Layers3, MapPin, Plus } from 'lucide-react';
import { StockLocationFilter } from './stock-location-filter';

const layout = {
  title: 'Fabric stock',
  searchPlaceholder: 'Search color code, material or ID…',
  tabs: [
    { value: 'on-hand', label: 'On hand' },
    { value: 'remnant', label: 'Remnants' },
    { value: 'consumed', label: 'Consumed' },
    { value: 'voided', label: 'Voided' },
  ],
  table: {
    label: 'fabric stock',
    leadingIcon: Layers3,
    columns: [
      ['Fabric / ID', 'two-line'],
      ['Width', 'number'],
      ['Remaining', 'number'],
      ['Location', 'two-line'],
      ['Type', 'status'],
    ],
  },
} as const;

export function useStockListFilter(persist = true) {
  return useRememberedParam(
    'state',
    'roller-bay-stock-state',
    layout.tabs.map((tab) => tab.value),
    'on-hand',
    persist,
  ).value;
}
export function StockListLayout({
  state,
  onAdd,
  ...results
}: TableResults & {
  state: ReturnType<typeof useStockListFilter>;
  onAdd?: () => void;
}) {
  const params = useListParams();
  const canManage = useCanManage();
  return (
    <>
      <PageHeading title={layout.title}>
        {canManage && (
          <Button onClick={onAdd} disabled={!onAdd}>
            <Plus size={17} />
            Add opening stock
          </Button>
        )}
      </PageHeading>
      <SearchToolbar
        inert={results.pending === undefined}
        search={params.search}
        onSearch={(search) => params.set({ search })}
        placeholder={layout.searchPlaceholder}
      >
        {results.pending === undefined ? (
          <Button variant="outline" disabled>
            <MapPin size={16} />
            All locations
          </Button>
        ) : (
          <StockLocationFilter />
        )}
        <SegmentedControl
          label="Stock status"
          value={state ?? ''}
          options={layout.tabs}
          onChange={(value) => params.set({ state: value })}
        />
      </SearchToolbar>
      <RecordTablePanel table={layout.table} {...results} />
    </>
  );
}
export function StockListLoading() {
  const state = useStockListFilter(false);
  return <StockListLayout state={state} />;
}
