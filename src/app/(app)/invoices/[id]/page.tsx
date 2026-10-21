'use client';

import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { ChecksBanner } from '@/components/invoice/checks';
import { DocumentViewer, type Highlight } from '@/components/invoice/document-viewer';
import { ReviewForm } from '@/components/invoice/review-form';
import { EventList, PipelineSteps } from '@/components/invoice/timeline';
import { StatusBadge } from '@/components/invoice/badges';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiError, errorMessage } from '@/lib/api';
import { FIELD_LABELS, money } from '@/lib/format';
import { useInvoice, useInvoiceActions, useInvoices, useMe, useSettings } from '@/lib/queries';
import { changes, draftFrom, isTyping, neighbour, type Draft } from '@/lib/review';
import {
  FIELD_NAMES,
  type FieldName,
  type InvoiceDetail,
  type RuleResult,
  type Validation,
} from '@/lib/types';

function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const inv = useInvoice(id);
  if (inv.isLoading || !inv.data) {
    return (
      <div className="flex flex-1 items-center justify-center p-12 text-muted-foreground">
        {inv.error ? (
          errorMessage(inv.error)
        ) : (
          <Loader2 className="size-5 animate-spin" aria-label="Loading invoice" />
        )}
      </div>
    );
  }
  if (!inv.data.fields || !inv.data.lineItems) return <Processing invoice={inv.data} />;
  // Remount the editor when the server copy changes (save, approve, another reviewer).
  return (
    <Editor key={`${inv.data.id}-${inv.data.updatedAt}-${inv.data.status}`} invoice={inv.data} />
  );
}

function Processing({ invoice }: { invoice: InvoiceDetail }) {
  return (
    <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 p-12 text-center">
      {invoice.status === 'FAILED' ? (
        <>
          <X className="size-8 text-destructive" />
          <h1 className="text-lg font-semibold">Extraction failed</h1>
          <p className="text-sm text-muted-foreground">
            The workflow could not read {invoice.document.filename}. Details below.
          </p>
        </>
      ) : (
        <>
          <Loader2 className="size-8 animate-spin text-primary" />
          <h1 className="text-lg font-semibold">Reading {invoice.document.filename}…</h1>
          <p className="text-sm text-muted-foreground">
            n8n is running the extractor. This page updates on its own.
          </p>
        </>
      )}
      <PipelineSteps invoice={invoice} />
      <div className="w-full text-left">
        <EventList invoice={invoice} />
      </div>
    </div>
  );
}

