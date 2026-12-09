'use client';
import { RecordTable } from '@/components/ui/record-table';
import { SkeletonText } from '@/components/ui/skeleton-text';
import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  ClipboardClock,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Layers3,
  PackagePlus,
  Scissors,
  FilePenLine,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { orderTotals } from '@/features/work-orders';
import { Button } from '@/components/ui/button';
import {
  PageHeading,
  ErrorNotice,
  Empty,
  Loading,
  Status,
  Flag,
  TextLink,
} from '@/components/ui/feedback';
import { calendarDateLabel, count, dateLabel } from '@/lib/format';
import type { OverviewData } from './dashboard-screen';
// The week's orders listed here before the schedule takes over.
const WEEK_ROWS = 8;
export function OverviewContent({ data }: { data?: OverviewData }) {
  const {
    stock,
    active,
    recuts,
    allocationDrafts,
    receipts,
    toAllocate,
    toSchedule,
    week,
  } = data ?? {};
  const shipping = [...(week?.data ?? [])].sort(
    (a, b) =>
      a.shipDate!.localeCompare(b.shipDate!) ||
      a.orderNumber.localeCompare(b.orderNumber),
  );
  const stats = [
    {
      label: 'Orders to allocate',
      value: toAllocate?.data?.total,
      Icon: ClipboardList,
      error: toAllocate?.error,
      href: '/work-orders?view=list&status=new',
    },
    {
      label: 'Orders to schedule',
      value: toSchedule?.data?.total,
      Icon: CalendarClock,
      error: toSchedule?.error,
      href: '/work-orders?view=list&status=unscheduled',
    },
    {
      label: 'Active allocations',
      value: active?.data?.total,
      Icon: Scissors,
      error: active?.error,
      href: '/allocations?state=active',
    },
    {
      label: 'Stock items on hand',
      value: stock?.data?.total,
      Icon: Layers3,
      error: stock?.error,
      href: '/stock-items?state=on-hand',
    },
    {
      label: 'Recuts awaiting fabric',
      value: recuts?.data?.total,
      Icon: ClipboardClock,
      error: recuts?.error,
      href: '/stations?station=cutting&view=recuts',
    },
    {
      label: 'Allocation drafts',
      value: allocationDrafts?.data?.total,
      Icon: FilePenLine,
      error: allocationDrafts?.error,
      href: '/allocations?state=draft',
    },
  ];
  return (
    <>
      <PageHeading title="Overview">
        <Button asChild variant="outline">
          <Link href="/allocations/new">
            <Scissors size={17} />
            New allocation
          </Link>
        </Button>
        <Button asChild>
          <Link href="/stock-receipts/new">
            <Plus size={17} />
            Receive fabric
          </Link>
        </Button>
      </PageHeading>
      <div className="stats-grid">
        {stats.map(({ label, value, Icon, error, href }) => (
          <Link
            href={href}
            transitionTypes={['workspace-navigation']}
            className="panel stat summary-glass"
            key={label}
          >
            <div className="stat-label">
              <span>{label}</span>
              <span className="stat-icon">
                <Icon size={17} />
              </span>
            </div>
            <div className="stat-value">
              {error ? (
                '—'
              ) : value === undefined ? (
                <>
                  <SkeletonText width="2ch" />
                  <span className="sr-only">Loading count…</span>
                </>
              ) : (
                count(value)
              )}
            </div>
            {error && (
              <div className="stat-note">Unable to load · open to retry</div>
            )}
          </Link>
        ))}
      </div>
      <div className="section-grid">
        <section className="panel section-wide">
          <div className="panel-heading">
            <div>
              <h2>Shipping this week</h2>
              {!week || week.isPending ? (
                <p>
                  <SkeletonText width="14ch" />
                </p>
              ) : (
                week?.data && <p>{orderTotals(week.data)}</p>
              )}
            </div>
            <TextLink href="/work-orders?view=week">Open schedule</TextLink>
          </div>
          {week?.error ? (
            <ErrorNotice error={week.error} retry={() => void week.refetch()} />
          ) : week?.data && !shipping.length ? (
            <Empty title="No orders ship this week">
              An allocated order is given its ship date on the schedule.
            </Empty>
          ) : (
            <RecordTable
              label="work orders"
              pending={!week || week.isPending}
              leadingIcon={CalendarDays}
              columns={[
                ['Order', 'text'],
                ['Ship date', 'date'],
                ['Blinds', 'number'],
                ['Status', 'status'],
                ['Note', 'text'],
              ]}
            >
              {shipping.slice(0, WEEK_ROWS).map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link
                      className="cell-leading"
                      href={`/work-orders/${item.id}`}
                    >
                      <span className="cell-icon">
                        <CalendarDays size={16} />
                      </span>
                      <strong>{item.orderNumber}</strong>
                    </Link>
                  </td>
                  <td>{calendarDateLabel(item.shipDate!)}</td>
                  <td>{item.quantity}</td>
                  <td>
                    <Status value={item.status} />
                  </td>
                  <td className="table-cell-wrap">{item.note}</td>
                </tr>
              ))}
            </RecordTable>
          )}
          {shipping.length > WEEK_ROWS && (
            <p className="order-count" style={{ padding: '12px 22px' }}>
              <TextLink href="/work-orders?view=week">
                All {shipping.length} orders this week
              </TextLink>
            </p>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Active allocations</h2>
            <TextLink href="/allocations?state=active">View all</TextLink>
          </div>
          {active?.error ? (
            <ErrorNotice
              error={active.error}
              retry={() => void active.refetch()}
            />
          ) : active?.data && !active.data.items.length ? (
            <Empty title="No active allocations">
              Confirmed allocations will appear here.
            </Empty>
          ) : (
            <RecordTable
              label="allocations"
              pending={!active || active.isPending}
              leadingIcon={Scissors}
              columns={[
                ['Order', 'text'],
                ['Created', 'date'],
                ['Status', 'status'],
              ]}
            >
              {active?.data?.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link
                      className="cell-leading"
                      href={`/allocations/${item.id}`}
                    >
                      <span className="cell-icon">
                        <Scissors size={16} />
                      </span>
                      <strong>{item.orderNumber}</strong>
                    </Link>
                  </td>
                  <td>{dateLabel(item.createdAt)}</td>
                  <td>
                    <Status value={item.state} />
                    {item.needsReplanning && <Flag>Needs replanning</Flag>}
                  </td>
                </tr>
              ))}
            </RecordTable>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Recent receipts</h2>
            <TextLink href="/stock-receipts?state=submitted">
              All receipts
            </TextLink>
          </div>
          {!receipts || receipts.isPending ? (
            <Loading label="Loading receipts…">
              {[0, 1, 2].map((i) => (
                <div className="arrival-row" key={i}>
                  <ReceiptRow
                    number={<SkeletonText width="6ch" />}
                    date={<SkeletonText width="10ch" />}
                  />
                </div>
              ))}
            </Loading>
          ) : receipts?.error ? (
            <ErrorNotice
              error={receipts.error}
              retry={() => void receipts.refetch()}
            />
          ) : !receipts.data.items.length ? (
            <Empty title="No stock receipts">
              Submitted receipts will appear here.
            </Empty>
          ) : (
            <div>
              {receipts.data.items.map((item) => (
                <Link
                  href={`/stock-receipts/${item.id}`}
                  key={item.id}
                  className="arrival-row"
                >
                  <ReceiptRow
                    number={item.purchaseOrderNumber}
                    date={
                      item.submittedAt ? dateLabel(item.submittedAt) : 'Draft'
                    }
                  />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function ReceiptRow({ number, date }: { number: ReactNode; date: ReactNode }) {
  return (
    <>
      <span className="cell-icon">
        <PackagePlus size={17} />
      </span>
      <span>
        <strong
          className="record-identifier"
          title={typeof number === 'string' ? number : undefined}
        >
          {number}
        </strong>
        <small>{date}</small>
      </span>
      <ArrowRight size={16} />
    </>
  );
}
