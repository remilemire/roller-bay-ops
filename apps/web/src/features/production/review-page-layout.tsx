'use client';

import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import {
  RecordTablePanel,
  type TableResults,
} from '@/components/ui/record-table';
import Link from 'next/link';
const layout = {
  title: 'Review cutting results',
  table: {
    label: 'cutting results',
    columns: [
      ['Order', 'text'],
      ['Cutters', 'text'],
      ['Started', 'date'],
      ['Results', 'text'],
      ['Action', 'action'],
    ],
  },
} as const;

export function CuttingReviewPageLayout(results: TableResults) {
  return (
    <div className="stack">
      <PageHeading title={layout.title}>
        <Button asChild variant="outline">
          <Link href="/stations">Back to stations</Link>
        </Button>
      </PageHeading>
      <RecordTablePanel table={layout.table} {...results} />
    </div>
  );
}
