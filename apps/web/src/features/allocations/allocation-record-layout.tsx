'use client';
import { useMeasurementUnits } from '@/features/users';
import { fieldLabel, measurementHelp } from '@/lib/measurements';
import { RecordTable } from '@/components/ui/record-table';
import { Status } from '@/components/ui/feedback';
import { RecordHeading } from '@/components/ui/record-heading';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { dateLabel, shortId } from '@/lib/format';
import { type AllocationDetail } from '@roller-bay/shared/allocations';
import { type ReactNode } from 'react';
export function AllocationRecordLayout({
  allocation,
  actions,
  notices,
  cuts,
  children,
}: {
  allocation?: AllocationDetail;
  actions?: ReactNode;
  notices?: ReactNode;
  cuts?: ReactNode;
  children?: ReactNode;
}) {
  const units = useMeasurementUnits();
  return (
    <>
      <RecordHeading
        kind="allocation"
        eyebrow={
          allocation
            ? `${allocation.isRecut ? 'RECUT' : 'ALLOCATION'} · ${shortId(allocation.id)}`
            : 'ALLOCATION'
        }
        title={allocation?.orderNumber}
        description={
          allocation &&
          `Created ${dateLabel(allocation.createdAt)} · Revision ${allocation.revision}`
        }
      >
        {actions}
      </RecordHeading>
      {notices}
      <div className="stack">
        <section className="panel">
          <div className="panel-heading">
            <h2>Cutting plan</h2>
            {allocation ? (
              <Status value={allocation.state} />
            ) : (
              <span className="skeleton-badge" />
            )}
          </div>
          <div className="panel-body">
            {cuts ?? (
              <div className="plan-cut">
                <h3>
                  <SkeletonText />
                </h3>
                <SkeletonText width="22ch" />
              </div>
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Required blinds</h2>
          </div>
          <RecordTable
            label="required blinds"
            pending={!allocation}
            columns={[
              ['Blind', 'text'],
              ['Width', 'number'],
              ['Finished drop', 'number', measurementHelp.finishedDrop],
              ['Drop allowance', 'number', measurementHelp.dropAllowance],
              ['Quantity', 'number'],
            ]}
          >
            {allocation?.requirements.map((r, i) => (
              <tr key={r.id}>
                <td>Blind {i + 1}</td>
                <td>{fieldLabel(units, 'blindWidth', r.widthMm)}</td>
                <td>{fieldLabel(units, 'finishedDrop', r.lengthMm)}</td>
                <td>
                  {fieldLabel(units, 'dropAllowance', r.lengthAllowanceMm)}
                </td>
                <td>{r.quantity}</td>
              </tr>
            ))}
          </RecordTable>
        </section>
        {children}
      </div>
    </>
  );
}
