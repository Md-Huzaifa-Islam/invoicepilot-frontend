import type { BBox, FieldName, Fields, LineItemRow, RuleResult } from './types';

/** Editable copy of an invoice's values (strings; booleans for the one boolean field). */
export interface Draft {
  fields: Record<FieldName, string | boolean | null>;
  lineItems: { description: string; qty: string; unitPrice: string; amount: string }[];
}

export function draftFrom(fields: Fields, items: LineItemRow[]): Draft {
  const f = {} as Draft['fields'];
  for (const [name, fv] of Object.entries(fields) as [FieldName, Fields[FieldName]][])
    f[name] = fv.value;
  return {
    fields: f,
    lineItems: items.map((li) => ({
      description: String(li.description.value ?? ''),
      qty: String(li.qty.value ?? ''),
      unitPrice: String(li.unitPrice.value ?? ''),
      amount: String(li.amount.value ?? ''),
    })),
  };
}

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));

/** Only what changed, in the PATCH/validate request shape. */
export function changes(original: Draft, draft: Draft) {
  const fields: Partial<Draft['fields']> = {};
  for (const name of Object.keys(draft.fields) as FieldName[]) {
    if (text(draft.fields[name]) !== text(original.fields[name])) fields[name] = draft.fields[name];
  }
  const linesChanged =
    draft.lineItems.length !== original.lineItems.length ||
    draft.lineItems.some((li, i) => {
      const o = original.lineItems[i]!;
      return (
        li.description !== o.description ||
        li.qty !== o.qty ||
        li.unitPrice !== o.unitPrice ||
        li.amount !== o.amount
      );
    });
  return {
    fields: Object.keys(fields).length ? fields : undefined,
    lineItems: linesChanged ? draft.lineItems : undefined,
    count: Object.keys(fields).length + (linesChanged ? 1 : 0),
  };
}

const cents = (v: unknown): number | null => {
  const s = text(v).trim();
  if (!/^-?\d+(\.\d{1,4})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
};
const fromCents = (c: number) => (c / 100).toFixed(2);

/** Live arithmetic shown under the line items while the reviewer types. */
export function totals(d: Draft) {
  const amounts = d.lineItems.map((li) => cents(li.amount));
  const lineSum = amounts.every((a) => a !== null)
    ? (amounts as number[]).reduce((a, b) => a + b, 0)
    : null;
  const subtotal = cents(d.fields.subtotal);
  const tax = cents(d.fields.tax);
  const total = cents(d.fields.total);
  const rowMismatch = d.lineItems.map((li) => {
    const q = Number(li.qty);
    const u = cents(li.unitPrice);
    const a = cents(li.amount);
    return Number.isFinite(q) && u !== null && a !== null
      ? Math.abs(Math.round(q * u) - a) > 1
      : false;
  });
  return {
    lineSum: lineSum === null ? null : fromCents(lineSum),
    expectedTotal: subtotal !== null && tax !== null ? fromCents(subtotal + tax) : null,
    linesMatchSubtotal:
      lineSum !== null && subtotal !== null ? Math.abs(lineSum - subtotal) <= 1 : null,
    totalMatches:
      subtotal !== null && tax !== null && total !== null
        ? Math.abs(subtotal + tax - total) <= 1
        : null,
    rowMismatch,
  };
}

/** `amount = qty × unit price`, rounded to cents, for the "fix row" helper. */
export function rowAmount(qty: string, unitPrice: string): string | null {
  const q = Number(qty);
  const u = cents(unitPrice);
  if (!Number.isFinite(q) || u === null) return null;
  return fromCents(Math.round(q * u));
}

export type FieldState = 'error' | 'warning' | 'edited' | 'ok';

/**
 * Red when a failing rule names the field, amber when the extractor wasn't confident (and nobody
 * has typed over it yet), otherwise neutral.
 */
export function fieldState(
  name: string,
  value: { confidence: number; edited?: boolean } | undefined,
  rules: RuleResult[],
  threshold: number,
  touched: boolean,
): FieldState {
  if (rules.some((r) => !r.passed && r.severity === 'error' && r.fields.includes(name)))
    return 'error';
  if (touched || value?.edited) return 'edited';
  if (rules.some((r) => !r.passed && r.severity === 'warning' && r.fields.includes(name)))
    return 'warning';
  if (value && value.confidence < threshold) return 'warning';
  return 'ok';
}

/** Overlay style for a bounding box (normalised 0–1 coords) on a page image, with padding. */
export function boxStyle(
  b: BBox,
  pad = 0.004,
): { left: string; top: string; width: string; height: string } {
  const x0 = Math.max(0, b.x0 - pad);
  const y0 = Math.max(0, b.y0 - pad);
  const x1 = Math.min(1, b.x1 + pad);
  const y1 = Math.min(1, b.y1 + pad);
  const p = (n: number) => `${(n * 100).toFixed(3)}%`;
  return { left: p(x0), top: p(y0), width: p(x1 - x0), height: p(y1 - y0) };
}

/** Neighbour in the review queue for J/K. */
export function neighbour(ids: string[], current: string, dir: 1 | -1): string | null {
  const i = ids.indexOf(current);
  if (i === -1) return ids[0] ?? null;
  return ids[i + dir] ?? null;
}

/** Keyboard shortcuts are ignored while typing in a form control. */
export function isTyping(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const el = target as HTMLElement;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable;
}
