'use client';
import { StockListLayout, useStockListFilter } from './list-page-layout';
import { RecordLink } from '@/components/records/record-link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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

export function StockScreen() {
  const params = useListParams();
  const units = useMeasurementUnits();
  const state = useStockListFilter();
  const query = useQuery({
    ...stockList({
      search: params.search,
      page: params.page,
      isConsumed: state === 'consumed',
      isVoided: state === 'voided',
      // Remnants on hand: consumed and voided remnants sit under those tabs.
      isRemnant: state === 'remnant' || undefined,
    }),
    enabled: !!state,
    ...keepRowsInView(state),
  });
  const [adding, setAdding] = useState(false);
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
              Try another search, or receive your first delivery.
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
          <tr key={item.id}>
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
      {adding && <StockEditor close={() => setAdding(false)} />}
    </>
  );
}
