'use client';
import { CuttingSheet } from './cutting-sheet-layout';
import Link from 'next/link';
import type { z } from 'zod';
import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type {
  AllocationDetail,
  allocationDraftSchema,
} from '@roller-bay/shared/allocations';
import { ErrorNotice } from '@/components/ui/feedback';
import { allocationDetail } from './allocations.api';

/**
 * The plan a cutting station froze when it began, if any. Production owns the
 * worksheet; the route supplies its query so this screen can print from it.
 */
export type SavedWorksheetQuery = (
  workOrderId: string,
  planId?: string,
) => UseQueryOptions<{
  allocationId: string;
  snapshot: AllocationDetail;
} | null>;
export function CuttingSheetScreen({
  id,
  savedWorksheet,
}: {
  id: string;
  savedWorksheet: SavedWorksheetQuery;
}) {
  const query = useQuery(allocationDetail(id));
  if (query.isPending) return <CuttingSheet />;
  if (!query.data)
    return (
      <ErrorNotice error={query.error} retry={() => void query.refetch()} />
    );
  return (
    <AvailableCuttingSheet
      record={query.data}
      savedWorksheet={savedWorksheet}
    />
  );
}
function AvailableCuttingSheet({
  record,
  savedWorksheet,
}: {
  record: AllocationDetail | z.infer<typeof allocationDraftSchema>;
  savedWorksheet: SavedWorksheetQuery;
}) {
  const query = useQuery(
    record.state !== 'draft' && record.isRecut
      ? savedWorksheet(record.workOrderId, record.id)
      : savedWorksheet(record.workOrderId),
  );
  if (query.data && query.data.allocationId === record.id)
    return <CuttingSheet allocation={query.data.snapshot} />;
  const id = record.id;
  // Drafts may be incomplete, and once results are recorded the embedded
  // stock rows already hold post-cut balances, so only active plans print.
  if (record.state !== 'active')
    return (
      <div className="notice notice-info">
        <span>
          {record.state === 'draft'
            ? 'Drafts have no cutting sheet. Confirm the allocation first.'
            : `This allocation is ${record.state}; its cutting sheet is no longer available.`}{' '}
          <Link className="text-link" href={`/allocations/${id}`}>
            Back to allocation
          </Link>
        </span>
      </div>
    );
  return <CuttingSheet allocation={record} />;
}
