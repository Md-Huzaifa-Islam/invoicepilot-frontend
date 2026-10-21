import { Check, Circle, X } from 'lucide-react';

import { dateTime, FIELD_LABELS } from '@/lib/format';
import type { FieldName, InvoiceDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

const STAGES = [
  { key: 'received', label: 'Received' },
  { key: 'extracted', label: 'Extracted' },
  { key: 'validated', label: 'Validated' },
  { key: 'reviewed', label: 'Reviewed' },
  { key: 'exported', label: 'Exported' },
] as const;

/** received → extracted → validated → reviewed → exported, from the pipeline events. */
export function PipelineSteps({ invoice }: { invoice: InvoiceDetail }) {
  const autoApproved = invoice.actions.some((a) => a.action === 'AUTO_APPROVE');
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-xs" aria-label="Pipeline">
      {STAGES.map((s, i) => {
        const events = invoice.events.filter(
          (e) => e.stage === s.key && !(s.key === 'received' && e.detail?.duplicateFile),
        );
        const last = events.at(-1);
        const skipped = s.key === 'reviewed' && autoApproved && !last;
        const state = last
          ? last.status === 'failed'
            ? 'failed'
            : 'done'
          : skipped
            ? 'skipped'
            : 'pending';
        return (
          <li key={s.key} className="flex items-center gap-1">
            {i > 0 && (
              <span
                className={cn('h-px w-4', state === 'pending' ? 'bg-border' : 'bg-primary/50')}
                aria-hidden
              />
            )}
            <span
              className={cn(
                'flex items-center gap-1 rounded-full border px-2 py-0.5',
                state === 'done' && 'border-primary/40 bg-primary/10 text-primary',
                state === 'failed' && 'border-destructive/40 bg-destructive/10 text-destructive',
                state === 'skipped' && 'border-dashed text-muted-foreground',
                state === 'pending' && 'text-muted-foreground',
              )}
              title={last ? dateTime(last.createdAt) : undefined}
            >
              {state === 'done' ? (
                <Check className="size-3" />
              ) : state === 'failed' ? (
                <X className="size-3" />
              ) : (
                <Circle className="size-2.5" />
              )}
              {skipped ? 'Auto-approved' : s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const STAGE_TEXT: Record<string, (d: Record<string, unknown>) => string> = {
  received: (d) =>
    d.duplicateFile
      ? `Same file received again (${String(d.source ?? '').toLowerCase()}${d.senderEmail ? ` from ${d.senderEmail}` : ''}) and rejected as a duplicate`
      : `Received by ${String(d.source ?? '').toLowerCase()}${d.senderEmail ? ` from ${d.senderEmail}` : ''}`,
  extracted: (d) =>
    d.error
      ? `Extraction failed: ${d.error}`
      : `Extracted by ${d.extractedBy} in ${d.extractionMs} ms (${d.kind === 'text' ? 'text PDF' : 'OCR'}${d.ocrMeanConfidence ? `, OCR confidence ${Math.round(Number(d.ocrMeanConfidence) * 100)}%` : ''})`,
  validated: (d) => {
    const failed = (d.failedRules as string[] | undefined) ?? [];
    return `Validated → ${String(d.status).replace('_', ' ').toLowerCase()}${failed.length ? ` (${failed.length} check${failed.length > 1 ? 's' : ''} failed)` : ''}`;
  },
  reviewed: (d) => `${String(d.action)} by ${d.by}${d.reason ? `: ${d.reason}` : ''}`,
  exported: (d) => (d.error ? `Export failed: ${d.error}` : `Exported → ${d.ref}`),
  notified: (d) => `Notification sent (${d.kind})`,
  error: (d) => `Workflow error in ${d.workflow}${d.node ? ` / ${d.node}` : ''}: ${d.message}`,
};

export function EventList({ invoice }: { invoice: InvoiceDetail }) {
  const rows = [
    ...invoice.events.map((e) => ({
      at: e.createdAt,
      text: (STAGE_TEXT[e.stage] ?? (() => e.stage))(e.detail ?? {}),
      tone: e.status,
    })),
    ...invoice.corrections.map((c) => ({
      at: c.createdAt,
      text: `${c.user ?? 'Someone'} corrected ${label(c.field)}: ${c.before ?? '∅'} → ${c.after ?? '∅'}`,
      tone: 'info' as const,
    })),
    ...invoice.exports.map((x) => ({
      at: x.createdAt,
      text: `Export attempt to ${x.target}: ${x.status === 'SUCCESS' ? `ok (${x.ref})` : `failed (${x.error})`}${x.executionId ? ` · n8n execution ${x.executionId}` : ''}`,
      tone: x.status === 'SUCCESS' ? ('ok' as const) : ('failed' as const),
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <ol className="space-y-2 text-sm" data-testid="timeline">
      {rows.map((r, i) => (
        <li key={i} className="flex gap-3">
          <span className="w-28 shrink-0 text-xs tabular-nums text-muted-foreground">
            {dateTime(r.at)}
          </span>
          <span className={cn(r.tone === 'failed' && 'text-destructive')}>{r.text}</span>
        </li>
      ))}
    </ol>
  );
}

function label(field: string): string {
  const m = /^lineItems\.(\d+)(?:\.(\w+))?$/.exec(field);
  if (m)
    return `line ${Number(m[1]) + 1}${m[2] ? ` ${m[2] === 'unitPrice' ? 'unit price' : m[2]}` : ''}`;
  return FIELD_LABELS[field as FieldName] ?? field;
}
