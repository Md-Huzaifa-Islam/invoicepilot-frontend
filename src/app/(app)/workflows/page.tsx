'use client';

import { ExternalLink, Workflow } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { dateTime, relative } from '@/lib/format';
import { useWorkflows } from '@/lib/queries';

const STATUS: Record<string, 'success' | 'destructive' | 'warning' | 'outline'> = {
  success: 'success',
  error: 'destructive',
  crashed: 'destructive',
  running: 'warning',
  waiting: 'warning',
};

export default function WorkflowsPage() {
  const q = useWorkflows();
  const d = q.data;
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Workflows</h1>
          <p className="text-sm text-muted-foreground">
            n8n orchestrates intake, extraction, exports and alerts. Shipped as JSON and imported
            automatically at start-up.
          </p>
        </div>
        {d && (
          <Button variant="outline" asChild>
            <a href={d.editorUrl} target="_blank" rel="noreferrer">
              Open the n8n editor <ExternalLink className="size-3.5" />
            </a>
          </Button>
        )}
      </div>
      {d && !d.available && (
        <div className="rounded-lg border border-warning/50 bg-warning/12 px-3 py-2 text-sm">
          n8n is not reachable right now: {d.error}
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2" data-testid="workflow-list">
        {(d?.workflows ?? []).map((w) => (
          <Card key={w.id}>
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <a
                  href={w.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium hover:underline"
                >
                  {w.name}
                </a>
                <Badge variant={w.active ? 'success' : 'outline'}>
                  {w.active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{w.description}</p>
              <p className="text-xs text-muted-foreground">
                {w.nodes} nodes · updated {relative(w.updatedAt)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Last 20 executions</CardTitle>
        </CardHeader>
        <CardContent>
          {(d?.executions ?? []).length === 0 ? (
            <EmptyState
              icon={Workflow}
              title="No executions yet"
              description="Upload an invoice or send one with the Email simulator."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>#</TH>
                    <TH>Workflow</TH>
                    <TH>Status</TH>
                    <TH>Trigger</TH>
                    <TH>Started</TH>
                    <TH className="text-right">Duration</TH>
                  </TR>
                </THead>
                <TBody data-testid="executions">
                  {d!.executions.map((e) => (
                    <TR key={e.id}>
                      <TD>
                        <a
                          href={e.url}
                          target="_blank"
                          rel="noreferrer"
                          className="tabular-nums text-primary hover:underline"
                        >
                          {e.id}
                        </a>
                      </TD>
                      <TD>{e.workflowName}</TD>
                      <TD>
                        <Badge variant={STATUS[e.status] ?? 'outline'}>{e.status}</Badge>
                      </TD>
                      <TD className="text-xs text-muted-foreground">{e.mode}</TD>
                      <TD className="text-xs">{dateTime(e.startedAt)}</TD>
                      <TD className="text-right tabular-nums text-xs">
                        {e.durationMs !== null ? `${(e.durationMs / 1000).toFixed(2)} s` : '…'}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
