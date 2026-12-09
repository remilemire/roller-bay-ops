import { Fragment } from 'react';
import Link from 'next/link';
import { RecordLink } from '@/components/records/record-link';
import type { CorrectionEligibility } from '@roller-bay/shared/corrections';
import { shortId } from '@/lib/format';
export function Blockers({ items }: { items: CorrectionEligibility[] }) {
  return (
    <>
      {items.flatMap((item) =>
        item.blockers.map((blocker, i) => (
          <p className="notice notice-warning" key={`${item.stockItemId}:${i}`}>
            {/* One span, so the notice's flex gap does not split the sentence. */}
            <span>
              <RecordLink href={`/stock-items/${item.stockItemId}`}>
                {shortId(item.stockItemId)}
              </RecordLink>
              : {blocker.message}
              {blocker.allocationIds.map((id) => (
                <Fragment key={id}>
                  {' '}
                  <Link href={`/allocations/${id}`}>
                    Allocation {shortId(id)}
                  </Link>
                </Fragment>
              ))}
              {blocker.stockItemIds.map((id) => (
                <Fragment key={id}>
                  {' '}
                  <RecordLink href={`/stock-items/${id}`}>
                    Stock {shortId(id)}
                  </RecordLink>
                </Fragment>
              ))}
            </span>
          </p>
        )),
      )}
    </>
  );
}
