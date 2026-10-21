'use client';

import { Download, Sheet } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { dateTime, money } from '@/lib/format';
import { useExports, useSettings } from '@/lib/queries';

export default function ExportsPage() {
  const log = useExports();
  const settings = useSettings();
  const target = settings.data?.exportTarget;
  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Exports</h1>
          <p className="text-sm text-muted-foreground">
            Every attempt by workflow 03 to push an approved invoice to{' '}
            {target === 'sheets' ? 'Google Sheets' : target === 'xero' ? 'Xero' : 'the CSV file'},
            including retries.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href="/api/backend/exports/csv" download>
            <Download className="size-4" /> Download invoices.csv
          </a>
        </Button>
      </div>
      {(log.data ?? []).length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Sheet}
          title="Nothing exported yet"
          description="Approved invoices are exported automatically."
        />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <Table>
            <THead>
              <TR>
                <TH>When</TH>
                <TH>Invoice</TH>
                <TH className="text-right">Total</TH>
                <TH>Target</TH>
                <TH>Result</TH>
                <TH>Reference / error</TH>
                <TH>n8n execution</TH>
              </TR>
            </THead>
            <TBody data-testid="export-log">
              {log.data!.map((a) => (
                <TR key={a.id}>
                  <TD className="whitespace-nowrap text-xs">{dateTime(a.createdAt)}</TD>
                  <TD>
                    <Link href={`/invoices/${a.invoiceId}`} className="hover:underline">
                      {a.invoiceNumber ?? a.invoiceId.slice(0, 8)}
                    </Link>
                  </TD>
                  <TD className="text-right tabular-nums">{money(a.total, a.currency)}</TD>
                  <TD className="uppercase text-xs">{a.target}</TD>
                  <TD>
                    <Badge variant={a.status === 'SUCCESS' ? 'success' : 'destructive'}>
                      {a.status === 'SUCCESS' ? 'Exported' : 'Failed'}
                    </Badge>
                  </TD>
                  <TD
                    className="max-w-md truncate font-mono text-xs"
                    title={a.ref ?? a.error ?? ''}
                  >
                    {a.ref ?? a.error}
                  </TD>
                  <TD className="text-xs tabular-nums text-muted-foreground">
                    {a.executionId ?? '—'}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
