'use client';

import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import {
  RecordTablePanel,
  type TableResults,
} from '@/components/ui/record-table';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { useCanManage } from '@/features/auth';
import { useListParams } from '@/lib/use-list-params';
import type { ReactNode } from 'react';
const layout = {
  title: 'Employees',
  searchPlaceholder: 'Find employee…',
  description: 'Names and initials used to record completed work.',
  table: {
    label: 'employees',
    columns: [
      ['Name', 'text'],
      ['Initials', 'number'],
      ['Status', 'status'],
      ['Actions', 'action'],
    ],
  },
} as const;

export function EmployeesPageLayout({
  onAdd,
  ...results
}: TableResults & {
  onAdd?: () => void;
}) {
  const params = useListParams();
  return (
    <>
      <PageHeading title={layout.title} description={layout.description}>
        <Button onClick={onAdd} disabled={!onAdd}>
          Add employee
        </Button>
      </PageHeading>
      <SearchToolbar
        inert={results.pending === undefined}
        search={params.search}
        onSearch={(search) => params.set({ search })}
        placeholder={layout.searchPlaceholder}
      />
      <RecordTablePanel table={layout.table} {...results} />
    </>
  );
}
export function EmployeesAccess({ children }: { children: ReactNode }) {
  const canManage = useCanManage();
  return canManage ? children : <p>Only admins can manage employees.</p>;
}

export function EmployeesLoading() {
  return (
    <EmployeesAccess>
      <EmployeesPageLayout />
    </EmployeesAccess>
  );
}
