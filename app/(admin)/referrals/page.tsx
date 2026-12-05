'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useApiQuery } from '@/lib/hooks';
import { formatKobo } from '@/lib/format';
import type { ReferralAnalyticsRow } from '@/lib/types';
import { PageHeader, Card, Stat, AsyncBoundary } from '@/components/ui/Page';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FilterSelect, TextField } from '@/components/ui/Inputs';

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—');

const columns: Column<ReferralAnalyticsRow>[] = [
  {
    header: 'Referrer',
    render: (r) => (
      <div>
        <div className="font-medium text-ink dark:text-white">{r.referrerName ?? '—'}</div>
        <div className="text-xs text-muted">{r.referrerEmail ?? r.referrerId}</div>
      </div>
    ),
  },
  { header: 'Referred', align: 'right', render: (r) => r.referredCount },
  {
    header: 'Paying',
    align: 'right',
    render: (r) => (
      <span>
        {r.payingReferredCount}
        <span className="text-xs text-muted ml-1">({pct(r.payingReferredCount, r.referredCount)})</span>
      </span>
    ),
  },
  { header: 'Paid orders', align: 'right', render: (r) => r.paidOrders },
  { header: 'Total spent', align: 'right', render: (r) => <span className="font-bold">{formatKobo(r.totalSpentKobo)}</span> },
];

export default function ReferralsPage() {
  const [campusId, setCampusId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const campuses = useApiQuery(['campuses', 'referral-filter'], () => api.getCampuses({ limit: 100 }));
  const query = useApiQuery(['referral-analytics', campusId, from, to], () =>
    api.getReferralAnalytics({ campusId, from, to, limit: 100 }),
  );

  return (
    <>
      <PageHeader
        title="Referrals"
        subtitle="How referred students buy. Only paid, non-refunded orders count. Date and campus filters apply to the orders."
        actions={
          <>
            <FilterSelect aria-label="Campus" value={campusId} onChange={(e) => setCampusId(e.target.value)}>
              <option value="">All campuses</option>
              {campuses.data?.data.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </FilterSelect>
            <TextField type="date" aria-label="From" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            <TextField type="date" aria-label="To" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </>
        }
      />

      <AsyncBoundary query={query}>
        {({ data }) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <Stat label="Referrers" value={data.summary.referrers} />
              <Stat label="Referred users" value={data.summary.referredUsers} />
              <Stat
                label="Paying referred"
                value={data.summary.payingReferredUsers}
                hint={`${pct(data.summary.payingReferredUsers, data.summary.referredUsers)} of referred`}
              />
              <Stat label="Paid orders" value={data.summary.paidOrders} />
              <Stat label="Total spent" value={formatKobo(data.summary.totalSpentKobo)} />
            </div>

            <Card>
              {data.referrers.length === 0 ? (
                <p className="p-6 text-sm text-muted">No referrals yet.</p>
              ) : (
                <DataTable columns={columns} rows={data.referrers} rowKey={(r) => r.referrerId} />
              )}
            </Card>
          </div>
        )}
      </AsyncBoundary>
    </>
  );
}
