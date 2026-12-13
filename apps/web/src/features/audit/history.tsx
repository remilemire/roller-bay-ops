'use client';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { RecordLink } from '@/components/records/record-link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  historySchema,
  type AuditRecordType,
  type AuditChange,
} from '@roller-bay/shared/audit';
import type { MeasurementUnits } from '@roller-bay/shared/users';
import { api } from '@/lib/api';
import { dateTimeLabel, shortId } from '@/lib/format';
import { useMeasurementUnits } from '@/features/users';
import { Loading, ErrorNotice, Pagination } from '@/components/ui/feedback';
import { RecordValues } from '@/components/records/record-values';
import { orderRecuts, RecutSummary, recutActionLabel } from './recut-history';

// Only records with detail pages can be opened from history.
const detailTypes = new Set<AuditRecordType>([
  'allocations',
  'stock-items',
  'stock-receipts',
  'work-orders',
]);

function RelatedRecords({
  changes,
  id,
}: {
  changes: AuditChange[];
  id: string;
}) {
  if (changes.length < 2) return null;
  const related = changes.filter(
    (change) => change.recordId !== id && change.recordType !== 'recuts',
  );
  if (!related.length) return null;
  return (
    <details>
      <summary>Related records</summary>
      <ul>
        {related.map(({ recordType, recordId }) => {
          const label = `${recordType} · ${shortId(recordId)}`;
          return (
            <li key={`${recordType}:${recordId}`}>
              {detailTypes.has(recordType) ? (
                <RecordLink
                  className="text-link"
                  href={`/${recordType}/${recordId}`}
                >
                  {label}
                </RecordLink>
              ) : (
                label
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function SnapshotComparison({
  before,
  after,
  units,
  section,
}: {
  before: unknown;
  after: unknown;
  units: MeasurementUnits;
  section?: string;
}) {
  return (
    <div className="audit-change">
      <div>
        <h3>Before</h3>
        <RecordValues units={units} value={before} section={section} />
      </div>
      <div>
        <h3>After</h3>
        <RecordValues units={units} value={after} section={section} />
      </div>
    </div>
  );
}

function AuditTime({ value }: { value: string }) {
  return <time dateTime={value}>{dateTimeLabel(value)}</time>;
}
export function History({ type, id }: { type: AuditRecordType; id: string }) {
  const [page, setPage] = useState(1);
  const units = useMeasurementUnits();
  const query = useQuery({
    queryKey: ['history', type, id, page],
    queryFn: ({ signal }) =>
      api(`/${type}/${id}/history?page=${page}`, historySchema, { signal }),
  });
  return (
    <section className="panel history no-print">
      <div className="panel-heading">
        <h2>History</h2>
      </div>
      <div className="panel-body">
        {query.isPending ? (
          <Loading label="Loading history…">
            <details>
              <summary>
                <SkeletonText width="16ch" /> — <SkeletonText /> ·{' '}
                <SkeletonText width="14ch" />
              </summary>
            </details>
          </Loading>
        ) : query.error ? (
          <ErrorNotice error={query.error} retry={() => void query.refetch()} />
        ) : (
          <>
            {!query.data?.items.length && (
              <p className="muted">
                No recorded history. Changes made before audit tracking began
                are not available.
              </p>
            )}
            {query.data?.items.map((event) => {
              const recuts =
                type === 'work-orders' ? orderRecuts(event.changes, id) : [];
              const showReason =
                event.reason &&
                !(
                  event.action === 'recut.requested' &&
                  recuts[0]?.after.reason === event.reason
                );
              return (
                <details key={event.id}>
                  <summary>
                    {recutActionLabel(event.action, recuts.length) ??
                      event.action
                        .replaceAll('.', ' · ')
                        .replaceAll('-', ' ')}{' '}
                    — {event.actorName} · <AuditTime value={event.createdAt} />
                  </summary>
                  {showReason && (
                    <p>
                      <strong>
                        {event.action === 'recut.withdrawn'
                          ? 'Withdrawal reason'
                          : 'Reason'}
                        :
                      </strong>{' '}
                      {event.reason}
                    </p>
                  )}
                  {event.changes
                    .filter((c) => c.recordType === type && c.recordId === id)
                    .map((change, i) => (
                      <SnapshotComparison
                        key={i}
                        before={change.before?.value}
                        after={change.after?.value}
                        units={units}
                      />
                    ))}
                  {recuts.map(({ before, after }) => (
                    <SnapshotComparison
                      key={after.id}
                      before={before}
                      after={after}
                      units={units}
                      section="recuts"
                    />
                  ))}
                  {recuts.length > 0 && (
                    <details>
                      <summary>Recut summary</summary>
                      <RecutSummary recuts={recuts} units={units} />
                    </details>
                  )}
                  <RelatedRecords changes={event.changes} id={id} />
                </details>
              );
            })}
          </>
        )}
      </div>
      {query.data && (
        <Pagination page={page} total={query.data.total} onPage={setPage} />
      )}
    </section>
  );
}
