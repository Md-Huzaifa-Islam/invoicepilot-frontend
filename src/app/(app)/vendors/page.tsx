'use client';

import { Building2, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import { money } from '@/lib/format';
import { useMe, useVendorMutations, useVendors } from '@/lib/queries';
import type { Vendor } from '@/lib/types';

export default function VendorsPage() {
  const vendors = useVendors();
  const me = useMe();
  const admin = me.data?.role === 'ADMIN';
  const [editing, setEditing] = useState<Vendor | 'new' | null>(null);

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Vendors</h1>
          <p className="text-sm text-muted-foreground">
            The vendor master the checks compare against: name and aliases (fuzzy matching), tax ID,
            bank account, PO policy and the average invoice.
          </p>
        </div>
        {admin && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Add vendor
          </Button>
        )}
      </div>
      {(vendors.data ?? []).length === 0 && !vendors.isLoading ? (
        <EmptyState
          className="mt-8"
          icon={Building2}
          title="No vendors"
          description="Approving an invoice from a new vendor can add it here."
        />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <Table>
            <THead>
              <TR>
                <TH>Vendor</TH>
                <TH>Tax ID</TH>
                <TH>Bank account</TH>
                <TH>PO</TH>
                <TH className="text-right">Average invoice</TH>
                <TH className="text-right">Invoices</TH>
                <TH className="text-right">Exported spend</TH>
                {admin && <TH />}
              </TR>
            </THead>
            <TBody>
              {(vendors.data ?? []).map((v) => (
                <TR key={v.id}>
                  <TD>
                    <div className="font-medium">{v.name}</div>
                    {v.aliases.length > 0 && (
                      <div className="text-xs text-muted-foreground">
                        also: {v.aliases.join(', ')}
                      </div>
                    )}
                  </TD>
                  <TD className="font-mono text-xs">{v.taxId ?? '—'}</TD>
                  <TD className="font-mono text-xs">
                    {v.hasBankDetails ? (
                      `•••• ${v.bankLast4}`
                    ) : (
                      <span className="text-muted-foreground">not on file</span>
                    )}
                  </TD>
                  <TD>
                    {v.requiresPo ? (
                      <Badge variant="outline">Required</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TD>
                  <TD className="text-right tabular-nums">{money(v.avgTotal, v.currency)}</TD>
                  <TD className="text-right tabular-nums">{v.invoices}</TD>
                  <TD className="text-right tabular-nums">{money(v.spend, v.currency)}</TD>
                  {admin && (
                    <TD className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${v.name}`}
                        onClick={() => setEditing(v)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </TD>
                  )}
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}
      {editing && (
        <VendorDialog
          vendor={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function VendorDialog({ vendor, onClose }: { vendor: Vendor | null; onClose: () => void }) {
  const m = useVendorMutations();
  const [name, setName] = useState(vendor?.name ?? '');
  const [aliases, setAliases] = useState(vendor?.aliases.join(', ') ?? '');
  const [taxId, setTaxId] = useState(vendor?.taxId ?? '');
  const [currency, setCurrency] = useState(vendor?.currency ?? '');
  const [email, setEmail] = useState(vendor?.email ?? '');
  const [requiresPo, setRequiresPo] = useState(vendor?.requiresPo ?? false);
  const [bankAccount, setBankAccount] = useState('');
  const [avgTotal, setAvgTotal] = useState(vendor?.avgTotal ?? '');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      name,
      aliases: aliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      taxId: taxId || null,
      currency: currency || null,
      email: email || null,
      requiresPo,
      ...(bankAccount ? { bankAccount } : {}),
      ...(avgTotal ? { avgTotal } : {}),
    };
    try {
      if (vendor) await m.update.mutateAsync({ id: vendor.id, ...body });
      else await m.create.mutateAsync(body);
      toast.success('Vendor saved');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={vendor ? `Edit ${vendor.name}` : 'Add vendor'}>
        <form onSubmit={save} className="space-y-3">
          <div>
            <Label htmlFor="v-name">Name</Label>
            <Input id="v-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="v-aliases">Aliases (comma separated)</Label>
            <Input id="v-aliases" value={aliases} onChange={(e) => setAliases(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="v-tax">Tax ID</Label>
              <Input id="v-tax" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="v-cur">Currency</Label>
              <Input
                id="v-cur"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="v-email">Billing e-mail</Label>
            <Input
              id="v-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="v-bank">
              Bank account{' '}
              {vendor?.hasBankDetails ? `(on file: •••• ${vendor.bankLast4}; type to replace)` : ''}
            </Label>
            <Input
              id="v-bank"
              placeholder="IBAN or routing-account"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Stored only as a fingerprint + last 4 characters.
            </p>
          </div>
          <div>
            <Label htmlFor="v-avg">Average invoice total</Label>
            <Input
              id="v-avg"
              inputMode="decimal"
              value={avgTotal}
              onChange={(e) => setAvgTotal(e.target.value)}
            />
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            Requires a PO number
            <Switch
              checked={requiresPo}
              onCheckedChange={setRequiresPo}
              aria-label="Requires a PO number"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={m.create.isPending || m.update.isPending}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
