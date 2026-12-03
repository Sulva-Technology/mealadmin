'use client';

import { useEffect, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ListEnvelope } from '@/lib/types';
import type { Query } from '@/lib/api';
import { useApiQuery } from '@/lib/hooks';
import { Card } from '@/components/ui/Page';
import { AsyncBoundary } from '@/components/ui/Page';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Pagination, useCursorList } from '@/components/ui/Pagination';
import { Button } from '@/components/ui/Button';

/**
 * Drives a paginated admin list: owns cursor/limit, merges parent filter
 * `params` into the request + query key, and renders toolbar + table + paging.
 */
export function ListView<T>({
  baseKey, params, fetch, columns, rowKey, rowHref, empty, emptyAction, toolbar, tableLayout,
}: {
  baseKey: string;
  params: Query;
  fetch: (q: Query) => Promise<ListEnvelope<T>>;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string | undefined;
  empty: string;
  emptyAction?: ReactNode;
  toolbar?: ReactNode;
  tableLayout?: 'fixed' | 'auto';
}) {
  const pager = useCursorList();
  const paramSig = JSON.stringify(params);

  // Reset paging whenever filters change.
  useEffect(() => { pager.reset(); /* eslint-disable-line react-hooks/exhaustive-deps */ }, [paramSig]);

  const q: Query = { ...params, limit: pager.limit, cursor: pager.cursor };
  const query = useApiQuery<ListEnvelope<T>>([baseKey, paramSig, pager.cursor, pager.limit], () => fetch(q));

  return (
    <>
      <div className="mb-4 flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="flex-1">{toolbar}</div>
        <Button size="sm" variant="outline" onClick={() => query.refetch()} disabled={query.isLoading}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>
      <Card className="overflow-hidden">
        <AsyncBoundary query={query} empty={empty} emptyAction={emptyAction} isEmpty={(d) => d.data.length === 0}>
          {(data) => (
            <>
              <DataTable columns={columns} rows={data.data} rowKey={rowKey} rowHref={rowHref} layout={tableLayout} />
              <Pagination
                pagination={data.pagination}
                count={data.data.length}
                limit={pager.limit}
                onLimit={pager.setLimit}
                canPrev={pager.canPrev}
                onPrev={pager.goPrev}
                onNext={pager.goNext}
              />
            </>
          )}
        </AsyncBoundary>
      </Card>
    </>
  );
}
