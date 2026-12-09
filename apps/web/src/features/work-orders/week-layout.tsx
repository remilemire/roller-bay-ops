'use client';

import { SearchForm } from '@/components/ui/search-toolbar';
import { SkeletonText } from '@/components/ui/skeleton-text';
import {
  addDays,
  isDay,
  mondayOf,
  nextWeekday,
  today,
  workWeek,
} from '@/lib/calendar-dates';
import { calendarDateLabel, dayLabel, weekdayLabel } from '@/lib/format';
import { useListParams } from '@/lib/use-list-params';
import { cn } from '@/lib/utils';
import type { WorkOrder } from '@roller-bay/shared/work-orders';
import { Fragment, type ReactNode, type Ref } from 'react';
import { OrderCalendarNav } from './order-calendar-nav';
import { blindCount, orderCount, totalBlinds } from './order-totals';
export function useOrderWeek() {
  const params = useListParams();
  // On a weekend the working week ahead is the useful one.
  const thisWeek = mondayOf(nextWeekday(today()));
  const monday = isDay(params.get('week'))
    ? mondayOf(params.get('week'))
    : thisWeek;
  const days = workWeek(monday);
  const friday = days[4]!;
  return { monday, friday, days };
}
export function WeekLayout({
  period,
  summary,
  children,
}: {
  period: ReturnType<typeof useOrderWeek>;
  summary?: string;
  children?: ReactNode;
}) {
  const params = useListParams();
  const { monday, friday, days } = period;
  return (
    <>
      <OrderCalendarNav
        period="week"
        label={`${dayLabel(monday)} – ${dayLabel(friday)}, ${friday.slice(0, 4)}`}
        summary={summary ?? 'Loading…'}
        onStep={(direction) =>
          params.set({ week: addDays(monday, direction * 7) })
        }
        onToday={() => params.set({ week: '' })}
      >
        <SearchForm
          search={params.search}
          // The API caps the search at an order number's six characters.
          onSearch={(text) => params.set({ search: text.trim().slice(0, 6) })}
          placeholder="Find order number…"
        />
      </OrderCalendarNav>
      {children ?? <WeekBoard days={days} />}
    </>
  );
}
export function WeekBoard({
  days,
  tray,
  renderDay,
}: {
  days: string[];
  tray?: ReactNode;
  renderDay?: (day: string) => ReactNode;
}) {
  return (
    <>
      {tray ?? <TrayLayout />}
      <div className="week-board">
        {days.map((day) =>
          renderDay ? (
            <Fragment key={day}>{renderDay(day)}</Fragment>
          ) : (
            <DayLayout key={day} day={day} />
          ),
        )}
      </div>
    </>
  );
}
export function TrayLayout({
  orders,
  dropRef,
  isOver,
  children,
}: {
  orders?: WorkOrder[];
  dropRef?: Ref<HTMLElement>;
  isOver?: boolean;
  children?: ReactNode;
}) {
  const pending = !orders;
  return (
    <section
      ref={dropRef}
      className={cn('week-tray panel', isOver && 'is-over')}
      aria-label="To schedule"
      aria-busy={pending}
    >
      <header>
        <strong>To schedule</strong>
        <small>
          {pending ? (
            <SkeletonText />
          ) : (
            <>
              {orderCount(orders.length)} · {blindCount(totalBlinds(orders))}
            </>
          )}
        </small>
      </header>
      {pending ? <PendingOrderCard /> : children}
    </section>
  );
}
export function DayLayout({
  day,
  orders,
  dropRef,
  isOver,
  children,
}: {
  day: string;
  orders?: WorkOrder[];
  dropRef?: Ref<HTMLElement>;
  isOver?: boolean;
  children?: ReactNode;
}) {
  const pending = !orders;
  return (
    <section
      ref={dropRef}
      className={cn('week-day panel', isOver && 'is-over')}
      aria-label={calendarDateLabel(day)}
      aria-busy={pending}
      aria-current={day === today() ? 'date' : undefined}
    >
      <header>
        <div>
          <span className="week-day-name">{weekdayLabel(day)}</span>
          <strong className="week-day-date">{dayLabel(day)}</strong>
        </div>
      </header>
      <div className="week-day-body">
        {pending ? <PendingOrderCard /> : children}
      </div>
      {/* The day's totals; the week's are above the board. */}
      <footer>
        <span>
          <strong>
            {pending ? <SkeletonText width="2ch" /> : orders.length}
          </strong>{' '}
          {orders?.length === 1 ? 'order' : 'orders'}
        </span>
        <span>
          <strong>
            {pending ? <SkeletonText width="2ch" /> : totalBlinds(orders)}
          </strong>{' '}
          {orders && totalBlinds(orders) === 1 ? 'blind' : 'blinds'}
        </span>
      </footer>
    </section>
  );
}
export function WeekLoading() {
  return <WeekLayout period={useOrderWeek()} />;
}
function PendingOrderCard() {
  return (
    <ul inert aria-hidden="true">
      <li>
        <div className="order-card">
          <div>
            <div className="order-card-title">
              <strong>
                <SkeletonText width="6ch" />
              </strong>
              <span className="skeleton-badge" />
            </div>
            <small>
              <SkeletonText width="11ch" />
            </small>
          </div>
        </div>
      </li>
    </ul>
  );
}