function Editor({ invoice }: { invoice: InvoiceDetail }) {
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const settings = useSettings();
  const actions = useInvoiceActions(invoice.id);
  const queue = useInvoices({ queue: 'review', pageSize: 100 }, false);
  const threshold = settings.data?.confidenceThreshold ?? 0.85;

  const original = useMemo(() => draftFrom(invoice.fields!, invoice.lineItems!), [invoice]);
  const [draft, setDraft] = useState<Draft>(original);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [live, setLive] = useState<Validation | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | 'approve' | 'reject' | 'duplicate'>(null);

  const reviewable = invoice.status === 'NEEDS_REVIEW' || invoice.status === 'PENDING_ADMIN';
  const adminOnly = invoice.status === 'PENDING_ADMIN' && me.data?.role !== 'ADMIN';
  const diff = changes(original, draft);
  const dirty = diff.count > 0;
  const rules: RuleResult[] = useMemo(
    () => live?.ruleResults ?? invoice.ruleResults ?? [],
    [live, invoice.ruleResults],
  );
  const reasons = live?.reasons ?? invoice.reviewReasons;
  const failing = rules.filter((r) => !r.passed);
  const onlyNewVendor = failing.length > 0 && failing.every((r) => r.id === 'known_vendor');

  // Live re-validation: the server runs the same rules on the unsaved edits.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!reviewable) return;
    clearTimeout(timer.current);
    if (!dirty) {
      setLive(null);
      return;
    }
    const ctrl = new AbortController();
    timer.current = setTimeout(() => {
      actions
        .validate({ fields: diff.fields, lineItems: diff.lineItems }, ctrl.signal)
        .then(setLive)
        .catch(() => undefined);
    }, 350);
    return () => {
      clearTimeout(timer.current);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run on draft changes only
  }, [draft]);

  const change = (d: Draft) => {
    const next = new Set(touched);
    for (const name of Object.keys(d.fields) as FieldName[])
      if (d.fields[name] !== draft.fields[name]) next.add(name);
    setTouched(next);
    setDraft(d);
  };

  const highlights: Highlight[] = useMemo(() => {
    const out: Highlight[] = [];
    for (const name of FIELD_NAMES) {
      const fv = invoice.fields![name];
      if (!fv?.bbox) continue;
      const red = rules.some((r) => !r.passed && r.severity === 'error' && r.fields.includes(name));
      out.push({
        key: `field:${name}`,
        bbox: fv.bbox,
        tone: red ? 'error' : fv.confidence < threshold ? 'warning' : 'muted',
        label: FIELD_LABELS[name],
      });
    }
    invoice.lineItems!.forEach(
      (li, i) =>
        li.bbox &&
        out.push({ key: `line:${i}`, bbox: li.bbox, tone: 'muted', label: `Line ${i + 1}` }),
    );
    return out;
  }, [invoice, rules, threshold]);

  const focusFromBox = (key: string) => {
    setActive(key);
    const el = document.getElementById(key.startsWith('field:') ? `f-${key.slice(6)}` : '');
    el?.focus({ preventScroll: false });
  };

  const save = async () => {
    if (!dirty) return true;
    try {
      await actions.save.mutateAsync({ fields: diff.fields, lineItems: diff.lineItems });
      toast.success(`Saved ${diff.count} correction${diff.count === 1 ? '' : 's'}`);
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    }
  };

  const ids = useMemo(() => queue.data?.items.map((r) => r.id) ?? [], [queue.data]);
  const go = useCallback(
    (dir: 1 | -1) => {
      const next = neighbour(ids, invoice.id, dir);
      if (next) router.push(`/invoices/${next}?queue=review`);
      else toast.message(dir === 1 ? 'End of the review queue' : 'Start of the review queue');
    },
    [ids, invoice.id, router],
  );

  const approveNow = async (body: { overrideReason?: string; createVendor?: boolean }) => {
    if (!(await save())) return;
    try {
      const res = await actions.approve.mutateAsync(body);
      toast.success(
        res.status === 'PENDING_ADMIN'
          ? 'Approved: sent to a finance admin (above the limit)'
          : 'Approved: export started',
      );
      setDialog(null);
      if (params.get('queue') === 'review') go(1);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RULES_FAILING') setDialog('approve');
      else toast.error(errorMessage(err));
    }
  };
  const startApprove = () => {
    if (!reviewable || adminOnly) return;
    if (failing.length > 0) setDialog('approve');
    else void approveNow({});
  };

  // Keyboard: A approve, R reject, J/K next/previous in the review queue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || dialog) return;
      const k = e.key.toLowerCase();
      if (k === 'a') startApprove();
      else if (k === 'r' && reviewable) setDialog('reject');
      else if (k === 'j') go(1);
      else if (k === 'k') go(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const vendorName =
    invoice.vendor?.name ?? (draft.fields.vendorName as string | null) ?? 'Unknown vendor';

  return (
    <div className="grid min-h-0 flex-1 lg:h-full lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
      <div className="min-h-[60vh] border-b lg:min-h-0 lg:border-b-0 lg:border-r">
        <DocumentViewer
          documentId={invoice.document.id}
          filename={invoice.document.filename}
          pages={invoice.document.pages ?? 1}
          pageInfo={invoice.document.pageInfo}
          highlights={highlights}
          activeKey={active}
          onBoxClick={focusFromBox}
        />
      </div>
      <div className="flex min-h-0 flex-col">
        <header className="space-y-2 border-b px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/inbox" className="flex items-center gap-1 hover:text-foreground">
              <ArrowLeft className="size-3.5" /> Inbox
            </Link>
            <span className="ml-auto flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label="Previous in queue (K)"
                onClick={() => go(-1)}
              >
                <ChevronUp className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label="Next in queue (J)"
                onClick={() => go(1)}
              >
                <ChevronDown className="size-4" />
              </Button>
            </span>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight">{vendorName}</h1>
              <p className="text-sm text-muted-foreground">
                {invoice.invoiceNumber ?? 'No number'} · {money(invoice.total, invoice.currency)}
                {invoice.vendor
                  ? ` · usually ${money(invoice.vendor.avgTotal, invoice.currency)}`
                  : ' · not in vendor master'}
              </p>
            </div>
            <StatusBadge status={invoice.status} />
          </div>
          <PipelineSteps invoice={invoice} />
        </header>

        <Tabs defaultValue="review" className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mx-4 mt-3 self-start">
            <TabsTrigger value="review">Review</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
          </TabsList>
          <TabsContent value="review" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
            <div className="space-y-4">
              {reviewable && <ChecksBanner rules={rules} reasons={reasons} live={!!live} />}
              {invoice.status === 'FAILED' && invoice.exportError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm">
                  <div className="font-medium text-destructive">Export failed after 3 attempts</div>
                  <div className="text-muted-foreground">{invoice.exportError}</div>
                  <Button
                    size="sm"
                    className="mt-2"
                    loading={actions.retryExport.isPending}
                    onClick={() =>
                      actions.retryExport.mutateAsync().then(
                        () => toast.success('Export started again'),
                        (e) => toast.error(errorMessage(e)),
                      )
                    }
                  >
                    <RotateCcw className="size-3.5" /> Retry export
                  </Button>
                </div>
              )}
              {invoice.status === 'EXPORTED' && (
                <div className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                  Exported → <span className="font-mono">{invoice.exportedRef}</span>
                </div>
              )}
              {invoice.duplicateOfId && (
                <div className="rounded-lg border px-3 py-2 text-sm">
                  Marked as a duplicate of{' '}
                  <Link
                    className="font-medium underline"
                    href={`/invoices/${invoice.duplicateOfId}`}
                  >
                    the original invoice
                  </Link>
                  .
                </div>
              )}
              <ReviewForm
                fields={invoice.fields!}
                draft={draft}
                onChange={change}
                rules={reviewable ? rules : []}
                threshold={threshold}
                touched={touched}
                activeKey={active}
                onFocusKey={setActive}
                readOnly={!reviewable}
                currency={(draft.fields.currency as string | null) ?? invoice.currency}
              />
              <p className="text-xs text-muted-foreground">
                Extracted by {invoice.extractedBy} in {invoice.extractionMs} ms
                {invoice.warnings.length ? ` · ${invoice.warnings.join('; ')}` : ''}
              </p>
            </div>
          </TabsContent>
          <TabsContent value="timeline" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
            <EventList invoice={invoice} />
          </TabsContent>
        </Tabs>

        {reviewable && (
          <footer className="flex flex-wrap items-center gap-2 border-t bg-background px-4 py-3">
            <Button
              onClick={startApprove}
              disabled={adminOnly}
              loading={actions.approve.isPending}
              title={
                adminOnly ? 'Above the approval limit: a finance admin approves' : 'Approve (A)'
              }
            >
              <Check className="size-4" /> Approve{' '}
              <kbd className="ml-1 rounded bg-primary-foreground/20 px-1 text-[10px]">A</kbd>
            </Button>
            <Button variant="outline" onClick={() => setDialog('reject')}>
              <X className="size-4" /> Reject{' '}
              <kbd className="ml-1 rounded bg-muted px-1 text-[10px]">R</kbd>
            </Button>
            <Button variant="outline" onClick={() => setDialog('duplicate')}>
              <Copy className="size-4" /> Mark as duplicate
            </Button>
            {dirty && (
              <Button
                variant="ghost"
                className="ml-auto"
                onClick={() => void save()}
                loading={actions.save.isPending}
              >
                <Save className="size-4" /> Save {diff.count} change{diff.count === 1 ? '' : 's'}
              </Button>
            )}
            {adminOnly && (
              <p className="w-full text-xs text-muted-foreground">
                Above the approval limit: waiting for a finance admin.
              </p>
            )}
          </footer>
        )}
      </div>

      <ApproveDialog
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        failing={failing}
        newVendorOnly={onlyNewVendor}
        hasNewVendor={failing.some((r) => r.id === 'known_vendor')}
        busy={actions.approve.isPending || actions.save.isPending}
        onConfirm={approveNow}
      />
      <ReasonDialog
        open={dialog === 'reject'}
        title="Reject invoice"
        description="The reason is stored with the invoice and shown in its history."
        placeholder="e.g. Line items don't add up; asked the vendor for a corrected invoice"
        confirm="Reject"
        busy={actions.reject.isPending}
        onClose={() => setDialog(null)}
        onConfirm={(reason) =>
          actions.reject.mutateAsync(reason).then(
            () => {
              toast.success('Rejected');
              setDialog(null);
            },
            (e) => toast.error(errorMessage(e)),
          )
        }
      />
      <ReasonDialog
        open={dialog === 'duplicate'}
        title="Mark as duplicate"
        description={
          invoice.duplicateCandidateId
            ? 'It will be linked to the earlier invoice the duplicate check found.'
            : 'No earlier invoice was matched automatically; it will be rejected as a duplicate.'
        }
        placeholder="Optional note"
        optional
        confirm="Mark as duplicate"
        busy={actions.duplicate.isPending}
        onClose={() => setDialog(null)}
        onConfirm={(reason) =>
          actions.duplicate
            .mutateAsync({
              duplicateOfId: invoice.duplicateCandidateId,
              reason: reason || undefined,
            })
            .then(
              () => {
                toast.success('Marked as duplicate');
                setDialog(null);
              },
              (e) => toast.error(errorMessage(e)),
            )
        }
      />
    </div>
  );
}

