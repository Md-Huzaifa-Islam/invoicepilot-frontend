'use client';

import { Inbox, Search, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { ConfidenceMeter, FlagChips, SourceIcon, StatusBadge } from '@/components/invoice/badges';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { daysUntil, money, relative } from '@/lib/format';
import { useInvoices, useSettings } from '@/lib/queries';
import type { InvoiceStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const TABS: { key: string; label: string; statuses: InvoiceStatus[] | null }[] = [
  { key: 'review', label: 'Needs review', statuses: ['NEEDS_REVIEW', 'PENDING_ADMIN'] },
  { key: 'APPROVED', label: 'Approved', statuses: ['APPROVED'] },
  { key: 'EXPORTED', label: 'Exported', statuses: ['EXPORTED'] },
  { key: 'REJECTED', label: 'Rejected', statuses: ['REJECTED'] },
  { key: 'FAILED', label: 'Failed', statuses: ['FAILED'] },
  { key: 'all', label: 'All', statuses: null },
];

function InboxPage() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get('tab') ?? 'review';
  const [q, setQ] = useState(params.get('q') ?? '');
  const [debounced, setDebounced] = useState(q);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [tab, debounced]);

  const filters =
    tab === 'review' ? { queue: 'review' as const } : tab === 'all' ? {} : { status: tab };
  const list = useInvoices({ ...filters, q: debounced || undefined, page, pageSize: 25 });
  const settings = useSettings();
  const counts = list.data?.counts ?? {};
  const countFor = (t: (typeof TABS)[number]) =>
    t.statuses
      ? t.statuses.reduce((s, x) => s + (counts[x] ?? 0), 0)
      : Object.values(counts).reduce((s, n) => s + (n ?? 0), 0);
  const today = new Date().toISOString().slice(0, 10);
  const setTab = (key: string) => router.replace(`/inbox?tab=${key}`);

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Inbox</h1>
          <p className="text-sm text-muted-foreground">
            Invoices from upload and e-mail. Anything uncertain or suspicious waits here for a
            person.
          </p>
        </div>
        <Button asChild>
          <Link href="/upload">
            <Upload className="size-4" /> Upload invoices
          </Link>
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b">
        <div role="tablist" aria-label="Status" className="-mb-px flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground',
                tab === t.key && 'border-primary font-medium text-foreground',
              )}
            >
              {t.label}
              <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">
                {countFor(t)}
              </span>
            </button>
          ))}
        </div>
        <div className="relative mb-2 w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Vendor, number or file"
            aria-label="Search invoices"
            className="pl-8"
          />
        </div>
      </div>

      {list.isLoading ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : (list.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Inbox}
          title={tab === 'review' ? 'Nothing waiting for review' : 'No invoices here'}
          description={
            tab === 'review'
              ? 'Upload invoices or send one with the Email simulator; uncertain ones appear here within seconds.'
              : 'Try another tab or search.'
          }
          action={
            <Button variant="outline" asChild>
              <Link href="/email-simulator">Open the Email simulator</Link>
            </Button>
          }
        />
      ) : (
        <div className="mt-2 overflow-x-auto">
          <Table>
            <THead>
              <TR>
                <TH>Vendor</TH>
                <TH>Invoice</TH>
                <TH className="text-right">Total</TH>
                <TH>Due</TH>
                <TH>Status</TH>
                <TH>Checks</TH>
                <TH>Confidence</TH>
                <TH className="text-right">Received</TH>
              </TR>
            </THead>
            <TBody>
              {list.data!.items.map((r) => {
                const due = r.dueDate ? daysUntil(r.dueDate, today) : null;
                return (
                  <TR
                    key={r.id}
                    className="cursor-pointer"
                    onClick={() =>
                      router.push(`/invoices/${r.id}${tab === 'review' ? '?queue=review' : ''}`)
                    }
                  >
                    <TD>
                      <Link
                        href={`/invoices/${r.id}`}
                        className="font-medium hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {r.vendor ?? <span className="text-muted-foreground">Reading…</span>}
                      </Link>
                      {r.newVendor && r.vendor && (
                        <span className="ml-1.5 text-xs text-muted-foreground">(new)</span>
                      )}
                    </TD>
                    <TD>
                      <span className="flex items-center gap-1.5">
                        <SourceIcon source={r.source} sender={r.senderEmail} />
                        <span className="tabular-nums">{r.invoiceNumber ?? r.filename}</span>
                      </span>
                    </TD>
                    <TD className="text-right tabular-nums">{money(r.total, r.currency)}</TD>
                    <TD
                      className={cn(
                        'tabular-nums',
                        due !== null &&
                          due <= 3 &&
                          !['EXPORTED', 'REJECTED'].includes(r.status) &&
                          'font-medium text-destructive',
                      )}
                    >
                      {r.dueDate
                        ? due! < 0
                          ? `${-due!} d overdue`
                          : due === 0
                            ? 'today'
                            : `in ${due} d`
                        : '—'}
                    </TD>
                    <TD>
                      <StatusBadge status={r.status} />
                    </TD>
                    <TD>
                      <FlagChips flags={r.flags} />
                    </TD>
                    <TD>
                      <ConfidenceMeter
                        value={r.overallConfidence}
                        threshold={settings.data?.confidenceThreshold}
                      />
                    </TD>
                    <TD className="whitespace-nowrap text-right text-xs text-muted-foreground">
                      {relative(r.createdAt)}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={25} total={list.data!.total} onPage={setPage} />
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <InboxPage />
    </Suspense>
  );
}
