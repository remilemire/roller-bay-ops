'use client';
import { StockListLayout, useStockListFilter } from './list-page-layout';
import { RecordLink } from '@/components/records/record-link';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StockItem } from '@roller-bay/shared/stock-items';
import { Check, Layers3 } from 'lucide-react';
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
  const [createdId, setCreatedId] = useState<string>();
  const [createdRow, setCreatedRow] = useState<HTMLTableRowElement | null>(
    null,
  );
  const highlightTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(highlightTimer.current), []);
  useEffect(() => {
    if (!createdRow) return;
    // Let the dialog restore focus to its trigger before moving to the new link.
    const focus = setTimeout(() => {
      createdRow.querySelector('a')?.focus({ preventScroll: true });
      createdRow.scrollIntoView({ block: 'center', inline: 'nearest' });
    }, 0);
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setCreatedId(undefined), 3500);
    return () => clearTimeout(focus);
  }, [createdRow]);

  async function showCreatedItem(created: StockItem) {
    const matches = (item: StockItem) => item.id === created.id;
    if (client.getQueryData(list.queryKey)?.items.some(matches)) return true;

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
    const pageAt = (page: number) =>
      client.fetchQuery({
        ...stockList({
          ...(keepLocation && locationFilter),
          search,
          page,
          isConsumed: false,
          isVoided: false,
          isRemnant: keepRemnants || undefined,
        }),
        retry: false,
      });

    // Stock is oldest first. Verify the ID because a concurrent delivery can
    // change the last page between reads.
    const current = await pageAt(params.page);
    const last = Math.max(1, Math.ceil(current.total / current.pageSize));
    const result =
      current.items.some(matches) || last === current.page
        ? current
        : await pageAt(last);
    if (!result.items.some(matches)) return false;

    params.set({
      state: keepRemnants ? 'remnant' : 'on-hand',
      search,
      page: result.page === 1 ? null : result.page,
      ...(!keepLocation && allLocations),
    });
    return true;
  }

  async function closeEditor(created?: StockItem) {
    if (created) {
      // A failed list read after a successful save must never prompt a second POST.
      const found = await showCreatedItem(created).catch(() => false);
      if (found) setCreatedId(created.id);
      else router.push(`/stock-items/${created.id}`);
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
            ref={item.id === createdId ? setCreatedRow : undefined}
            className={item.id === createdId ? 'stock-added' : undefined}
          >
            <td>
              <RecordLink
                className="cell-leading"
                href={`/stock-items/${item.id}`}
              >
                <span className="cell-icon">
                  {item.id === createdId ? (
                    <>
                      <Check size={17} strokeWidth={2.5} />
                      <span className="sr-only">Just added</span>
                    </>
                  ) : (
                    <Layers3 size={17} />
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
