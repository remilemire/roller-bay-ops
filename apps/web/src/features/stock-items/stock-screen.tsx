'use client';
import { StockListLayout, useStockListFilter } from './list-page-layout';
import { RecordLink } from '@/components/records/record-link';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StockItem } from '@roller-bay/shared/stock-items';
import { Layers3 } from 'lucide-react';
import {
  Empty,
  ErrorNotice,
  Pagination,
  Status,
} from '@/components/ui/feedback';
import { keepRowsInView, useListParams } from '@/lib/use-list-params';
import { shortId } from '@/lib/format';
import { fieldLabel } from '@/lib/measurements';
import { useMeasurementUnits } from '@/features/users';
import { stockList } from './stock-items.api';
import { StockEditor } from './stock-editor';
import { allLocations, stockLocationFilter } from './stock-location-filter';

export function StockScreen() {
  const params = useListParams();
  const units = useMeasurementUnits();
  const state = useStockListFilter();
  const client = useQueryClient();
  const location = stockLocationFilter(params);
  const filters = {
    ...(location && { [location.key]: location.id }),
    search: params.search,
    page: params.page,
    isConsumed: state === 'consumed',
    isVoided: state === 'voided',
    // Remnants on hand: consumed and voided remnants sit under those tabs.
    isRemnant: state === 'remnant' || undefined,
  };
  const list = stockList(filters);
  const query = useQuery({
    ...list,
    enabled: !!state,
    ...keepRowsInView(
      location ? `${state}:${location.key}:${location.id}` : state,
    ),
  });
  const [adding, setAdding] = useState(false);
  const [createdId, setCreatedId] = useState<string>();
  const createdRow = useRef<HTMLTableRowElement>(null);
  const visibleId = query.data?.items.find((item) => item.id === createdId)?.id;
  useEffect(() => {
    const row = createdRow.current;
    if (!visibleId || !row) return;
    // Let the dialog restore focus to its trigger before moving to the new link.
    const focus = setTimeout(() => {
      row.querySelector('a')?.focus({ preventScroll: true });
      row.scrollIntoView({ block: 'center', inline: 'nearest' });
    }, 0);
    const clear = setTimeout(() => setCreatedId(undefined), 4000);
    return () => {
      clearTimeout(focus);
      clearTimeout(clear);
    };
  }, [visibleId]);

  async function showCreatedItem(created: StockItem) {
    // The editor refreshes the active page before closing. Stock is oldest first,
    // but a concurrent receipt can push the saved row off the last page.
    const current = client.getQueryData(list.queryKey);
    const matches = (item: StockItem) => item.id === created.id;
    if (current?.items.some(matches)) return;

    const keepRemnants = state === 'remnant' && created.isRemnant;
    if (current && (state === 'on-hand' || keepRemnants)) {
      const last = Math.ceil(current.total / current.pageSize);
      if (last > 0 && last !== params.page) {
        const result = await client
          .fetchQuery(stockList({ ...filters, page: last }))
          .catch(() => undefined);
        if (result?.items.some(matches)) {
          params.set({ page: last });
          return;
        }
      }
    }
    // Fall back to ID search if filters hide the item or the page lookup failed.
    params.set({
      state: keepRemnants ? 'remnant' : 'on-hand',
      search: created.id,
      ...(location && created[location.key] !== location.id && allLocations),
    });
  }

  async function closeEditor(created?: StockItem) {
    if (created) {
      await showCreatedItem(created);
      setCreatedId(created.id);
    }
    setAdding(false);
  }
  return (
    <>
      <StockListLayout
        state={state}
        onAdd={() => setAdding(true)}
        pending={query.isPending}
        notice={
          query.error ? (
            <ErrorNotice
              error={query.error}
              retry={() => void query.refetch()}
            />
          ) : !query.isPending && !query.data.items.length ? (
            <Empty title="No fabric found">
              {location
                ? 'Try another location or clear the location filter.'
                : 'Try another search, or receive your first delivery.'}
            </Empty>
          ) : null
        }
        footer={
          query.data && (
            <Pagination
              page={params.page}
              total={query.data.total}
              onPage={(page) => params.set({ page })}
            />
          )
        }
      >
        {query.data?.items.map((item) => (
          <tr
            key={item.id}
            ref={item.id === createdId ? createdRow : undefined}
            className={item.id === createdId ? 'stock-added' : undefined}
          >
            <td>
              <RecordLink
                className="cell-leading"
                href={`/stock-items/${item.id}`}
              >
                <span className="cell-icon">
                  <Layers3 size={17} />
                </span>
                <span>
                  <strong>{item.fabricColorCode}</strong>
                  <small className="table-cell-wrap">
                    <span className="single-line">{shortId(item.id)}</span> ·{' '}
                    {item.materialName}
                  </small>
                </span>
              </RecordLink>
            </td>
            <td>{fieldLabel(units, 'rollWidth', item.widthMm)}</td>
            <td>{fieldLabel(units, 'rollLength', item.remainingLengthMm)}</td>
            <td className="table-cell-wrap">
              {item.zoneName}
              <small>
                {item.sectionLabel} / {item.locationLabel}
              </small>
            </td>
            <td>
              <Status
                value={
                  item.voidedAt
                    ? 'voided'
                    : item.consumedAt
                      ? 'consumed'
                      : item.isRemnant
                        ? 'remnant'
                        : item.isUsed
                          ? 'used-roll'
                          : 'new-roll'
                }
              />
            </td>
          </tr>
        ))}
      </StockListLayout>
      {adding && <StockEditor close={closeEditor} />}
    </>
  );
}
