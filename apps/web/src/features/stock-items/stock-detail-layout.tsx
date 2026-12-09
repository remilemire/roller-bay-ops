'use client';
import { Status } from '@/components/ui/feedback';
import { InfoTip } from '@/components/ui/info-tip';
import { RecordHeading } from '@/components/ui/record-heading';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { useMeasurementUnits } from '@/features/users';
import { dateLabel, shortId } from '@/lib/format';
import { fieldLabel, measurementHelp } from '@/lib/measurements';
import type { StockItem } from '@roller-bay/shared/stock-items';
import { RecordLink } from '@/components/records/record-link';
import { type ReactNode } from 'react';
export function StockDetailLayout({
  item,
  actions,
}: {
  item?: StockItem;
  actions?: ReactNode;
}) {
  return (
    <>
      <RecordHeading
        kind="stock item"
        eyebrow={item ? `STOCK ITEM · ${shortId(item.id)}` : 'STOCK ITEM'}
        title={item?.fabricColorCode}
        titleIsIdentifier
        description={item?.id}
      >
        {actions}
      </RecordHeading>
      <StockDetails item={item} />
    </>
  );
}
function StockDetails({ item }: { item?: StockItem }) {
  const units = useMeasurementUnits();
  const details: [label: string, value: string | undefined, help?: string][] = [
    ['Width', item && fieldLabel(units, 'rollWidth', item.widthMm)],
    [
      'Remaining length',
      item && fieldLabel(units, 'rollLength', item.remainingLengthMm),
    ],
    [
      'Initial length',
      item && fieldLabel(units, 'rollLength', item.initialLengthMm),
    ],
    [
      'Location',
      item && `${item.zoneName} / ${item.sectionLabel} / ${item.locationLabel}`,
    ],
    ['Manufacturer', item?.manufacturerName],
    ['Material', item?.materialName],
    [
      'Tube outer diameter',
      !item
        ? undefined
        : item.tubeOuterDiameterMm === null
          ? 'Not measured'
          : fieldLabel(units, 'tubeDiameter', item.tubeOuterDiameterMm),
      measurementHelp.tubeDiameter,
    ],
    [
      'Radial depth',
      !item
        ? undefined
        : item.radialDepthMm === null
          ? 'Not measured'
          : fieldLabel(units, 'radialDepth', item.radialDepthMm),
      measurementHelp.radialDepth,
    ],
    ['Created', item && dateLabel(item.createdAt)],
  ];
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Fabric details</h2>
        {item ? (
          <Status
            value={
              item.voidedAt
                ? 'voided'
                : item.consumedAt
                  ? 'consumed'
                  : item.isRemnant
                    ? 'remnant'
                    : item.isUsed
                      ? 'used-roll'
                      : 'new-roll'
            }
          />
        ) : (
          <span className="skeleton-badge" />
        )}
      </div>
      <div className="panel-body stack">
        <div className="details-grid">
          {details.map(([label, value, help]) => (
            <div key={label}>
              <div className="detail-label">
                {label}
                {item && help && <InfoTip text={help} />}
              </div>
              <div className="detail-value">{value ?? <SkeletonText />}</div>
            </div>
          ))}
        </div>
        {item?.sourceStockItemId && (
          <p className="muted">
            Created from{' '}
            <RecordLink
              className="text-link"
              href={`/stock-items/${item.sourceStockItemId}`}
            >
              {shortId(item.sourceStockItemId)}
            </RecordLink>
          </p>
        )}
        <p className="muted">
          Remaining roll length is calculated from its measurements.
          Reservations are managed through allocations.
        </p>
      </div>
    </section>
  );
}
