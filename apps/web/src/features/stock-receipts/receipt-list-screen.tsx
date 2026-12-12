'use client';
import { ReceiptListLayout, useReceiptListFilter } from './list-page-layout';
import { RecordLink } from '@/components/records/record-link';
import { useQuery } from '@tanstack/react-query';
import { PackagePlus } from 'lucide-react';
import {
  Empty,
  ErrorNotice,
  Pagination,
  Status,
} from '@/components/ui/feedback';
import { keepRowsInView, useListParams } from '@/lib/use-list-params';
import { dateLabel, shortId } from '@/lib/format';
import { receiptList } from './stock-receipts.api';

export function ReceiptListScreen() {
  const params = useListParams();
  const state = useReceiptListFilter();
  const draft = state === 'draft';
  const query = useQuery({
    ...receiptList({
      search: params.search,
      page: params.page,
      state: state ?? 'submitted',
    }),
    enabled: !!state,
    ...keepRowsInView(state),
  });
  return (
    <ReceiptListLayout
      state={state}
      pending={query.isPending}
      notice={
        query.error ? (
          <ErrorNotice error={query.error} retry={() => void query.refetch()} />
        ) : !query.isPending && !query.data.items.length ? (
          <Empty title={draft ? 'No unfinished receipts' : 'No receipts yet'}>
            Record your next fabric delivery to get started.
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
              href={`/stock-receipts/${item.id}`}
            >
              <span className="cell-icon">
                <PackagePlus size={17} />
              </span>
              <span>
                <strong>
                  {item.purchaseOrderNumber ?? 'Untitled receipt'}
                </strong>
                <small>{shortId(item.id)}</small>
              </span>
            </RecordLink>
          </td>
          <td>{dateLabel(item.submittedAt ?? item.updatedAt)}</td>
          <td>
            <Status value={item.state} />
          </td>
          <td>{item.revision}</td>
        </tr>
      ))}
    </ReceiptListLayout>
  );
}
