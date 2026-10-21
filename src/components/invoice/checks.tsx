import { AlertTriangle, CheckCircle2, CircleAlert, Gauge } from 'lucide-react';
import Link from 'next/link';

import type { RuleResult } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Reasons at the top of the review form: failing rules (red/amber) and low confidence. */
export function ChecksBanner({
  rules,
  reasons,
  live,
}: {
  rules: RuleResult[];
  reasons: string[];
  live: boolean;
}) {
  const failing = rules
    .filter((r) => !r.passed)
    .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
  const confidence = reasons.filter(
    (r) =>
      r.startsWith('Low extraction confidence') ||
      r.startsWith('Above the') ||
      r.startsWith('Total above'),
  );
  const passed = rules.filter((r) => r.passed).length;
  if (failing.length === 0 && confidence.length === 0) {
    return (
      <div
        className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success"
        role="status"
      >
        <CheckCircle2 className="size-4" aria-hidden /> All {passed} checks pass
        {live ? ' with your edits' : ''}.
      </div>
    );
  }
  return (
    <div className="space-y-1.5" role="status" aria-live="polite" data-testid="checks">
      {failing.map((r) => (
        <div
          key={r.id}
          className={cn(
            'flex items-start gap-2 rounded-lg border px-3 py-2 text-sm',
            r.severity === 'error'
              ? 'border-destructive/30 bg-destructive/8 text-destructive'
              : 'border-warning/50 bg-warning/12',
          )}
        >
          {r.anomaly ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          ) : (
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          <span className="min-w-0">
            <span className="font-medium">{r.message}</span>
            {r.related && (
              <Link
                href={`/invoices/${r.related.invoiceId}`}
                className="ml-1 font-medium underline underline-offset-2"
              >
                Open {r.related.invoiceNumber ?? 'the original'}
              </Link>
            )}
          </span>
        </div>
      ))}
      {confidence.map((c) => (
        <div
          key={c}
          className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/12 px-3 py-2 text-sm"
        >
          <Gauge className="mt-0.5 size-4 shrink-0" aria-hidden /> {c}
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        {passed} other check{passed === 1 ? '' : 's'} pass{live ? ' (re-checked as you edit)' : ''}.
      </p>
    </div>
  );
}
