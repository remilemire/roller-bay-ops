'use client';

import { skipToken, useQuery } from '@tanstack/react-query';
import { MapPin } from 'lucide-react';
import { stockItemQuerySchema } from '@roller-bay/shared/stock-items';
import { Lookup } from '@/components/ui/lookup';
import {
  locationAddress,
  locationsKey,
  lookupLocations,
} from '@/features/locations';
import { useListParams } from '@/lib/use-list-params';

const scopes = [
  { value: 'zones', label: 'Zone', key: 'zoneId' },
  { value: 'sections', label: 'Section', key: 'sectionId' },
  { value: 'levels', label: 'Level', key: 'locationId' },
] as const;

export const allLocations = { zoneId: null, sectionId: null, locationId: null };

export function stockLocationFilter(params: ReturnType<typeof useListParams>) {
  for (const scope of scopes) {
    const value = params.get(scope.key);
    if (!value) continue;
    const id = stockItemQuerySchema.shape[scope.key].safeParse(value).data;
    if (id) return { ...scope, id };
  }
}

export function StockLocationFilter({ inert }: { inert: boolean }) {
  const params = useListParams();
  const selected = stockLocationFilter(params);
  const address = useQuery({
    queryKey: [...locationsKey, 'address', selected?.value, selected?.id],
    queryFn:
      selected && !inert
        ? ({ signal }) => locationAddress(selected.value, selected.id, signal)
        : skipToken,
  });
  return (
    <Lookup
      label="location filter"
      filter={{ placeholder: 'All locations', icon: MapPin }}
      value={selected ? `${selected.key}/${selected.id}` : ''}
      selectedLabel={
        address.data ??
        (address.isError ? 'Location unavailable' : 'Loading location…')
      }
      queryKey={[...locationsKey, 'stock-filter']}
      load={lookupStockLocations}
      onChange={(value) => {
        if (!value) return params.set(allLocations);
        const [key, id] = value.split('/');
        if (key && id) params.set({ ...allLocations, [key]: id });
      }}
    />
  );
}

// One search covers whole zones, sections and individual levels. Include
// the scope in each option's identity so selection restores the right filter.
async function lookupStockLocations(
  search: string,
  page: number,
  signal: AbortSignal,
) {
  const results = await Promise.all(
    scopes.map(async (scope) => {
      const result = await lookupLocations(search, page, signal, scope.value);
      return {
        total: result.total,
        items: result.items.map((item) => ({
          id: `${scope.key}/${item.id}`,
          label: item.label,
          detail: scope.label,
        })),
      };
    }),
  );
  const items = results.flatMap((result) => result.items);
  // A level search also returns its ancestors. Put the matching address
  // first so Enter on "A2" selects level A / 2 instead of the whole zone.
  const compact = (text: string) => text.toLowerCase().replace(/[\s/-]+/g, '');
  const term = compact(search);
  if (term) {
    const matches = (label: string) => Number(compact(label).includes(term));
    items.sort((a, b) => matches(b.label) - matches(a.label));
  }
  return {
    total: results.reduce((sum, result) => sum + result.total, 0),
    items,
  };
}
