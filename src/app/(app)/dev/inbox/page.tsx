'use client';

import { AlertTriangle, Bell, CalendarClock, FileWarning, Newspaper, Workflow } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { dateTime } from '@/lib/format';
import { useNotifications } from '@/lib/queries';
import type { Notification } from '@/lib/types';

const KIND: Record<
  Notification['kind'],
  { label: string; icon: typeof Bell; variant: 'destructive' | 'warning' | 'default' | 'secondary' }
> = {
  anomaly: { label: 'Anomaly', icon: AlertTriangle, variant: 'destructive' },
  due_soon: { label: 'Due soon', icon: CalendarClock, variant: 'warning' },
  digest: { label: 'Daily digest', icon: Newspaper, variant: 'default' },
  export_failed: { label: 'Export failed', icon: FileWarning, variant: 'destructive' },
  workflow_error: { label: 'Workflow error', icon: Workflow, variant: 'destructive' },
};

export default function DevInboxPage() {
  const notes = useNotifications();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-xl font-semibold tracking-tight">Dev inbox</h1>
      <p className="text-sm text-muted-foreground">
        Notifications sent by workflow 04 and the export / error workflows. In production these go
        to Slack or e-mail; the mock channel shows them here.
      </p>
      {(notes.data ?? []).length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Bell}
          title="No notifications yet"
          description="Anomalies, failed exports, due-soon reminders and the daily digest land here."
        />
      ) : (
        <ul className="mt-4 space-y-3" data-testid="notifications">
          {notes.data!.map((n) => {
            const k = KIND[n.kind];
            return (
              <li key={n.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={k.variant} className="gap-1">
                    <k.icon className="size-3" aria-hidden /> {k.label}
                  </Badge>
                  <span className="font-medium">{n.title}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {dateTime(n.createdAt)} · {n.channel}
                    {!n.delivered && (
                      <span className="text-destructive"> · not delivered ({n.error})</span>
                    )}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{n.body}</p>
                {n.invoiceId && (
                  <Link
                    href={`/invoices/${n.invoiceId}`}
                    className="mt-2 inline-block text-sm text-primary underline"
                  >
                    Open invoice
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
