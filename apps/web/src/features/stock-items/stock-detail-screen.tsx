'use client';
import { StockDetailLayout } from './stock-detail-layout';
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useCanManage } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/feedback';
import { stockDetail } from './stock-items.api';
import { StockCorrectionEditor } from './stock-correction-editor';
/** `history` is the stock item's audit history, composed by the route. */
export function StockDetailScreen({
  id,
  history,
}: {
  id: string;
  history: ReactNode;
}) {
  const query = useQuery(stockDetail(id));
  const admin = useCanManage();
  const [edit, setEdit] = useState(false);
  const [remove, setRemove] = useState(false);
  if (query.isPending) return <StockDetailLayout />;
  if (!query.data)
    return (
      <ErrorNotice error={query.error} retry={() => void query.refetch()} />
    );
  const item = query.data;
  return (
    <>
      {query.error && (
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      )}
      <StockDetailLayout
        item={item}
        actions={
          <>
            {admin && !item.voidedAt && (
              <>
                <Button variant="outline" onClick={() => setRemove(true)}>
                  <Trash2 size={16} />
                  Void record
                </Button>
                <Button onClick={() => setEdit(true)}>
                  <Pencil size={16} />
                  Correct stock
                </Button>
              </>
            )}
          </>
        }
      />
      {history}
      {edit && (
        <StockCorrectionEditor item={item} close={() => setEdit(false)} />
      )}
      {remove && (
        <StockCorrectionEditor
          item={item}
          voiding
          close={() => setRemove(false)}
        />
      )}
    </>
  );
}
