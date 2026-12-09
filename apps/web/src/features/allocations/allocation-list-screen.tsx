'use client';
import {
  AllocationListLayout,
  useAllocationListFilter,
} from './list-page-layout';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Empty,
  ErrorNotice,
  Pagination,
  Status,
  Flag,
} from '@/components/ui/feedback';
import { keepRowsInView, useListParams } from '@/lib/use-list-params';
import { dateLabel, shortId } from '@/lib/format';
import { allocationList } from './allocations.api';

// Allocations open on the work in hand; `all` adds drafts and finished work.

export function AllocationListScreen() {
  const params = useListParams();
  const state = useAllocationListFilter();
  const query = useQuery({
    ...allocationList({
      search: params.search,
      page: params.page,
      state: state === 'all' ? '' : (state ?? ''),
    }),
    enabled: !!state,
    ...keepRowsInView(state),
  });
  return (
    <AllocationListLayout
      state={state}
      pending={query.isPending}
      notice={
        query.error ? (
          <ErrorNotice error={query.error} retry={() => void query.refetch()} />
        ) : !query.isPending && !query.data.items.length ? (
          <Empty title="No allocations here yet">
            Start with the blinds your next order needs.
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
            <Link className="cell-leading" href={`/allocations/${item.id}`}>
              <span className="cell-icon">
                <Scissors size={17} />
              </span>
              <span>
                <strong>{item.orderNumber ?? 'Untitled allocation'}</strong>
                <small>{shortId(item.id)}</small>
              </span>
            </Link>
          </td>
          <td>{dateLabel(item.updatedAt)}</td>
          <td>
            <Status value={item.state} />
            {item.needsReplanning && <Flag>Needs replanning</Flag>}
          </td>
          <td className="table-actions">
            {item.state === 'active' && (
              <Button asChild variant="ghost" size="sm">
                <Link
                  href={`/allocations/${item.id}?action=record-cutting-results`}
                  aria-label={`Record cutting results for allocation ${item.orderNumber ?? shortId(item.id)}`}
                >
                  Record cutting results
                </Link>
              </Button>
            )}
          </td>
        </tr>
      ))}
    </AllocationListLayout>
  );
}
