'use client';

import { CheckCircle2, Plus, Trash2, Wand2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { FIELD_LABELS, money } from '@/lib/format';
import { fieldState, rowAmount, totals, type Draft, type FieldState } from '@/lib/review';
import type { FieldName, Fields, LineItemRow, RuleResult } from '@/lib/types';
import { cn } from '@/lib/utils';

const GROUPS: { title: string; fields: FieldName[] }[] = [
  { title: 'Vendor', fields: ['vendorName', 'vendorTaxId'] },
  {
    title: 'Invoice',
    fields: ['invoiceNumber', 'invoiceDate', 'dueDate', 'poNumber', 'paymentTerms'],
  },
  { title: 'Amounts', fields: ['currency', 'subtotal', 'tax', 'total'] },
  { title: 'Payment', fields: ['bankDetailsPresent', 'bankAccount'] },
];

const INPUT_TYPE: Partial<Record<FieldName, string>> = { invoiceDate: 'date', dueDate: 'date' };
const NUMERIC: FieldName[] = ['subtotal', 'tax', 'total'];

const STATE_CLASS: Record<FieldState, string> = {
  error: 'border-destructive bg-destructive/5 focus-visible:ring-destructive/40',
  warning: 'border-warning bg-warning/10',
  edited: 'border-primary/50',
  ok: '',
};

export function ReviewForm({
  fields,
  draft,
  onChange,
  rules,
  threshold,
  touched,
  activeKey,
  onFocusKey,
  readOnly,
  currency,
}: {
  fields: Fields;
  draft: Draft;
  onChange: (d: Draft) => void;
  rules: RuleResult[];
  threshold: number;
  touched: Set<string>;
  activeKey: string | null;
  onFocusKey: (key: string) => void;
  readOnly: boolean;
  currency: string | null;
}) {
  const setField = (name: FieldName, value: string | boolean | null) =>
    onChange({ ...draft, fields: { ...draft.fields, [name]: value } });

  return (
    <div className="space-y-5">
      {GROUPS.map((g) => (
        <fieldset key={g.title}>
          <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {g.title}
          </legend>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {g.fields.map((name) => {
              const fv = fields[name];
              const state = fieldState(name, fv, rules, threshold, touched.has(name));
              const key = `field:${name}`;
              const value = draft.fields[name];
              const id = `f-${name}`;
              return (
                <div
                  key={name}
                  className={cn(
                    'rounded-md',
                    activeKey === key &&
                      'ring-2 ring-primary/40 ring-offset-2 ring-offset-background',
                  )}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor={id}
                      className="cursor-pointer text-xs font-medium"
                      onClick={() => onFocusKey(key)}
                    >
                      {FIELD_LABELS[name]}
                    </label>
                    <ConfidenceTag
                      value={fv.confidence}
                      state={state}
                      edited={touched.has(name) || !!fv.edited}
                      sourceText={fv.sourceText}
                    />
                  </div>
                  {name === 'bankDetailsPresent' ? (
                    <label
                      className={cn(
                        'flex h-9 items-center gap-2 rounded-md border px-3 text-sm',
                        STATE_CLASS[state],
                      )}
                      onClick={() => onFocusKey(key)}
                    >
                      <input
                        id={id}
                        type="checkbox"
                        disabled={readOnly}
                        checked={value === true}
                        onChange={(e) => setField(name, e.target.checked)}
                        onFocus={() => onFocusKey(key)}
                        className="accent-[var(--primary)]"
                      />
                      {value ? 'Yes, payment details are printed' : 'No'}
                    </label>
                  ) : (
                    <Input
                      id={id}
                      type={INPUT_TYPE[name] ?? 'text'}
                      inputMode={NUMERIC.includes(name) ? 'decimal' : undefined}
                      value={value === null || value === undefined ? '' : String(value)}
                      readOnly={readOnly}
                      placeholder={value === null ? 'Not found' : undefined}
                      onChange={(e) => setField(name, e.target.value)}
                      onFocus={() => onFocusKey(key)}
                      aria-invalid={state === 'error' || undefined}
                      className={cn(
                        'h-9',
                        NUMERIC.includes(name) && 'text-right tabular-nums',
                        STATE_CLASS[state],
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <LineItems
        draft={draft}
        onChange={onChange}
        rules={rules}
        readOnly={readOnly}
        activeKey={activeKey}
        onFocusKey={onFocusKey}
        currency={currency}
      />
    </div>
  );
}

function ConfidenceTag({
  value,
  state,
  edited,
  sourceText,
}: {
  value: number;
  state: FieldState;
  edited: boolean;
  sourceText?: string | null;
}) {
  const label = edited ? 'edited' : `${Math.round(value * 100)}%`;
  const tone =
    state === 'error'
      ? 'bg-destructive/12 text-destructive'
      : state === 'warning'
        ? 'bg-warning/25 text-foreground'
        : edited
          ? 'bg-primary/12 text-primary'
          : 'bg-muted text-muted-foreground';
  return (
    <Tooltip
      content={
        sourceText
          ? `Read from: “${sourceText}”`
          : edited
            ? 'Entered by a reviewer'
            : 'Not found on the document'
      }
    >
      <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums', tone)}>
        {label}
      </span>
    </Tooltip>
  );
}

function LineItems({
  draft,
  onChange,
  rules,
  readOnly,
  activeKey,
  onFocusKey,
  currency,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  rules: RuleResult[];
  readOnly: boolean;
  activeKey: string | null;
  onFocusKey: (key: string) => void;
  currency: string | null;
}) {
  const t = totals(draft);
  const lineRuleFails = rules.some((r) => !r.passed && r.fields.includes('lineItems'));
  const set = (i: number, key: keyof Draft['lineItems'][number], value: string) =>
    onChange({
      ...draft,
      lineItems: draft.lineItems.map((li, j) => (j === i ? { ...li, [key]: value } : li)),
    });
  const remove = (i: number) =>
    onChange({ ...draft, lineItems: draft.lineItems.filter((_, j) => j !== i) });
  const add = () =>
    onChange({
      ...draft,
      lineItems: [
        ...draft.lineItems,
        { description: '', qty: '1', unitPrice: '0.00', amount: '0.00' },
      ],
    });

  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-center justify-between text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Line items
      </legend>
      <div
        className={cn('overflow-x-auto rounded-md border', lineRuleFails && 'border-destructive')}
      >
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">Description</th>
              <th className="w-16 px-2 py-1.5 text-right font-medium">Qty</th>
              <th className="w-24 px-2 py-1.5 text-right font-medium">Unit price</th>
              <th className="w-24 px-2 py-1.5 text-right font-medium">Amount</th>
              {!readOnly && <th className="w-8" />}
            </tr>
          </thead>
          <tbody>
            {draft.lineItems.map((li, i) => {
              const key = `line:${i}`;
              const fix = t.rowMismatch[i] ? rowAmount(li.qty, li.unitPrice) : null;
              return (
                <tr
                  key={i}
                  className={cn('border-t', activeKey === key && 'bg-primary/5')}
                  onFocus={() => onFocusKey(key)}
                >
                  <td className="p-1">
                    <Input
                      aria-label={`Line ${i + 1} description`}
                      className="h-8 border-transparent"
                      value={li.description}
                      readOnly={readOnly}
                      onChange={(e) => set(i, 'description', e.target.value)}
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      aria-label={`Line ${i + 1} quantity`}
                      className="h-8 border-transparent text-right tabular-nums"
                      inputMode="decimal"
                      value={li.qty}
                      readOnly={readOnly}
                      onChange={(e) => set(i, 'qty', e.target.value)}
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      aria-label={`Line ${i + 1} unit price`}
                      className="h-8 border-transparent text-right tabular-nums"
                      inputMode="decimal"
                      value={li.unitPrice}
                      readOnly={readOnly}
                      onChange={(e) => set(i, 'unitPrice', e.target.value)}
                    />
                  </td>
                  <td className="p-1">
                    <div className="flex items-center gap-1">
                      <Input
                        aria-label={`Line ${i + 1} amount`}
                        className={cn(
                          'h-8 border-transparent text-right tabular-nums',
                          t.rowMismatch[i] && 'border-warning bg-warning/10',
                        )}
                        inputMode="decimal"
                        value={li.amount}
                        readOnly={readOnly}
                        onChange={(e) => set(i, 'amount', e.target.value)}
                      />
                      {fix && !readOnly && (
                        <Tooltip content={`qty × unit price = ${fix}`}>
                          <button
                            type="button"
                            className="text-warning-foreground rounded p-1 hover:bg-accent"
                            aria-label={`Set amount to ${fix}`}
                            onClick={() => set(i, 'amount', fix)}
                          >
                            <Wand2 className="size-3.5" />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                  {!readOnly && (
                    <td className="p-1">
                      <button
                        type="button"
                        className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                        aria-label={`Remove line ${i + 1}`}
                        onClick={() => remove(i)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!readOnly && (
          <div className="border-t p-1">
            <Button variant="ghost" size="sm" onClick={add}>
              <Plus className="size-3.5" /> Add line
            </Button>
          </div>
        )}
      </div>
      <div className="mt-2 grid gap-1 text-xs" aria-live="polite" data-testid="live-totals">
        <Check
          ok={t.linesMatchSubtotal}
          label={`Line items add up to ${money(t.lineSum, currency)}`}
          expected={`subtotal ${money(draft.fields.subtotal as string, currency)}`}
        />
        <Check
          ok={t.totalMatches}
          label={`Subtotal + tax = ${money(t.expectedTotal, currency)}`}
          expected={`total ${money(draft.fields.total as string, currency)}`}
        />
      </div>
    </fieldset>
  );
}

function Check({ ok, label, expected }: { ok: boolean | null; label: string; expected: string }) {
  if (ok === null) return <div className="text-muted-foreground">{label}</div>;
  return (
    <div className={cn('flex items-center gap-1.5', ok ? 'text-success' : 'text-destructive')}>
      {ok ? (
        <CheckCircle2 className="size-3.5" aria-hidden />
      ) : (
        <XCircle className="size-3.5" aria-hidden />
      )}
      <span>
        {label} {ok ? '✓ matches' : `≠ ${expected}`}
      </span>
    </div>
  );
}

export type { LineItemRow };
