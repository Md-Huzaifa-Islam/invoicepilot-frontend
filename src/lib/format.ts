import type { FieldName, InvoiceStatus } from './types';

type Variant = 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  RECEIVED: 'Received',
  EXTRACTED: 'Extracted',
  NEEDS_REVIEW: 'Needs review',
  APPROVED: 'Approved',
  PENDING_ADMIN: 'Needs admin',
  REJECTED: 'Rejected',
  EXPORTED: 'Exported',
  FAILED: 'Failed',
};

export const STATUS_VARIANT: Record<InvoiceStatus, Variant> = {
  RECEIVED: 'outline',
  EXTRACTED: 'outline',
  NEEDS_REVIEW: 'warning',
  APPROVED: 'default',
  PENDING_ADMIN: 'warning',
  REJECTED: 'secondary',
  EXPORTED: 'success',
  FAILED: 'destructive',
};

export const FIELD_LABELS: Record<FieldName, string> = {
  vendorName: 'Vendor',
  vendorTaxId: 'Vendor tax ID',
  invoiceNumber: 'Invoice number',
  invoiceDate: 'Invoice date',
  dueDate: 'Due date',
  currency: 'Currency',
  subtotal: 'Subtotal',
  tax: 'Tax',
  total: 'Total',
  poNumber: 'PO number',
  paymentTerms: 'Payment terms',
  bankDetailsPresent: 'Bank details on invoice',
  bankAccount: 'Bank account',
};

export const RULE_SHORT: Record<string, string> = {
  required_fields: 'Missing fields',
  math_line_items: 'Line items ≠ subtotal',
  math_total: 'Total mismatch',
  invoice_date_not_future: 'Future date',
  due_after_invoice: 'Due before issue',
  known_vendor: 'New vendor',
  duplicate_number: 'Duplicate number',
  duplicate_amount_date: 'Possible duplicate',
  total_vs_average: 'Unusual total',
  bank_details_changed: 'Bank details changed',
  po_required: 'Missing PO',
};

export function money(value: string | number | null | undefined, currency?: string | null): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  const text = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${currency} ${text}` : text;
}

export function pct(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export function date(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function relative(iso: string, now = Date.now()): string {
  const s = Math.round((now - Date.parse(iso)) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function duration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))} s`;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = minutes / 60;
  if (h < 48) return `${h.toFixed(1)} h`;
  return `${(h / 24).toFixed(1)} days`;
}

/** Days until a due date (negative = overdue), against the server's "today". */
export function daysUntil(due: string, today: string): number {
  return Math.round(
    (Date.parse(`${due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
