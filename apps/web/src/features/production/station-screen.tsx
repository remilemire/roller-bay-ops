'use client';
import Link from 'next/link';
import {
  StationOrderSummary,
  StationQueueLoading,
  StationsLayout,
  StationChoiceLayout,
  type StationQueueView,
} from './stations-layout';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useQuery } from '@tanstack/react-query';
import { stationSchema, type Station } from '@roller-bay/shared/users';
import { useListParams } from '@/lib/use-list-params';
import { calendarDateLabel, count, dateTimeLabel } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { ErrorNotice, Pagination } from '@/components/ui/feedback';
import {
  productionOrders,
  stationLabels,
  completionLabels,
  employeeNames,
} from './production.api';
import { CompletionAction } from './completion-action';
import { RequestRecut, RecutActions } from './recut-actions';
import { StationOrderGrid } from './station-order-grid';
export function StationsScreen() {
  return (
    <StationsLayout
      renderChoice={(station) => <StationChoice station={station} />}
      renderQueue={(station, view) => (
        <StationQueue station={station} view={view} />
      )}
    />
  );
}
function StationChoice({ station }: { station: Station }) {
  // The same first page the station opens with, so choosing it is instant.
  const queue = useQuery(
    productionOrders(station, { search: '', page: 1, view: 'queue' }),
  );
  return (
    <StationChoiceLayout
      station={station}
      total={queue.data?.total}
      failed={!!queue.error}
    />
  );
}
function StationQueue({
  station,
  view,
}: {
  station: Station;
  view: StationQueueView;
}) {
  const params = useListParams();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const query = useQuery(
    productionOrders(station, {
      search: params.search,
      page: params.page,
      view,
      ...(view === 'completed'
        ? { from: start.toISOString(), to: end.toISOString() }
        : {}),
    }),
  );
  const stamp = {
    cutting: 'cutAt',
    assembly: 'assembledAt',
    checking: 'checkedAt',
    shipping: 'shippedAt',
  } as const;
  return (
    <>
      {query.isPending ? (
        <StationQueueLoading station={station} />
      ) : query.error ? (
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <StationOrderGrid>
            {!query.data.items.length && <p>No matching orders.</p>}
            {query.data.items.map((order) => (
              <section
                className="panel station-order"
                key={order.id}
                aria-label={`Order ${order.orderNumber}`}
              >
                <div className="station-order-header">
                  <StationOrderSummary
                    number={order.orderNumber}
                    state={
                      <>
                        {stationLabels[station]}{' '}
                        {order[stamp[station]] ? 'recorded' : 'not recorded'}
                      </>
                    }
                  >
                    {count(order.quantity)}{' '}
                    {order.quantity === 1 ? 'blind' : 'blinds'} ·{' '}
                    {order.shipDate
                      ? `Ships ${calendarDateLabel(order.shipDate)}`
                      : 'Unscheduled'}
                  </StationOrderSummary>
                  {view === 'recuts' ? null : station === 'cutting' ? (
                    (order.cutAt || order.cutAwaitingRecuts) &&
                    order.worksheetNeedsCorrection ? (
                      <Button asChild>
                        <Link href={`/stations/cutting/${order.id}`}>
                          Correct returned worksheet
                        </Link>
                      </Button>
                    ) : (
                      !order.cutAt &&
                      !order.shippedAt && (
                        <CuttingChoice
                          orderId={order.id}
                          orderNumber={order.orderNumber}
                          awaitingCut={order.recuts.some(
                            (r) =>
                              r.stage === 'requested' || r.stage === 'cutting',
                          )}
                          originalSubmitted={order.cutAwaitingRecuts}
                          hasWorksheet={order.hasCuttingWorksheet}
                        />
                      )
                    )
                  ) : order.shippedAt && view === 'queue' ? null : (station ===
                      'checking' ||
                      station === 'shipping') &&
                    !order[stamp[station]] &&
                    order.recuts.some(
                      (r) => r.stage !== 'accepted' && r.stage !== 'withdrawn',
                    ) ? (
                    <span>Awaiting recut</span>
                  ) : (
                    <CompletionAction
                      station={station}
                      orderId={order.id}
                      orderNumber={order.orderNumber}
                      done={!!order[stamp[station]]}
                    />
                  )}
                </div>
                {order.note && (
                  <p className="station-order-note">
                    <span>Note</span> {order.note}
                  </p>
                )}
                {order.recuts
                  .filter((r) =>
                    view === 'recuts'
                      ? r.stage === 'requested'
                      : !['accepted', 'withdrawn'].includes(r.stage) ||
                        r.needsCorrection,
                  )
                  .map((r) => (
                    <RecutActions
                      key={r.id}
                      recut={r}
                      orderRecuts={order.recuts}
                      station={station}
                    />
                  ))}
                <div className="station-order-footer">
                  <details className="station-order-history">
                    <summary>
                      Production details ·{' '}
                      {order.completions.length
                        ? stationSchema.options
                            .filter((stage) =>
                              order.completions.some(
                                (c) => c.station === stage,
                              ),
                            )
                            .map((stage) => completionLabels[stage])
                            .join(', ')
                        : 'No stages recorded'}
                    </summary>
                    <dl className="station-history">
                      {/* Stages are independent: never infer an earlier completion
                        from a later one or turn this into a progress bar. */}
                      {stationSchema.options.map((stage) => {
                        const completion = order.completions.find(
                          (c) => c.station === stage,
                        );
                        return (
                          <div className="station-history-row" key={stage}>
                            <dt>{stationLabels[stage]}</dt>
                            <dd>
                              {completion ? (
                                <>
                                  <span>
                                    {employeeNames(completion.employees)}
                                  </span>
                                  <time dateTime={completion.completedAt}>
                                    {dateTimeLabel(completion.completedAt)}
                                  </time>
                                </>
                              ) : (
                                <span className="muted">Not recorded</span>
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </details>
                  {view !== 'recuts' && (
                    <RequestRecut
                      orderId={order.id}
                      orderNumber={order.orderNumber}
                    />
                  )}
                </div>
              </section>
            ))}
          </StationOrderGrid>
          <Pagination
            page={params.page}
            total={query.data.total}
            onPage={(page) => params.set({ page })}
          />
        </>
      )}
    </>
  );
}
function CuttingChoice({
  orderId,
  orderNumber,
  hasWorksheet,
  awaitingCut,
  originalSubmitted,
}: {
  orderId: string;
  orderNumber: string;
  hasWorksheet: boolean;
  awaitingCut: boolean;
  originalSubmitted: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (originalSubmitted)
    return awaitingCut ? (
      <span>Awaiting replacement cut</span>
    ) : (
      <CompletionAction
        station="cutting"
        orderId={orderId}
        orderNumber={orderNumber}
        done={false}
      />
    );
  return (
    <>
      <div className="inline-actions">
        <Button onClick={() => setOpen(true)}>Record cutting</Button>
      </div>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Record cutting · ${orderNumber}`}
        description="Choose how to record this order's cutting."
      >
        <div className="stack">
          {awaitingCut ? (
            <p>Cutting sign-off is waiting for replacement fabric to be cut.</p>
          ) : (
            <section className="stack">
              <h3>Sign off only</h3>
              <p>
                Mark the order cut now and credit the selected employees. No
                measurements are submitted.
              </p>
              <CompletionAction
                station="cutting"
                orderId={orderId}
                orderNumber={orderNumber}
                inline
                done={false}
              />
            </section>
          )}
          <section className="stack">
            <h3>Cutting worksheet</h3>
            <p>Follow cutting instructions and save measurements.</p>
            <div className="inline-actions">
              <Button asChild>
                <Link href={`/stations/cutting/${orderId}`}>
                  {hasWorksheet ? 'Continue worksheet' : 'Use worksheet'}
                </Link>
              </Button>
            </div>
          </section>
        </div>
      </Dialog>
    </>
  );
}
