'use client';
import { Button } from '@/components/ui/button';
import { PageHeading, PageHeadingContent } from '@/components/ui/feedback';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { useCurrentUser } from '@/features/auth';
import { dateLabel, shortId } from '@/lib/format';
import type { AllocationDetail } from '@roller-bay/shared/allocations';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

export function CuttingAccess({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  if (user.role === 'production' && !user.stations.includes('cutting'))
    return <p>This account is not assigned to cutting.</p>;
  return children;
}
export function CuttingWorkspaceLoading() {
  const params = useSearchParams();
  return (
    <CuttingAccess>
      <CuttingWorkspaceLayout recut={!!params.get('plan')} />
    </CuttingAccess>
  );
}
export function CuttingWorkspaceLayout({
  recut,
  orderNumber,
  children,
}: {
  recut: boolean;
  orderNumber?: string | null;
  children?: ReactNode;
}) {
  const prefix = recut ? 'Recut' : 'Cutting';
  const back = (
    <Button asChild variant="outline">
      <Link href="/stations?station=cutting">Back to cutting</Link>
    </Button>
  );
  return (
    <div className="stack station-workspace">
      {orderNumber === undefined ? (
        <>
          <span className="sr-only" role="status">
            Loading cutting worksheet…
          </span>
          <PageHeadingContent
            title={
              <>
                {prefix} · <SkeletonText width="6ch" />
              </>
            }
          >
            {back}
          </PageHeadingContent>
        </>
      ) : (
        <PageHeading
          title={
            orderNumber
              ? `${prefix} · ${orderNumber}`
              : recut
                ? 'Replacement worksheet'
                : 'Cutting sheet'
          }
        >
          {back}
        </PageHeading>
      )}
      {children ?? <CuttingPlanSummary />}
    </div>
  );
}

export function CuttingPlanSummary({
  allocation,
}: {
  allocation?: AllocationDetail;
}) {
  return (
    <p className="muted">
      Allocation {allocation ? shortId(allocation.id) : <SkeletonText />} · Plan
      revision {allocation?.revision ?? <SkeletonText width="2ch" />} · Created{' '}
      {allocation ? (
        dateLabel(allocation.createdAt)
      ) : (
        <SkeletonText width="12ch" />
      )}
    </p>
  );
}
export function WorksheetReviewLayout({
  title,
  instructions,
  children,
  resolution,
}: {
  title?: string;
  instructions?: ReactNode;
  children?: ReactNode;
  resolution?: ReactNode;
}) {
  return (
    <section className="stack">
      {title ? (
        <PageHeading title={title} />
      ) : (
        <>
          <span className="sr-only" role="status">
            Loading cutting results…
          </span>
          <PageHeadingContent
            title={
              <>
                Cutting results · <SkeletonText width="6ch" />
              </>
            }
          />
        </>
      )}
      {instructions ?? <CuttingPlanSummary />}
      <section className="panel panel-body cutting-review-results">
        <h3>Submitted measurements</h3>
        {children ?? <SkeletonText width="16ch" />}
      </section>
      {resolution}
    </section>
  );
}