function ApproveDialog({
  open,
  onClose,
  failing,
  newVendorOnly,
  hasNewVendor,
  busy,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  failing: RuleResult[];
  newVendorOnly: boolean;
  hasNewVendor: boolean;
  busy: boolean;
  onConfirm: (b: { overrideReason?: string; createVendor?: boolean }) => void;
}) {
  const [reason, setReason] = useState('');
  const [addVendor, setAddVendor] = useState(true);
  const needsReason = !(newVendorOnly && addVendor);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="Approve anyway?"
        description="Some checks still fail. Approving sends the invoice to export."
      >
        <ul className="mb-3 space-y-1 text-sm">
          {failing.map((r) => (
            <li key={r.id} className={r.severity === 'error' ? 'text-destructive' : ''}>
              • {r.message}
            </li>
          ))}
        </ul>
        {hasNewVendor && (
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={addVendor}
              onChange={(e) => setAddVendor(e.target.checked)}
              className="accent-[var(--primary)]"
            />
            Add this vendor to the vendor master (with these bank details)
          </label>
        )}
        {needsReason && (
          <Textarea
            aria-label="Reason for approving anyway"
            placeholder="Why is it OK? e.g. Confirmed the new bank account with the vendor by phone"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
          />
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={needsReason && reason.trim().length < 3}
            loading={busy}
            onClick={() =>
              onConfirm({
                overrideReason: needsReason ? reason.trim() : undefined,
                createVendor: hasNewVendor && addVendor,
              })
            }
          >
            Approve
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReasonDialog({
  open,
  title,
  description,
  placeholder,
  confirm,
  optional,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  placeholder: string;
  confirm: string;
  optional?: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} description={description}>
        <Textarea
          aria-label="Reason"
          placeholder={placeholder}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          autoFocus
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!optional && reason.trim().length < 3}
            loading={busy}
            onClick={() => onConfirm(reason.trim())}
          >
            {confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ReviewPage />
    </Suspense>
  );
}
