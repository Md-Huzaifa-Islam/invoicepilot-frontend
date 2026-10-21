'use client';

import { Mail, Paperclip, Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';
import { bytes, relative } from '@/lib/format';
import { useEmails, usePendingFiles, useSendEmail, useVendors } from '@/lib/queries';

const UNKNOWN_SENDER = 'billing@new-supplier.example';

export default function EmailSimulatorPage() {
  const pending = usePendingFiles();
  const emails = useEmails();
  const vendors = useVendors();
  const send = useSendEmail();
  const [from, setFrom] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('Hi, please find our invoice attached. Kind regards');
  const [chosen, setChosen] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);

  const senders = [
    ...new Set([
      ...(vendors.data ?? []).map((v) => v.email).filter((e): e is string => !!e),
      UNKNOWN_SENDER,
    ]),
  ];
  const toggle = (name: string) =>
    setChosen((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await send.mutateAsync({
        from: from || senders[0]!,
        subject: subject || 'Invoice',
        body,
        pending: chosen,
        files,
      });
      toast.success(
        `E-mail delivered to the mock mailbox with ${res.attachments.length} attachment${res.attachments.length === 1 ? '' : 's'}`,
      );
      setChosen([]);
      setFiles([]);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Email simulator</h1>
        <p className="mb-4 text-sm text-muted-foreground">
          Sends an e-mail into the mock mailbox (
          <code className="text-xs">inbox-drop/incoming</code>). n8n&apos;s folder watcher picks it
          up, stores PDF/PNG/JPG attachments, ignores anything else and logs the sender. With IMAP
          credentials, workflow 02b does the same for a real inbox.
        </p>
        <Card>
          <CardContent className="p-4">
            <form onSubmit={submit} className="space-y-3">
              <div>
                <Label htmlFor="from">From</Label>
                <Input
                  id="from"
                  list="senders"
                  value={from}
                  placeholder={senders[0] ?? 'vendor@example.com'}
                  onChange={(e) => setFrom(e.target.value)}
                />
                <datalist id="senders">
                  {senders.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={subject}
                  placeholder="Invoice"
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="body">Message</Label>
                <Textarea
                  id="body"
                  rows={2}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>
              <div>
                <div className="mb-1 text-sm font-medium">Attach demo invoices</div>
                {(pending.data ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No demo invoices waiting (run make seed).
                  </p>
                ) : (
                  <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
                    {pending.data!.map((p) => (
                      <label key={p.name} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={chosen.includes(p.name)}
                          onChange={() => toggle(p.name)}
                          className="accent-[var(--primary)]"
                        />
                        <span className="flex-1 truncate">{p.name}</span>
                        <span className="text-xs text-muted-foreground">{bytes(p.size)}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Label htmlFor="extra">Other attachments (any type)</Label>
                <Input
                  id="extra"
                  type="file"
                  multiple
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                loading={send.isPending}
                disabled={chosen.length + files.length === 0}
              >
                <Send className="size-4" /> Send e-mail
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="self-start">
        <CardHeader>
          <CardTitle className="text-base">E-mail intake log</CardTitle>
        </CardHeader>
        <CardContent>
          {(emails.data ?? []).length === 0 ? (
            <EmptyState
              icon={Mail}
              title="No e-mails yet"
              description="Messages appear here as n8n processes them."
            />
          ) : (
            <ul className="divide-y" data-testid="email-log">
              {emails.data!.map((m) => (
                <li key={m.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{m.fromAddress}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {relative(m.receivedAt)}
                    </span>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {m.subject || '(no subject)'}
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {m.attachments.map((a) => (
                      <li key={a.filename} className="flex items-center gap-2 text-xs">
                        <Paperclip className="size-3 text-muted-foreground" aria-hidden />
                        <span className="truncate">{a.filename}</span>
                        <Badge
                          variant={
                            a.outcome.startsWith('received')
                              ? 'success'
                              : a.outcome === 'queued'
                                ? 'outline'
                                : a.outcome.startsWith('duplicate')
                                  ? 'warning'
                                  : 'secondary'
                          }
                        >
                          {a.outcome.startsWith('received')
                            ? 'stored'
                            : a.outcome.startsWith('duplicate')
                              ? 'duplicate'
                              : a.outcome === 'queued'
                                ? 'processing…'
                                : 'ignored'}
                        </Badge>
                        {a.invoiceId && (
                          <Link
                            href={`/invoices/${a.invoiceId}`}
                            className="text-primary underline"
                          >
                            open
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
