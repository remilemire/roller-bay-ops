'use client';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Loading, PageHeading } from '@/components/ui/feedback';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { useCanManage, useCurrentUser } from '@/features/auth';
import { count } from '@/lib/format';
import { useListParams } from '@/lib/use-list-params';
import { useRememberedParam } from '@/lib/use-remembered-param';
import { stationSchema, type Station } from '@roller-bay/shared/users';
import {
  ArrowRight,
  ClipboardCheck,
  Scissors,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Fragment } from 'react';
import { stationLabels } from './production.api';
export function StationsLayout({
  renderQueue,
  renderChoice,
}: {
  renderQueue?: (station: Station, view: StationQueueView) => ReactNode;
  renderChoice?: (station: Station) => ReactNode;
}) {
  const user = useCurrentUser();
  const canManage = useCanManage();
  const allowed =
    user.role === 'production' ? user.stations : stationSchema.options;
  // Completions are credited to the open station, so accounts with a choice
  // pick one explicitly, and this browser reopens the last one picked; an
  // unassigned or unknown station asks again. An account with one station
  // has nothing to pick or remember.
  const remembered = useRememberedParam(
    'station',
    'roller-bay-station',
    allowed.length > 1 ? allowed : [],
    undefined,
    !!renderQueue,
  );
  const station = allowed.length === 1 ? allowed[0] : remembered.value;
  const officeActions = (user.role === 'staff' || canManage) && (
    <>
      {canManage && (
        <Button asChild variant="outline">
          <Link href="/stations/employees">Manage employees</Link>
        </Button>
      )}
      <Button asChild variant="outline">
        <Link href="/stations/review">Review cutting results</Link>
      </Button>
    </>
  );
  if (!allowed.length)
    return (
      <>
        <PageHeading title="Stations" />
        <p>An admin must assign this account to a station in Users.</p>
      </>
    );
  if (!station)
    return (
      <div className="station-workspace">
        <PageHeading title="Stations">{officeActions}</PageHeading>
        <nav className="station-choices" aria-label="Choose station">
          {stationSchema.options
            .filter((value) => allowed.includes(value))
            .map((value) => (
              <Fragment key={value}>
                {renderChoice ? (
                  renderChoice(value)
                ) : (
                  <StationChoiceLayout station={value} />
                )}
              </Fragment>
            ))}
        </nav>
      </div>
    );
  return (
    <div className="station-workspace">
      <PageHeading title={`${stationLabels[station]} station`}>
        {allowed.length > 1 && (
          <Button asChild variant="outline">
            <Link href="/stations" onClick={remembered.forget}>
              Change station
            </Link>
          </Button>
        )}
        {officeActions}
      </PageHeading>
      <QueueLayout key={station} station={station} renderQueue={renderQueue} />
    </div>
  );
}

function QueueLayout({
  station,
  renderQueue,
}: {
  station: Station;
  renderQueue?: (station: Station, view: StationQueueView) => ReactNode;
}) {
  const params = useListParams();
  const canAssign =
    useCurrentUser().role !== 'production' && station === 'cutting';
  const view =
    canAssign && params.get('view') === 'recuts'
      ? 'recuts'
      : params.get('view') === 'completed'
        ? 'completed'
        : params.get('view') === 'all' || params.search
          ? 'all'
          : 'queue';
  return (
    <div className="stack station-queue">
      <SearchToolbar
        inert={!renderQueue}
        search={params.search}
        onSearch={(search) =>
          params.set({ search: search.replace(/\D/g, '').slice(0, 6), page: 1 })
        }
        placeholder="Search order number…"
        inputMode="numeric"
        maxLength={6}
      >
        <SegmentedControl
          label="Order view"
          value={view}
          options={[
            { value: 'queue', label: 'Work queue' },
            { value: 'completed', label: 'Completed today' },
            { value: 'all', label: 'All allocated orders' },
            ...(canAssign
              ? [{ value: 'recuts' as const, label: 'Awaiting fabric' }]
              : []),
          ]}
          onChange={(value) => params.set({ view: value, search: '', page: 1 })}
        />
      </SearchToolbar>
      {renderQueue ? (
        renderQueue(station, view)
      ) : (
        <StationQueueLoading station={station} />
      )}
    </div>
  );
}
export type StationQueueView = 'queue' | 'recuts' | 'all' | 'completed';
export function StationChoiceLayout({
  station,
  total,
  failed,
}: {
  station: Station;
  total?: number;
  failed?: boolean;
}) {
  const Icon = stationIcons[station];

  return (
    <Link
      href={`/stations?station=${station}`}
      className="panel station-choice summary-glass"
    >
      <span className="stat-icon">
        <Icon size={20} />
      </span>
      <span className="station-choice-text">
        <span className="station-choice-name">{stationLabels[station]}</span>
        <span className="station-choice-note">
          {failed
            ? 'Queue unavailable'
            : total === undefined
              ? 'Loading queue…'
              : total === 0
                ? 'Queue clear'
                : `${count(total)} ${total === 1 ? 'order' : 'orders'} in queue`}
        </span>
      </span>
      <ArrowRight size={17} className="station-choice-arrow" />
    </Link>
  );
}

export const stationIcons: Record<Station, LucideIcon> = {
  cutting: Scissors,
  assembly: Wrench,
  checking: ClipboardCheck,
  shipping: Truck,
};

export function StationQueueLoading({ station }: { station: Station }) {
  return (
    <Loading label="Loading station orders…">
      <div className="station-orders">
        {[0, 1].map((row) => (
          <section className="panel station-order" key={row}>
            <div className="station-order-header">
              <StationOrderSummary
                number={<SkeletonText width="6ch" />}
                state={
                  <>
                    {stationLabels[station]} <SkeletonText width="7ch" />
                  </>
                }
              >
                <SkeletonText width="4ch" /> blinds ·{' '}
                <SkeletonText width="12ch" />
              </StationOrderSummary>
            </div>
            <div className="station-order-footer">
              <span className="station-order-history">
                Production details · <SkeletonText />
              </span>
            </div>
          </section>
        ))}
      </div>
    </Loading>
  );
}
export function StationOrderSummary({
  number,
  state,
  children,
}: {
  number: ReactNode;
  state: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="station-order-summary">
      <div className="station-order-identity">
        <h2>{number}</h2>
        <span className="station-order-state">{state}</span>
      </div>
      <p className="station-order-meta">{children}</p>
    </div>
  );
}
