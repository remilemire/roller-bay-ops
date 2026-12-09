'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Plus, Sparkles } from 'lucide-react';
import type { FormEventHandler } from 'react';
import { type ReactNode } from 'react';
export function AllocationEditorLayout({
  active = false,
  revision,
  orderNumber,
  notices,
  onSubmit,
  busy = true,
  onAddOrder,
  orderPicker,
  editors,
  children,
}: {
  active?: boolean;
  revision?: number;
  orderNumber?: string | null;
  notices?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  busy?: boolean;
  onAddOrder?: () => void;
  orderPicker?: ReactNode;
  editors?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <PageHeading
        eyebrow={
          active
            ? 'EDIT ACTIVE PLAN'
            : revision !== undefined
              ? `SHARED DRAFT · REVISION ${revision}`
              : 'FROM ORDER TO CUTTING PLAN'
        }
        title={`${active ? 'Replan' : 'Allocate'} ${orderNumber ?? 'order'}`}
        description="Enter the order's blinds, then generate a cutting plan or build one by hand."
      />
      {notices}
      <form onSubmit={onSubmit} aria-busy={!onSubmit}>
        <fieldset disabled={busy} className="form-fieldset">
          <div className="stack">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Order</h2>
                  <p>
                    {active
                      ? 'A plan stays with its order.'
                      : 'Orders with no allocation yet.'}
                  </p>
                </div>
                {!active && (onAddOrder || !onSubmit) && (
                  <Button variant="outline" type="button" onClick={onAddOrder}>
                    <Plus size={16} />
                    Add order
                  </Button>
                )}
              </div>
              <div className="panel-body">
                {orderPicker ?? (
                  <Field label="Order">
                    <Input disabled />
                  </Field>
                )}
              </div>
            </section>
            {editors ?? (
              <>
                <BlindsPanel />
                <PlanPanel />
              </>
            )}
          </div>
        </fieldset>
        {children}
      </form>
    </>
  );
}
export function BlindsPanel({
  actions,
  children,
}: {
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Blinds</h2>
          <p>
            In finished sizes. The configured drop allowance is added
            automatically.
          </p>
        </div>
        {actions ?? <AddBlind />}
      </div>
      <div className="panel-body">{children ?? <EmptyBlinds />}</div>
    </section>
  );
}
export function PlanPanel({
  actions,
  children,
}: {
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Cutting plan</h2>
          <p>
            Each cut comes from one stock item. Blinds are arranged left to
            right within it, and its length follows the longest blind plus the
            drop allowance.
          </p>
        </div>
        {actions}
      </div>
      <div className="panel-body">{children ?? <PlanStart />}</div>
    </section>
  );
}

export function AddBlind({ onClick }: { onClick?: () => void }) {
  return (
    <Button variant="outline" type="button" onClick={onClick}>
      <Plus size={16} />
      Add blind
    </Button>
  );
}
export function EmptyBlinds() {
  return <p className="muted">Add the order&apos;s first blind.</p>;
}
export function PlanStart({
  onGenerate,
  onAddCut,
}: {
  onGenerate?: () => void;
  onAddCut?: () => void;
}) {
  return (
    <div className="plan-start">
      <div className="plan-option">
        <Sparkles size={18} />
        <strong>Generate a plan</strong>
        <p>
          Proposes cuts from the required blinds and the stock on hand. You can
          adjust the result before saving.
        </p>
        <Button type="button" onClick={onGenerate}>
          Generate plan
        </Button>
      </div>
      <span className="plan-or" aria-hidden="true">
        or
      </span>
      <div className="plan-option">
        <Plus size={18} />
        <strong>Build it by hand</strong>
        <p>Choose each stock item and assign blinds to it.</p>
        <Button type="button" variant="outline" onClick={onAddCut}>
          Add cut
        </Button>
      </div>
    </div>
  );
}
