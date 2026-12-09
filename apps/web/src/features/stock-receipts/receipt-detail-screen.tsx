'use client';
import { ReceiptRecordLayout } from './receipt-record-layout';
import { useCanManage } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { ReceiptCorrectionEditor } from './receipt-correction-editor';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { stockReceiptRecordSchema } from '@roller-bay/shared/stock-receipts';
import { useQuery } from '@tanstack/react-query';
import { receiptDetail } from './stock-receipts.api';
import { ReceiptEditor } from './receipt-editor';
import { ErrorNotice } from '@/components/ui/feedback';
/** `history` is the receipt's audit history, composed by the route. */
export function ReceiptDetailScreen({
  id,
  history,
}: {
  id: string;
  history: ReactNode;
}) {
  const query = useQuery(receiptDetail(id));
  if (query.isPending) return <ReceiptRecordLayout />;
  if (!query.data)
    return (
      <ErrorNotice error={query.error} retry={() => void query.refetch()} />
    );
  return (
    <>
      {query.error && (
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      )}
      <ReceiptRecord key={id} receipt={query.data} history={history} />
    </>
  );
}
function ReceiptRecord({
  receipt,
  history,
}: {
  receipt: z.infer<typeof stockReceiptRecordSchema>;
  history: ReactNode;
}) {
  const admin = useCanManage();
  const [correcting, setCorrecting] = useState(false);
  // A background submission by another employee must not unmount unsaved input.
  const [draft, setDraft] = useState(
    receipt.state === 'draft' ? receipt : null,
  );
  if (draft)
    return (
      <>
        <ReceiptEditor initial={draft} onSubmitted={() => setDraft(null)} />
        {history}
      </>
    );
  if (receipt.state === 'draft') return <ReceiptRecordLayout />;
  return (
    <>
      <ReceiptRecordLayout
        receipt={receipt}
        actions={
          admin && (
            <Button onClick={() => setCorrecting(true)}>Correct receipt</Button>
          )
        }
      />
      {history}
      {correcting && (
        <ReceiptCorrectionEditor
          id={receipt.id}
          close={() => setCorrecting(false)}
        />
      )}
    </>
  );
}
