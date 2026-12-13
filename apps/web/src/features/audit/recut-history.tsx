import type { AuditChange, AuditSnapshot } from '@roller-bay/shared/audit';
import type { MeasurementUnits } from '@roller-bay/shared/users';
import { RecordLink } from '@/components/records/record-link';
import { RecordValues } from '@/components/records/record-values';
import { employeeNames, recutStageLabel } from '@/features/production';
import { fieldLabel } from '@/lib/measurements';

type RecutSnapshot = Extract<AuditSnapshot, { type: 'recuts' }>['value'];
type RecutChange = {
  before?: RecutSnapshot;
  after: RecutSnapshot;
};

export function orderRecuts(
  changes: AuditChange[],
  orderId: string,
): RecutChange[] {
  return changes.flatMap(({ recordType, before, after }) => {
    if (
      recordType !== 'recuts' ||
      after?.type !== 'recuts' ||
      after.value.workOrderId !== orderId
    )
      return [];
    return [
      {
        before: before?.type === 'recuts' ? before.value : undefined,
        after: after.value,
      },
    ];
  });
}

export function recutActionLabel(action: string, count: number) {
  const subject = count > 1 ? 'Recuts' : 'Recut';
  switch (action) {
    case 'recut.requested':
      return 'Recut requested';
    case 'recut.assigned':
      return `${subject} assigned to fabric`;
    case 'recut.cut':
      return `${subject} cut`;
    case 'recut.assembled':
      return 'Recut assembled';
    case 'recut.accepted':
      return 'Recut accepted';
    case 'recut.withdrawn':
      return 'Recut withdrawn';
  }
}

export function RecutSummary({
  recuts,
  units,
}: {
  recuts: RecutChange[];
  units: MeasurementUnits;
}) {
  // Withdrawing one recut can move its peers to a different plan or back to the queue.
  const groups = Map.groupBy(recuts, ({ before, after }) =>
    [before?.stage, after.stage, before?.allocationId, after.allocationId].join(
      ':',
    ),
  );
  return Array.from(groups, ([key, changes]) => {
    const { before, after } = changes[0]!;
    const previousPlan = before?.allocationId;
    const status =
      before && before.stage !== after.stage
        ? `${recutStageLabel[before.stage]} → ${recutStageLabel[after.stage]}`
        : recutStageLabel[after.stage];
    return (
      <div key={key}>
        <ol className="audit-list" aria-label="Recuts">
          {changes.map(({ after: recut }) => (
            <li key={recut.id}>
              <RecordValues
                units={units}
                value={{
                  fabric: `${recut.quantity} × ${recut.fabricColorCode}`,
                  dimensions: `${fieldLabel(units, 'blindWidth', recut.widthMm)} × ${fieldLabel(units, 'finishedDrop', recut.lengthMm)}`,
                  reason: recut.reason,
                  ...(recut.employees?.length && {
                    employees: employeeNames(recut.employees),
                  }),
                }}
              />
            </li>
          ))}
        </ol>
        <RecordValues units={units} value={{ status }} />
        <div className="inline-actions">
          {previousPlan && previousPlan !== after.allocationId && (
            <RecordLink
              className="text-link"
              href={`/allocations/${previousPlan}`}
            >
              Previous allocation
            </RecordLink>
          )}
          {after.allocationId && (
            <RecordLink
              className="text-link"
              href={`/allocations/${after.allocationId}`}
            >
              View allocation
            </RecordLink>
          )}
        </div>
      </div>
    );
  });
}
