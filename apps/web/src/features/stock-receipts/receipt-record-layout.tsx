'use client';
import { Status } from '@/components/ui/feedback';
import { RecordHeading } from '@/components/ui/record-heading';
import { RecordTable } from '@/components/ui/record-table';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { useMeasurementUnits } from '@/features/users';
import { dateLabel, shortId } from '@/lib/format';
import { fieldLabel } from '@/lib/measurements';
import { stockReceiptRecordSchema } from '@roller-bay/shared/stock-receipts';
import { RecordLink } from '@/components/records/record-link';
import { type ReactNode } from 'react';
import { z } from 'zod';
type Receipt = Exclude<
  z.infer<typeof stockReceiptRecordSchema>,
  { state: 'draft' }
>;
export function ReceiptRecordLayout({
  receipt,
  actions,
}: {
  receipt?: Receipt;
  actions?: ReactNode;
}) {
  const units = useMeasurementUnits();
  return (
    <>
      <RecordHeading
        kind="stock receipt"
        eyebrow={receipt ? 'RECEIVED FABRIC' : 'STOCK RECEIPT'}
        title={receipt?.purchaseOrderNumber}
        titleIsIdentifier
        description={
          receipt &&
          `Submitted ${dateLabel(receipt.submittedAt)} · ${shortId(receipt.id)}`
        }
      >
        {receipt && <Status value="submitted" />}
        {actions}
      </RecordHeading>
      <section className="panel">
        <div className="panel-heading">
          <h2>
            {receipt ? (
              receipt.items
                .filter((item) => !item.voidedAt)
                .reduce((sum, item) => sum + item.quantity, 0)
            ) : (
              <SkeletonText width="3ch" />
            )}{' '}
            rolls received
          </h2>
        </div>
        <RecordTable
          label="received fabric"
          columns={[
            ['Fabric', 'text'],
            ['Width', 'text'],
            ['Received length', 'text'],
            ['Quantity', 'number'],
            ['Stock items', 'text'],
          ]}
          pending={!receipt}
        >
          {receipt?.items.map((line) => (
            <tr key={line.id}>
              <td>
                {line.stockItems[0]?.fabricColorCode ?? line.fabricColorId}
              </td>
              <td>{fieldLabel(units, 'rollWidth', line.widthMm)}</td>
              <td>{fieldLabel(units, 'rollLength', line.initialLengthMm)}</td>
              <td>{line.voidedAt ? 'Voided' : line.quantity}</td>
              <td>
                <div className="inline-actions">
                  {line.stockItemIds.map((stock) => (
                    <RecordLink
                      key={stock}
                      className="text-link"
                      href={`/stock-items/${stock}`}
                    >
                      {shortId(stock)}
                    </RecordLink>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </RecordTable>
      </section>
    </>
  );
}
