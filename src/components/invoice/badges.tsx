import { AlertTriangle, CircleAlert, Mail, Upload } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Tooltip } from '@/components/ui/tooltip';
import { RULE_SHORT, STATUS_LABEL, STATUS_VARIANT } from '@/lib/format';
import type { InvoiceRow, InvoiceStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

export function StatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status]} className={className}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function FlagChips({ flags, max = 3 }: { flags: InvoiceRow['flags']; max?: number }) {
  if (flags.length === 0) return null;
  const shown = flags.slice(0, max);
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map((f) => (
        <Badge
          key={f.id}
          variant={f.severity === 'error' ? 'destructive' : 'warning'}
          className="gap-1"
        >
          {f.anomaly ? (
            <AlertTriangle className="size-3" aria-hidden />
          ) : (
            <CircleAlert className="size-3" aria-hidden />
          )}
          {RULE_SHORT[f.id] ?? f.id}
        </Badge>
      ))}
      {flags.length > max && <Badge variant="outline">+{flags.length - max}</Badge>}
    </span>
  );
}

export function ConfidenceMeter({
  value,
  threshold = 0.85,
}: {
  value: number | null;
  threshold?: number;
}) {
  if (value === null) return <span className="text-xs text-muted-foreground">—</span>;
  const low = value < threshold;
  return (
    <Tooltip
      content={`Lowest field confidence ${Math.round(value * 100)}% (threshold ${Math.round(threshold * 100)}%)`}
    >
      <span className="inline-flex items-center gap-1.5 text-xs tabular-nums">
        <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span
            className={cn('block h-full rounded-full', low ? 'bg-warning' : 'bg-success')}
            style={{ width: `${Math.round(value * 100)}%` }}
          />
        </span>
        {Math.round(value * 100)}%
      </span>
    </Tooltip>
  );
}

export function SourceIcon({
  source,
  sender,
}: {
  source: 'UPLOAD' | 'EMAIL';
  sender?: string | null;
}) {
  return source === 'EMAIL' ? (
    <Tooltip content={`E-mail${sender ? ` from ${sender}` : ''}`}>
      <Mail className="size-3.5 text-muted-foreground" aria-label="E-mail" />
    </Tooltip>
  ) : (
    <Tooltip content="Uploaded">
      <Upload className="size-3.5 text-muted-foreground" aria-label="Upload" />
    </Tooltip>
  );
}
