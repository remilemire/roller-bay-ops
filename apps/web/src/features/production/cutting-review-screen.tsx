'use client';
import { CuttingReviewPageLayout } from './review-page-layout';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/feedback';
import { dateTimeLabel } from '@/lib/format';
import { worksheets, employeeNames } from './production.api';

export function CuttingReviewScreen() {
  const query = useQuery(worksheets());
  return (
    <CuttingReviewPageLayout
      pending={query.isPending}
      notice={
        query.error ? (
          <ErrorNotice error={query.error} retry={() => void query.refetch()} />
        ) : null
      }
      footer={
        !query.error &&
        !query.isPending &&
        !query.data.length && (
          <p className="panel-body">No cutting results awaiting review.</p>
        )
      }
    >
      {query.data?.map((s) => (
        <tr key={s.id}>
          <td>
            {s.orderNumber}
            {s.isRecut ? ' · Recut' : ''}
          </td>
          <td className="table-cell-wrap">{employeeNames(s.employees)}</td>
          <td>{dateTimeLabel(s.startedAt)}</td>
          <td>{s.submittedAt ? 'Awaiting review' : 'Incomplete'}</td>
          <td className="table-actions">
            <Button asChild variant="ghost" size="sm">
              <Link href={`/stations/review/${s.id}`}>Open</Link>
            </Button>
          </td>
        </tr>
      ))}
    </CuttingReviewPageLayout>
  );
}
