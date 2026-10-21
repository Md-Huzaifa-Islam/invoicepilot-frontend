'use client';

import {
  BarChart3,
  Bell,
  Building2,
  FileUp,
  Inbox,
  LogOut,
  Mail,
  Settings,
  Sheet,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';

import { Logo } from '@/components/brand';
import { useInvoices, useMe, useNotifications } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

const NAV = [
  { href: '/inbox', label: 'Inbox', icon: Inbox, badge: 'review' as const },
  { href: '/upload', label: 'Upload', icon: FileUp },
  { href: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { href: '/vendors', label: 'Vendors', icon: Building2 },
  { href: '/exports', label: 'Exports', icon: Sheet },
  { href: '/workflows', label: 'Workflows', icon: Workflow },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const DEMO = [
  { href: '/email-simulator', label: 'Email simulator', icon: Mail },
  { href: '/dev/inbox', label: 'Dev inbox', icon: Bell, badge: 'alerts' as const },
];

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const me = useMe();
  const queue = useInvoices({ queue: 'review', pageSize: 1 });
  const notes = useNotifications();
  const counts = queue.data?.counts ?? {};
  const badges = {
    review: (counts.NEEDS_REVIEW ?? 0) + (counts.PENDING_ADMIN ?? 0),
    alerts: (notes.data ?? []).filter((n) => Date.now() - Date.parse(n.createdAt) < 24 * 3600_000)
      .length,
  };

  const item = (n: {
    href: string;
    label: string;
    icon: typeof Inbox;
    badge?: keyof typeof badges;
  }) => {
    const active =
      pathname === n.href ||
      pathname.startsWith(`${n.href}/`) ||
      (n.href === '/inbox' && pathname.startsWith('/invoices/'));
    const count = n.badge ? badges[n.badge] : 0;
    return (
      <Link
        key={n.href}
        href={n.href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
          active && 'bg-accent font-medium text-accent-foreground',
        )}
      >
        <n.icon className="size-4" aria-hidden />
        <span className="flex-1">{n.label}</span>
        {count > 0 && (
          <span
            className="rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary"
            aria-label={`${count} waiting`}
          >
            {count}
          </span>
        )}
      </Link>
    );
  };

  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <Logo className="px-1.5 pt-1" />
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map(item)}
      </nav>
      <div>
        <div className="px-2.5 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground/80">
          Demo tools
        </div>
        <nav aria-label="Demo tools" className="flex flex-col gap-0.5">
          {DEMO.map(item)}
        </nav>
      </div>
      <div className="mt-auto flex flex-col gap-3 border-t pt-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0 text-sm">
            <div className="truncate font-medium">{me.data?.name ?? ' '}</div>
            <div className="truncate text-xs text-muted-foreground">
              {me.data?.email} · {me.data?.role === 'ADMIN' ? 'Finance admin' : 'AP clerk'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: '/login' })}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
        <ThemeToggle className="self-start" />
      </div>
    </div>
  );
}
