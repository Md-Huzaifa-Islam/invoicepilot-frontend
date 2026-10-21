'use client';

import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { StatusBadge } from '@/components/invoice/badges';
import { StatTile } from '@/components/stat-tile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { daysUntil, duration, money, pct, RULE_SHORT, STATUS_LABEL } from '@/lib/format';
import { useDashboard } from '@/lib/queries';
import { INVOICE_STATUSES } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function DashboardPage() {
  const q = useDashboard();
  const d = q.data;
  if (!d) {
    return (
      <div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }
  const waiting = (d.byStatus.NEEDS_REVIEW ?? 0) + (d.byStatus.PENDING_ADMIN ?? 0);
  const caught = d.anomalies.fraudSignals + d.anomalies.mathErrors;
  const daily = d.daily.map((r) => ({ ...r, label: r.day.slice(5) }));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Accuracy comes from reviewer corrections; automation from what passed every check.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="kpis">
        <StatTile
          label="Invoices processed"
          value={d.totals.invoices}
          hint={`${d.byStatus.EXPORTED ?? 0} exported · ${waiting} waiting for review`}
        />
        <StatTile
          label="Auto-approval rate"
          value={pct(d.autoApproval.rate)}
          hint={`${d.autoApproval.auto} of ${d.autoApproval.routed} went straight to export`}
        />
        <StatTile
          label="Field accuracy (from corrections)"
          value={pct(d.accuracy.overall, 1)}
          hint={`${d.accuracy.corrections} correction${d.accuracy.corrections === 1 ? '' : 's'} across ${d.accuracy.decidedInvoices} completed invoices`}
        />
        <StatTile
          label="Avg. processing time"
          value={duration(d.processing.avgMinutes)}
          hint={`median ${duration(d.processing.medianMinutes)} · auto path ${d.processing.autoPathSeconds !== null ? `${d.processing.autoPathSeconds.toFixed(1)} s` : '—'}`}
        />
        <StatTile
          label="Anomalies caught"
          value={caught}
          hint={`${d.anomalies.exactDuplicateFiles} identical re-sends blocked at intake`}
        />
        <StatTile
          label="Avg. extraction time"
          value={
            d.processing.avgExtractionMs !== null
              ? `${Math.round(d.processing.avgExtractionMs)} ms`
              : '—'
          }
          hint="extractor, incl. OCR for scans"
        />
        <StatTile
          label="Due in the next 14 days"
          value={
            d.upcoming.totals.length
              ? d.upcoming.totals.map((t) => money(t.total, t.currency)).join(' · ')
              : '—'
          }
          hint={`${d.upcoming.totals.reduce((s, t) => s + t.n, 0)} invoices`}
          className="sm:col-span-2"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Last 30 days</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily} margin={{ left: -20, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  interval={4}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <RTooltip
                  contentStyle={{
                    background: 'var(--popover)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  cursor={{ fill: 'var(--accent)' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="auto"
                  name="Auto-approved"
                  stackId="d"
                  fill="var(--series-3)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="reviewed"
                  name="Decided by a person"
                  stackId="d"
                  fill="var(--series-1)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {INVOICE_STATUSES.filter((s) => d.byStatus[s]).map((s) => (
              <Link
                key={s}
                href={`/inbox?tab=${s === 'NEEDS_REVIEW' || s === 'PENDING_ADMIN' ? 'review' : s}`}
                className="flex items-center justify-between text-sm hover:underline"
              >
                <StatusBadge status={s} />
                <span className="tabular-nums">{d.byStatus[s]}</span>
              </Link>
            ))}
            <p className="pt-2 text-xs text-muted-foreground">
              {STATUS_LABEL.EXPORTED} invoices went to the CSV / Sheet.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Field accuracy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5" data-testid="field-accuracy">
            {d.accuracy.fields.map((f) => (
              <div key={f.field} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
                <div>
                  <div className="flex justify-between text-xs">
                    <span>{f.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {f.corrected ? `${f.corrected} fixed` : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        (f.accuracy ?? 1) < 0.9 ? 'bg-warning' : 'bg-success',
                      )}
                      style={{ width: pct(f.accuracy ?? 0) }}
                    />
                  </div>
                </div>
                <span className="w-12 text-right text-xs tabular-nums">{pct(f.accuracy)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Anomalies caught</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {Object.entries(d.anomalies.byRule)
              .filter(([id]) => id !== 'known_vendor')
              .sort((a, b) => b[1] - a[1])
              .map(([id, n]) => (
                <div key={id} className="flex justify-between">
                  <span>{RULE_SHORT[id] ?? id}</span>
                  <span className="tabular-nums">{n}</span>
                </div>
              ))}
            <div className="flex justify-between">
              <span>Identical file re-sent</span>
              <span className="tabular-nums">{d.anomalies.exactDuplicateFiles}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>New vendors flagged</span>
              <span className="tabular-nums">{d.anomalies.byRule.known_vendor ?? 0}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top vendors by spend</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {d.topVendors.map((v) => (
              <div key={v.vendorId + v.currency} className="flex justify-between gap-2">
                <span className="truncate">{v.name}</span>
                <span className="shrink-0 tabular-nums">{money(v.spend, v.currency)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upcoming due</CardTitle>
        </CardHeader>
        <CardContent>
          {d.upcoming.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing due in the next 14 days.</p>
          ) : (
            <ul className="divide-y text-sm">
              {d.upcoming.items.map((u) => {
                const days = daysUntil(u.dueDate, d.today);
                return (
                  <li key={u.id} className="flex flex-wrap items-center gap-3 py-2">
                    <Link
                      href={`/invoices/${u.id}`}
                      className="min-w-0 flex-1 truncate hover:underline"
                    >
                      {u.vendor} <span className="text-muted-foreground">{u.invoiceNumber}</span>
                    </Link>
                    <StatusBadge status={u.status} />
                    <span
                      className={cn(
                        'w-20 text-right text-xs',
                        days <= 3 && u.status !== 'EXPORTED' && 'font-medium text-destructive',
                      )}
                    >
                      {days === 0 ? 'today' : `in ${days} d`}
                    </span>
                    <span className="w-32 text-right tabular-nums">
                      {money(u.total, u.currency)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
