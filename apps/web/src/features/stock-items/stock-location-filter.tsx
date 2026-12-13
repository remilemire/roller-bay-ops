'use client';

import { useState } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { MapPin, X } from 'lucide-react';
import { stockItemQuerySchema } from '@roller-bay/shared/stock-items';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Lookup } from '@/components/ui/lookup';
import { SegmentedControl } from '@/components/ui/segmented-control';
import {
  locationAddress,
  locationsKey,
  lookupLocations,
  type LocationKind,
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

export function StockLocationFilter() {
  const params = useListParams();
  const selected = stockLocationFilter(params);
  const [kind, setKind] = useState<LocationKind | null>(null);
  const scope = scopes.find((option) => option.value === kind);
  const address = useQuery({
    queryKey: [...locationsKey, 'address', selected?.value, selected?.id],
    queryFn: selected
      ? ({ signal }) => locationAddress(selected.value, selected.id, signal)
      : skipToken,
  });
  const label = selected
    ? (address.data ??
      (address.isError ? 'Location unavailable' : 'Loading location…'))
    : 'All locations';

  return (
    <div className="inline-actions">
      <Button
        variant="outline"
        aria-haspopup="dialog"
        aria-label={`Filter by location, ${label}`}
        title={label}
        onClick={() => setKind(selected?.value ?? 'levels')}
      >
        <MapPin size={16} />
        <span className="max-w-48 truncate">{label}</span>
      </Button>
      {selected && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Clear location filter"
          onClick={() => params.set(allLocations)}
        >
          <X size={16} />
        </Button>
      )}
      {scope && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setKind(null);
          }}
          title="Filter by location"
        >
          <div className="form-stack">
            <SegmentedControl
              label="Location type"
              value={scope.value}
              options={scopes}
              onChange={setKind}
            />
            <Lookup
              key={scope.value}
              label={scope.label}
              value=""
              queryKey={[...locationsKey, 'stock-filter', scope.value]}
              load={(search, page, signal) =>
                lookupLocations(search, page, signal, scope.value)
              }
              onChange={(id) => {
                params.set({ ...allLocations, [scope.key]: id });
                setKind(null);
              }}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
