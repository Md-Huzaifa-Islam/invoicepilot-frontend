'use client';

import { toast } from 'sonner';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { errorMessage } from '@/lib/api';
import { useMe, useSettings, useUpdateSettings } from '@/lib/queries';
import type { Settings } from '@/lib/types';

export default function SettingsPage() {
  const settings = useSettings();
  const update = useUpdateSettings();
  const me = useMe();
  const admin = me.data?.role === 'ADMIN';
  const s = settings.data;
  if (!s) return null;

  const put = (patch: Partial<Omit<Settings, 'integrations'>>) =>
    update.mutateAsync(patch).then(
      () => toast.success('Settings saved'),
      (e) => toast.error(errorMessage(e)),
    );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          {admin
            ? 'Changes apply to the next invoices immediately.'
            : 'Only a finance admin can change these.'}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Routing</CardTitle>
          <CardDescription>When an invoice may skip human review.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <Label htmlFor="threshold">
              Confidence threshold: {Math.round(s.confidenceThreshold * 100)}%
            </Label>
            <input
              id="threshold"
              type="range"
              min={50}
              max={99}
              step={1}
              disabled={!admin}
              defaultValue={Math.round(s.confidenceThreshold * 100)}
              onMouseUp={(e) =>
                void put({
                  confidenceThreshold: Number((e.target as HTMLInputElement).value) / 100,
                })
              }
              onKeyUp={(e) =>
                void put({
                  confidenceThreshold: Number((e.target as HTMLInputElement).value) / 100,
                })
              }
              className="mt-2 w-full accent-[var(--primary)]"
            />
            <p className="text-xs text-muted-foreground">
              Any field below this goes to review (highlighted amber).
            </p>
          </div>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="font-medium">Auto-approve</span>
              <span className="block text-xs text-muted-foreground">
                Confident invoices that pass every check go straight to export.
              </span>
            </span>
            <Switch
              checked={s.autoApprove}
              disabled={!admin}
              onCheckedChange={(v) => void put({ autoApprove: v })}
              aria-label="Auto-approve"
            />
          </label>
          <div>
            <Label htmlFor="limit">Finance-admin approval above</Label>
            <Input
              id="limit"
              inputMode="decimal"
              disabled={!admin}
              defaultValue={s.approvalLimit ?? ''}
              placeholder="No limit"
              onBlur={(e) =>
                void put({ approvalLimit: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Invoices above this total (in their own currency) need an admin after the clerk.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Export</CardTitle>
          <CardDescription>Where workflow 03 sends approved invoices.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <Label htmlFor="target">Target</Label>
            <NativeSelect
              id="target"
              disabled={!admin}
              value={s.exportTarget}
              onChange={(e) =>
                void put({ exportTarget: e.target.value as Settings['exportTarget'] })
              }
            >
              <option value="csv">CSV file (exports/invoices.csv)</option>
              <option value="sheets">
                Google Sheets {s.integrations.googleSheetsConfigured ? '' : '(not configured)'}
              </option>
              <option value="xero">Xero (interface stub)</option>
            </NativeSelect>
          </div>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="font-medium">Simulate export outage</span>
              <span className="block text-xs text-muted-foreground">
                Demo: exports fail, n8n retries 3 times, then the invoice is marked failed and a
                notification goes out.
              </span>
            </span>
            <Switch
              checked={s.simulateExportFailure}
              disabled={!admin}
              onCheckedChange={(v) => void put({ simulateExportFailure: v })}
              aria-label="Simulate export outage"
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Integrations</CardTitle>
          <CardDescription>
            Configured in the backend .env (keys never reach the browser).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Info
            label="Notifications"
            value={
              { dev: 'Dev inbox (mock)', slack: 'Slack', email: 'E-mail (SMTP)' }[
                s.integrations.notifyChannel
              ]
            }
          />
          <Info
            label="Document storage"
            value={s.integrations.storageDriver === 's3' ? 'S3-compatible' : 'Local volume'}
          />
          <Info
            label="n8n editor"
            value={
              <a
                className="text-primary underline"
                href={s.integrations.n8nEditorUrl}
                target="_blank"
                rel="noreferrer"
              >
                {s.integrations.n8nEditorUrl}
              </a>
            }
          />
          <Info label="Extractor" value={s.integrations.extractorUrl} />
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="truncate">{value}</div>
    </div>
  );
}
