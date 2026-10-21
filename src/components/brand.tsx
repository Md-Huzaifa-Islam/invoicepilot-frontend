import Link from 'next/link';

import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M10 6.5h9l4.5 4.5v14a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1z"
        fill="#fff"
        opacity="0.92"
      />
      <rect x="12" y="13" width="8" height="1.8" rx="0.9" className="fill-primary" opacity="0.55" />
      <rect
        x="12"
        y="16.5"
        width="6"
        height="1.8"
        rx="0.9"
        className="fill-primary"
        opacity="0.55"
      />
      <path
        d="m15.5 21.2 1.8 1.8 3.6-3.8"
        stroke="#16a34a"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ href = '/inbox', className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn('flex items-center gap-2 font-semibold tracking-tight', className)}
    >
      <LogoMark />
      <span>InvoicePilot</span>
    </Link>
  );
}
