'use client';
import { StockListLayout, useStockListFilter } from './list-page-layout';
import { RecordLink } from '@/components/records/record-link';
import { useEffect, useState } from 'react';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StockItem } from '@roller-bay/shared/stock-items';
import { Layers3 } from 'lucide-react';
import { useRouter } from 'next/navigation';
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

function revealRow(row: HTMLTableRowElement | null) {
  row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

export function StockScreen() {
  const params = useListParams();
  const router = useRouter();
  const units = useMeasurementUnits();
  const state = useStockListFilter();
  const client = useQueryClient();
  const location = stockLocationFilter(params);
  const locationFilter = location && { [location.key]: location.id };
  const filters = {
    ...locationFilter,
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
  const [pin, setPin] = useState<{
    item: StockItem;
    view: string;
    updatedAt: number;
  }>();
  const [expiredHighlight, setExpiredHighlight] = useState<string>();
  const view = hashKey(list.queryKey);
  const [previousView, setPreviousView] = useState(view);
  // The save itself may navigate to compatible filters. Once we leave that
  // view, returning to its cached page must not bring the pin back.
  if (view !== previousView) {
    setPreviousView(view);
    if (pin && pin.view !== view) setPin(undefined);
  }
  const pinned =
    pin?.view === view && pin.updatedAt === query.dataUpdatedAt
      ? pin.item
      : undefined;
  const items = query.data?.items ?? [];
  // Keep the complete server page when the new item belongs on a later page.
  const rows = pinned
    ? [pinned, ...items.filter((item) => item.id !== pinned.id)]
    : items;

  const highlightedId =
    pinned?.id === expiredHighlight ? undefined : pinned?.id;
  useEffect(() => {
    if (!highlightedId) return;
    const timer = setTimeout(() => setExpiredHighlight(highlightedId), 4000);
    return () => clearTimeout(timer);
  }, [highlightedId]);

  async function showCreatedItem(created: StockItem) {
    // Retain the operator's filters only where they include this item.
    const keepRemnants = state === 'remnant' && created.isRemnant;
    const keepLocation = location && created[location.key] === location.id;
    const term = params.search.trim().toLowerCase();
    const search = [
      created.fabricColorCode,
      created.materialName,
      created.id,
    ].some((value) => value.toLowerCase().includes(term))
      ? params.search
      : '';
    const nextState = keepRemnants ? 'remnant' : 'on-hand';
    const changeFilters =
      nextState !== state ||
      search !== params.search ||
      (location && !keepLocation);
    const destination = changeFilters
      ? stockList({
          ...(keepLocation && locationFilter),
          search,
          page: 1,
          isConsumed: false,
          isVoided: false,
          isRemnant: keepRemnants || undefined,
        })
      : list;

    // The editor has already invalidated stock. Reuse the refreshed page
    // and pin only this result, even if a later fetch returns identical rows.
    const page = await client.fetchQuery({ ...destination, retry: false });
    const updatedAt = client.getQueryState(destination.queryKey)!.dataUpdatedAt;
    setPin({
      item: page.items.find((item) => item.id === created.id) ?? created,
      view: hashKey(destination.queryKey),
      updatedAt,
    });
    if (changeFilters)
      params.set({
        state: nextState,
        search,
        ...(!keepLocation && allLocations),
      });
  }

  async function closeEditor(created?: StockItem) {
    if (created) {
      // A failed list read after a successful save must never prompt a second POST.
      await showCreatedItem(created).catch(() =>
        router.push(`/stock-items/${created.id}`),
      );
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
          ) : !query.isPending && !rows.length ? (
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
        {rows.map((item) => (
          <tr
            key={item.id}
            ref={item.id === pinned?.id ? revealRow : undefined}
            className={item.id === highlightedId ? 'stock-added' : undefined}
          >
            <td>
              <RecordLink
                className="cell-leading"
                href={`/stock-items/${item.id}`}
              >
                <span className="cell-icon">
                  <Layers3 size={17} />
                  {item.id === highlightedId && (
                    <span className="sr-only">Just added</span>
                  )}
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
