'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import { Field, TextField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { MeasurementField } from '@/components/ui/measurement-field';
import { useMeasurementUnits } from '@/features/users';
import { fieldSuffix } from '@/lib/measurements';
import type { MeasurementUnits } from '@roller-bay/shared/users';
import { Plus, Trash2 } from 'lucide-react';
import type { FormEventHandler, ReactNode } from 'react';
import type { FieldErrors } from 'react-hook-form';
import { emptyReceiptLine, type ReceiptForm } from './receipt-form';
export function ReceiptEditorLayout({
  revision,
  onSubmit,
  busy = true,
  purchaseOrder,
  onAddLine,
  lines,
  children,
}: {
  revision?: number;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  busy?: boolean;
  purchaseOrder?: ReactNode;
  onAddLine?: () => void;
  lines?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <PageHeading
        eyebrow={
          revision !== undefined
            ? `SHARED DRAFT · REVISION ${revision}`
            : 'INCOMING FABRIC'
        }
        title={revision !== undefined ? 'Receipt draft' : 'New stock receipt'}
        description="Save as you go. Stock is created only when you submit the receipt."
      />
      <form onSubmit={onSubmit} aria-busy={!onSubmit}>
        <fieldset className="stack form-fieldset" disabled={busy}>
          <section className="panel">
            <div className="panel-body">
              {purchaseOrder ?? (
                <Field label="Purchase-order number" hint="5 digits">
                  <Input disabled value="" readOnly />
                </Field>
              )}
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Received fabric</h2>
                <p>
                  One line per color, size, and destination. Quantity creates
                  individual rolls.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={onAddLine}>
                <Plus size={16} />
                Add line
              </Button>
            </div>
            <div className="panel-body">{lines ?? <PendingReceiptLine />}</div>
          </section>
          {children}
        </fieldset>
      </form>
    </>
  );
}

type ReceiptLine = ReceiptForm['items'][number];
function PendingReceiptLine() {
  const units = useMeasurementUnits();
  return (
    <ReceiptLineLayout index={0} units={units} value={emptyReceiptLine()} />
  );
}
export function ReceiptLineLayout({
  index,
  units,
  value,
  errors,
  onChange,
  onRemove,
  color,
  destination,
}: {
  index: number;
  units: MeasurementUnits;
  value: ReceiptLine;
  errors?: FieldErrors<ReceiptLine>;
  onChange?: (name: keyof ReceiptLine, value: string) => void;
  onRemove?: () => void;
  color?: ReactNode;
  destination?: ReactNode;
}) {
  return (
    <div className="form-row">
      <div className="form-row-header">
        <strong>Roll group {index + 1}</strong>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove receipt line ${index + 1}`}
          onClick={onRemove}
        >
          <Trash2 size={16} />
        </Button>
      </div>
      {color ?? (
        <Field label="Color">
          <Input disabled value="" readOnly />
        </Field>
      )}
      <MeasurementField
        label={`Width (${fieldSuffix(units, 'rollWidth')})`}
        unit={fieldSuffix(units, 'rollWidth')}
        value={value.width}
        onChange={(v) => onChange?.('width', v)}
        error={errors?.width?.message}
      />
      <MeasurementField
        label={`Length per roll (${fieldSuffix(units, 'rollLength')})`}
        unit={fieldSuffix(units, 'rollLength')}
        value={value.length}
        onChange={(v) => onChange?.('length', v)}
        error={errors?.length?.message}
      />
      <TextField
        label="Quantity"
        type="number"
        value={value.quantity}
        onChange={(v) => onChange?.('quantity', v)}
        error={errors?.quantity?.message}
      />
      <div className="span-full">
        {destination ?? (
          <Field label="Destination">
            <Input disabled value="" readOnly />
          </Field>
        )}
      </div>
    </div>
  );
}
