'use client';

import { CheckCircle2, Copy, FileUp, Loader2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { errorMessage } from '@/lib/api';
import { bytes } from '@/lib/format';
import { useUpload } from '@/lib/queries';
import type { UploadResult } from '@/lib/types';
import { cn } from '@/lib/utils';

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp,application/pdf,image/*';

export default function UploadPage() {
  const upload = useUpload();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);

  const add = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list))
      if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    setFiles(next.slice(0, 20));
  };

  const send = async () => {
    try {
      const res = await upload.mutateAsync(files);
      setResults((r) => [...res.results, ...r]);
      setFiles([]);
      const ok = res.results.filter((r) => r.ok && !r.duplicate).length;
      toast.success(`${ok} invoice${ok === 1 ? '' : 's'} sent to the intake workflow`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-xl font-semibold tracking-tight">Upload invoices</h1>
      <p className="text-sm text-muted-foreground">
        PDFs or images (scans and phone photos are read with OCR). Each file goes to the n8n intake
        workflow; identical files are rejected with a link to the original.
      </p>

      <div
        role="button"
        tabIndex={0}
        aria-label="Choose invoice files or drop them here"
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className={cn(
          'mt-5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors',
          over ? 'border-primary bg-primary/5' : 'hover:bg-accent/40',
        )}
      >
        <FileUp className="size-8 text-primary" aria-hidden />
        <div className="font-medium">Drop invoices here or click to choose</div>
        <div className="text-xs text-muted-foreground">
          PDF, PNG, JPG, TIFF or WebP · up to 20 files
        </div>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          data-testid="file-input"
          onChange={(e) => add(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <Card className="mt-4">
          <CardContent className="space-y-2 p-4">
            {files.map((f) => (
              <div
                key={f.name + f.size}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="truncate">{f.name}</span>
                <span className="flex items-center gap-3 text-xs text-muted-foreground">
                  {bytes(f.size)}
                  <button
                    type="button"
                    className="hover:text-destructive"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles(files.filter((x) => x !== f))}
                  >
                    <XCircle className="size-4" />
                  </button>
                </span>
              </div>
            ))}
            <div className="flex justify-end pt-2">
              <Button onClick={send} loading={upload.isPending}>
                Upload {files.length} file{files.length === 1 ? '' : 's'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {results.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-sm font-medium">Sent to n8n</h2>
          <ul className="divide-y rounded-lg border" data-testid="upload-results">
            {results.map((r, i) => (
              <li key={i} className="flex items-center gap-3 px-3 py-2 text-sm">
                {!r.ok ? (
                  <XCircle className="size-4 text-destructive" aria-hidden />
                ) : r.duplicate ? (
                  <Copy className="size-4 text-warning" aria-hidden />
                ) : (
                  <CheckCircle2 className="size-4 text-success" aria-hidden />
                )}
                <span className="min-w-0 flex-1 truncate">{r.filename}</span>
                {!r.ok ? (
                  <span className="text-xs text-destructive">{r.error}</span>
                ) : r.duplicate ? (
                  <span className="text-xs">
                    Duplicate file ·{' '}
                    {r.invoiceId ? (
                      <Link className="underline" href={`/invoices/${r.invoiceId}`}>
                        open the original
                      </Link>
                    ) : (
                      'already received'
                    )}
                  </span>
                ) : (
                  <Link
                    className="flex items-center gap-1 text-xs text-primary underline"
                    href={`/invoices/${r.invoiceId}`}
                  >
                    <Loader2 className="size-3 animate-spin" aria-hidden /> extracting · open
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
