'use client';

import { Empty, PageHeading } from '@/components/ui/feedback';
import {
  RecordTablePanel,
  type TableResults,
} from '@/components/ui/record-table';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { useCanManage } from '@/features/auth';
import { useListParams } from '@/lib/use-list-params';
import type { ReactNode } from 'react';
const layout = {
  title: 'Users',
  searchPlaceholder: 'Search by name or email…',
  table: {
    label: 'users',
    columns: [
      ['Name', 'two-line'],
      ['Role', 'status'],
      ['Access', 'status'],
      ['Joined', 'date'],
      ['Actions', 'action'],
    ],
  },
} as const;

export function UsersPageLayout(results: TableResults) {
  const params = useListParams();
  return (
    <>
      <PageHeading title={layout.title} />
      <SearchToolbar
        inert={results.pending === undefined}
        search={params.search}
        onSearch={(search) => params.set({ search })}
        placeholder={layout.searchPlaceholder}
      />
      <RecordTablePanel
        table={layout.table}
        panelLabel="User directory"
        {...results}
      />
    </>
  );
}
export function UsersAccess({ children }: { children: ReactNode }) {
  const canManage = useCanManage();
  if (!canManage)
    return (
      <>
        <PageHeading title={layout.title} />
        <section className="panel">
          <Empty title="Admins only">
            Ask an admin or the owner to manage user access.
          </Empty>
        </section>
      </>
    );
  return children;
}

export function UsersLoading() {
  return (
    <UsersAccess>
      <UsersPageLayout />
    </UsersAccess>
  );
}
