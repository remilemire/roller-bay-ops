'use client';
import { ErrorNotice } from '@/components/ui/feedback';
import { SkeletonText } from '@/components/ui/skeleton-text';
import {
  addMonths,
  isMonth,
  monthOf,
  monthWeeks,
  nextWeekday,
  today,
} from '@/lib/calendar-dates';
import { calendarDateLabel, monthLabel, weekdayLabel } from '@/lib/format';
import { useListParams } from '@/lib/use-list-params';
import { cn } from '@/lib/utils';
import type { WorkOrder } from '@roller-bay/shared/work-orders';
import Link from 'next/link';
import { AllocationWarning } from './allocation-warning';
import { OrderCalendarNav } from './order-calendar-nav';
import {
  blindCount,
  orderCount,
  orderTotals,
  totalBlinds,
} from './order-totals';
const SHOWN = 4;
export function useOrderMonth() {
  const params = useListParams();
  const thisMonth = monthOf(nextWeekday(today()));
  const month = isMonth(params.get('month')) ? params.get('month') : thisMonth;
  // Orders ship on weekdays, so the grid is Monday to Friday. Edge weeks show
  // the neighbouring months' days, and the query covers them too.
  const weeks = monthWeeks(month, true);
  return { month, weeks };
}
export function MonthLayout({
  period,
  orders,
  error,
  retry,
}: {
  period: ReturnType<typeof useOrderMonth>;
  orders?: WorkOrder[];
  error?: unknown;
  retry?: () => void;
}) {
  const { month, weeks } = period;
  const params = useListParams();
  return (
    <>
      <OrderCalendarNav
        period="month"
        label={monthLabel(month)}
        summary={
          orders
            ? orderTotals(
                // The range is by ship date, so every order here has one.
                orders.filter((order) => monthOf(order.shipDate!) === month),
              )
            : 'Loading…'
        }
        onStep={(direction) =>
          params.set({ month: addMonths(month, direction) })
        }
        onToday={() => params.set({ month: '' })}
      />
      {error ? (
        <ErrorNotice error={error} retry={retry} />
      ) : (
        <div
          className="month-grid panel"
          aria-busy={!orders}
          role="grid"
          aria-label={monthLabel(month)}
        >
          <div role="row">
            {weeks[0]!.map((day) => (
              <span key={day} role="columnheader">
                {weekdayLabel(day)}
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0]} role="row">
              {week.map((day) => {
                const dayOrders = (orders ?? [])
                  .filter((order) => order.shipDate === day)
                  .sort((a, b) => a.orderNumber.localeCompare(b.orderNumber));
                return (
                  <div
                    key={day}
                    role="gridcell"
                    aria-label={calendarDateLabel(day)}
                    aria-current={day === today() ? 'date' : undefined}
                    className={cn(
                      'month-day',
                      monthOf(day) !== month && 'is-outside',
                    )}
                  >
                    <header>
                      <span className="month-day-number">
                        {Number(day.slice(8))}
                      </span>
                      {dayOrders.length > 0 && (
                        <small>
                          {orderCount(dayOrders.length)} ·{' '}
                          {blindCount(totalBlinds(dayOrders))}
                        </small>
                      )}
                    </header>
                    {!orders && <SkeletonText width="6ch" />}
                    <ul>
                      {dayOrders.slice(0, SHOWN).map((order) => (
                        <li key={order.id}>
                          <Link
                            href={`/work-orders/${order.id}`}
                            className={`month-order status-${order.status}`}
                            title={[blindCount(order.quantity), order.note]
                              .filter(Boolean)
                              .join(' · ')}
                          >
                            {order.orderNumber}
                            <AllocationWarning order={order} />
                            <span className="sr-only">, {order.status}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {dayOrders.length > SHOWN && (
                      <Link
                        className="text-link"
                        href={`/work-orders?view=week&week=${day}`}
                      >
                        +{dayOrders.length - SHOWN} more
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function MonthLoading() {
  return <MonthLayout period={useOrderMonth()} />;
}
