import { describe, expect, it } from 'vitest';

import {
  boxStyle,
  changes,
  draftFrom,
  fieldState,
  isTyping,
  neighbour,
  rowAmount,
  totals,
} from './review';
import type { Fields, LineItemRow, RuleResult } from './types';

const fv = (value: string | boolean | null, confidence = 0.95) => ({ value, confidence });
const fields = {
  vendorName: fv('Northwind'),
  vendorTaxId: fv('84-2913377'),
  invoiceNumber: fv('NW-1'),
  invoiceDate: fv('2026-09-16'),
  dueDate: fv('2026-10-16', 0.6),
  currency: fv('USD'),
  subtotal: fv('100.00'),
  tax: fv('8.25'),
  total: fv('108.25'),
  poNumber: fv(null),
  paymentTerms: fv('Net 30'),
  bankDetailsPresent: fv(true),
  bankAccount: fv('021000089-004417829310'),
} as Fields;
const items: LineItemRow[] = [
  { description: fv('Paper'), qty: fv('2'), unitPrice: fv('25.00'), amount: fv('50.00') },
  { description: fv('Toner'), qty: fv('1'), unitPrice: fv('50.00'), amount: fv('50.00') },
];

describe('draft and changes', () => {
  it('sends only what changed', () => {
    const original = draftFrom(fields, items);
    const edited = structuredClone(original);
    expect(changes(original, edited)).toEqual({
      fields: undefined,
      lineItems: undefined,
      count: 0,
    });
    edited.fields.total = '108.26';
    edited.lineItems[1]!.description = 'Toner cartridge';
    const c = changes(original, edited);
    expect(c.fields).toEqual({ total: '108.26' });
    expect(c.lineItems).toHaveLength(2);
    expect(c.count).toBe(2);
  });
});

describe('live totals', () => {
  it('checks line items against the subtotal and subtotal + tax against the total', () => {
    const d = draftFrom(fields, items);
    expect(totals(d)).toMatchObject({
      lineSum: '100.00',
      expectedTotal: '108.25',
      linesMatchSubtotal: true,
      totalMatches: true,
    });
    d.lineItems[0]!.amount = '60.00';
    d.fields.total = '108.27';
    const t = totals(d);
    expect(t.lineSum).toBe('110.00');
    expect(t.linesMatchSubtotal).toBe(false);
    expect(t.totalMatches).toBe(false);
    expect(t.rowMismatch).toEqual([true, false]);
  });

  it('tolerates one cent and handles blanks', () => {
    const d = draftFrom(fields, items);
    d.fields.total = '108.26';
    expect(totals(d).totalMatches).toBe(true);
    d.fields.tax = '';
    expect(totals(d).totalMatches).toBeNull();
  });

  it('computes a row amount from qty × unit price', () => {
    expect(rowAmount('3', '142.90')).toBe('428.70');
    expect(rowAmount('1,600', '0.85')).toBeNull();
    expect(rowAmount('1600', '0.85')).toBe('1360.00');
  });
});

describe('field highlighting', () => {
  const rules: RuleResult[] = [
    {
      id: 'math_total',
      label: '',
      passed: false,
      severity: 'error',
      message: '',
      fields: ['total'],
    },
    {
      id: 'known_vendor',
      label: '',
      passed: false,
      severity: 'warning',
      message: '',
      fields: ['vendorName'],
    },
  ];

  it('red for failing rules, amber for low confidence or warnings, cleared by editing', () => {
    expect(fieldState('total', fields.total, rules, 0.85, false)).toBe('error');
    expect(fieldState('total', fields.total, rules, 0.85, true)).toBe('error'); // still failing after edit
    expect(fieldState('dueDate', fields.dueDate, rules, 0.85, false)).toBe('warning');
    expect(fieldState('dueDate', fields.dueDate, rules, 0.85, true)).toBe('edited');
    expect(fieldState('vendorName', fields.vendorName, rules, 0.85, false)).toBe('warning');
    expect(fieldState('currency', fields.currency, rules, 0.85, false)).toBe('ok');
    expect(fieldState('dueDate', fields.dueDate, rules, 0.5, false)).toBe('ok');
  });
});

describe('geometry and navigation', () => {
  it('turns a normalised box into padded percentages, clamped to the page', () => {
    expect(boxStyle({ page: 0, x0: 0.1, y0: 0.2, x1: 0.3, y1: 0.25 }, 0)).toEqual({
      left: '10.000%',
      top: '20.000%',
      width: '20.000%',
      height: '5.000%',
    });
    expect(boxStyle({ page: 0, x0: 0, y0: 0, x1: 1, y1: 1 })).toEqual({
      left: '0.000%',
      top: '0.000%',
      width: '100.000%',
      height: '100.000%',
    });
  });

  it('J/K neighbours', () => {
    expect(neighbour(['a', 'b', 'c'], 'b', 1)).toBe('c');
    expect(neighbour(['a', 'b', 'c'], 'a', -1)).toBeNull();
    expect(neighbour(['a', 'b'], 'x', 1)).toBe('a');
  });

  it('ignores shortcuts while typing', () => {
    expect(isTyping({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: 'DIV', isContentEditable: false } as unknown as EventTarget)).toBe(
      false,
    );
    expect(isTyping(null)).toBe(false);
  });
});
