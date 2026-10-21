'use client';

import { Download, Loader2, Minus, Plus, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { boxStyle } from '@/lib/review';
import type { BBox, PageInfo } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface Highlight {
  key: string;
  bbox: BBox;
  tone: 'active' | 'error' | 'warning' | 'muted';
  label?: string;
}

const ZOOMS = [0.6, 0.8, 1, 1.25, 1.5, 2];

/**
 * The invoice pages as images (rendered and straightened by the extractor exactly like the
 * extraction saw them), with bounding boxes drawn on top. The active box scrolls into view.
 */
export function DocumentViewer({
  documentId,
  filename,
  pages,
  pageInfo,
  highlights,
  activeKey,
  onBoxClick,
}: {
  documentId: string;
  filename: string;
  pages: number;
  pageInfo: PageInfo[] | null;
  highlights: Highlight[];
  activeKey: string | null;
  onBoxClick?: (key: string) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const zi = ZOOMS.indexOf(zoom);

  useEffect(() => {
    if (!activeKey) return;
    const el = scroller.current?.querySelector<HTMLElement>(
      `[data-box="${CSS.escape(activeKey)}"]`,
    );
    el?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  }, [activeKey, zoom]);

  const visible = highlights.filter((h) => h.key === activeKey || showAll || h.tone === 'error');
  const ocr = pageInfo?.some((p) => p.ocr);
  const rotation = pageInfo?.find((p) => Math.abs(p.rotation) >= 0.05)?.rotation;

  return (
    <div className="flex h-full min-h-0 flex-col bg-muted/40">
      <div className="flex flex-wrap items-center gap-2 border-b bg-background px-3 py-2 text-xs">
        <span className="min-w-0 flex-1 truncate font-medium" title={filename}>
          {filename}
        </span>
        {ocr && (
          <span
            className="flex items-center gap-1 rounded bg-accent px-1.5 py-0.5 text-accent-foreground"
            title="Scanned: read with OCR"
          >
            <ScanLine className="size-3" aria-hidden /> OCR
            {rotation ? ` · straightened ${Math.abs(rotation).toFixed(1)}°` : ''}
          </span>
        )}
        <label className="flex items-center gap-1.5 text-muted-foreground">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
            className="accent-[var(--primary)]"
          />
          All boxes
        </label>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Zoom out"
            disabled={zi <= 0}
            onClick={() => setZoom(ZOOMS[zi - 1]!)}
          >
            <Minus className="size-3.5" />
          </Button>
          <button
            type="button"
            className="w-11 tabular-nums text-muted-foreground"
            onClick={() => setZoom(1)}
            title="Fit width"
          >
            {Math.round(zoom * 100)}%
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Zoom in"
            disabled={zi >= ZOOMS.length - 1}
            onClick={() => setZoom(ZOOMS[zi + 1]!)}
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
        <Button variant="ghost" size="icon" className="size-7" asChild>
          <a
            href={`/api/backend/documents/${documentId}/file`}
            target="_blank"
            rel="noreferrer"
            aria-label="Open the original file"
          >
            <Download className="size-3.5" />
          </a>
        </Button>
      </div>
      <div
        ref={scroller}
        className="min-h-0 flex-1 overflow-auto p-4"
        data-testid="document-viewer"
      >
        <div
          className="mx-auto flex flex-col gap-4"
          style={{ width: `${zoom * 100}%`, maxWidth: zoom <= 1 ? 900 : undefined }}
        >
          {Array.from({ length: Math.max(pages, 1) }, (_, page) => (
            <PageImage
              key={page}
              src={`/api/backend/documents/${documentId}/pages/${page}`}
              page={page}
              info={pageInfo?.[page]}
              highlights={visible.filter((h) => h.bbox.page === page)}
              activeKey={activeKey}
              onBoxClick={onBoxClick}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

const TONE: Record<Highlight['tone'], string> = {
  active: 'border-2 border-primary bg-primary/15 ring-4 ring-primary/20',
  error: 'border-2 border-destructive/80 bg-destructive/10',
  warning: 'border border-warning bg-warning/15',
  muted: 'border border-primary/40 bg-primary/5',
};

function PageImage({
  src,
  page,
  info,
  highlights,
  activeKey,
  onBoxClick,
}: {
  src: string;
  page: number;
  info?: PageInfo;
  highlights: Highlight[];
  activeKey: string | null;
  onBoxClick?: (key: string) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const ratio = info ? info.height / info.width : 1.294;
  return (
    <div
      className="relative w-full overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-black/5"
      style={{ aspectRatio: `1 / ${ratio}` }}
    >
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-label="Rendering page" />
        </div>
      )}
      {/* An authenticated API image (page render), not a static asset: a plain <img>. */}
      <img
        src={src}
        alt={`Page ${page + 1}`}
        className={cn(
          'block h-full w-full select-none object-contain transition-opacity',
          loaded ? 'opacity-100' : 'opacity-0',
        )}
        onLoad={() => setLoaded(true)}
        draggable={false}
      />
      {highlights.map((h) => (
        <button
          key={h.key}
          type="button"
          data-box={h.key}
          aria-label={h.label ? `Highlight: ${h.label}` : 'Highlight'}
          title={h.label}
          onClick={() => onBoxClick?.(h.key)}
          className={cn(
            'absolute rounded-[3px] transition-all',
            TONE[h.key === activeKey ? 'active' : h.tone],
          )}
          style={boxStyle(h.bbox)}
        />
      ))}
    </div>
  );
}
