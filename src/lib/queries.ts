'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, apiForm } from './api';
import type {
  Dashboard,
  EmailLog,
  ExportAttempt,
  InvoiceDetail,
  InvoicePage,
  Me,
  Notification,
  PendingFile,
  Settings,
  UploadResult,
  Validation,
  Vendor,
  WorkflowsInfo,
} from './types';

export const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/auth/me'), staleTime: 60_000 });

export const useSettings = () =>
  useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') });

export interface InvoiceFilters {
  status?: string;
  queue?: 'review';
  q?: string;
  vendor?: string;
  page?: number;
  pageSize?: number;
}

/** The inbox polls so invoices dropped into n8n show up while you watch. */
export const useInvoices = (f: InvoiceFilters, live = true) =>
  useQuery({
    queryKey: ['invoices', f],
    queryFn: () => api<InvoicePage>(`/invoices${qs({ ...f })}`),
    placeholderData: keepPreviousData,
    refetchInterval: live ? 4000 : false,
  });

export const useInvoice = (id: string) =>
  useQuery({
    queryKey: ['invoice', id],
    queryFn: () => api<InvoiceDetail>(`/invoices/${id}`),
    // Keep polling while the pipeline is still working on it (extracting / exporting).
    refetchInterval: (q) =>
      ['RECEIVED', 'EXTRACTED', 'APPROVED'].includes(q.state.data?.status ?? '') ? 2000 : false,
  });

export function useInvoiceActions(id: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['invoice', id] });
    void qc.invalidateQueries({ queryKey: ['invoices'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  type Edit = { fields?: Record<string, unknown>; lineItems?: unknown[] };
  return {
    save: useMutation({
      mutationFn: (body: Edit) =>
        api<{ changed: number }>(`/invoices/${id}`, { method: 'PATCH', body }),
      onSuccess: refresh,
    }),
    validate: (body: Edit, signal?: AbortSignal) =>
      api<Validation>(`/invoices/${id}/validate`, { method: 'POST', body, signal }),
    approve: useMutation({
      mutationFn: (body: { overrideReason?: string; createVendor?: boolean }) =>
        api<{ status: string }>(`/invoices/${id}/approve`, { method: 'POST', body }),
      onSuccess: refresh,
    }),
    reject: useMutation({
      mutationFn: (reason: string) =>
        api<{ status: string }>(`/invoices/${id}/reject`, { method: 'POST', body: { reason } }),
      onSuccess: refresh,
    }),
    duplicate: useMutation({
      mutationFn: (body: { duplicateOfId?: string | null; reason?: string }) =>
        api<{ status: string }>(`/invoices/${id}/duplicate`, { method: 'POST', body }),
      onSuccess: refresh,
    }),
    retryExport: useMutation({
      mutationFn: () =>
        api<{ status: string }>(`/invoices/${id}/retry-export`, { method: 'POST', body: {} }),
      onSuccess: refresh,
    }),
  };
}

export const useUpload = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      for (const f of files) form.append('files', f, f.name);
      return apiForm<{ results: UploadResult[] }>('/upload', form);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['invoices'] }),
  });
};

export const useVendors = () =>
  useQuery({ queryKey: ['vendors'], queryFn: () => api<Vendor[]>('/vendors') });

export function useVendorMutations() {
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: ['vendors'] });
  return {
    create: useMutation({
      mutationFn: (body: Record<string, unknown>) =>
        api<Vendor>('/vendors', { method: 'POST', body }),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
        api<Vendor>(`/vendors/${id}`, { method: 'PATCH', body }),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<void>(`/vendors/${id}`, { method: 'DELETE' }),
      onSuccess: done,
    }),
  };
}

export const useUpdateSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Omit<Settings, 'integrations'>>) =>
      api<Settings>('/settings', { method: 'PUT', body }),
    onSuccess: (data) => qc.setQueryData(['settings'], data),
  });
};

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/dashboard'),
    refetchInterval: 15_000,
  });

export const useWorkflows = () =>
  useQuery({
    queryKey: ['workflows'],
    queryFn: () => api<WorkflowsInfo>('/workflows'),
    refetchInterval: 5000,
  });

export const useExports = () =>
  useQuery({
    queryKey: ['exports'],
    queryFn: () => api<ExportAttempt[]>('/exports'),
    refetchInterval: 5000,
  });

export const useNotifications = () =>
  useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<Notification[]>('/dev/notifications'),
    refetchInterval: 5000,
  });

export const usePendingFiles = () =>
  useQuery({
    queryKey: ['pending'],
    queryFn: () => api<PendingFile[]>('/email-simulator/pending'),
  });

export const useEmails = () =>
  useQuery({
    queryKey: ['emails'],
    queryFn: () => api<EmailLog[]>('/emails'),
    refetchInterval: 3000,
  });

export const useSendEmail = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      from: string;
      subject: string;
      body: string;
      pending: string[];
      files: File[];
    }) => {
      const form = new FormData();
      form.append('from', input.from);
      form.append('subject', input.subject);
      form.append('body', input.body);
      for (const p of input.pending) form.append('pending', p);
      for (const f of input.files) form.append('files', f, f.name);
      return apiForm<{ messageId: string; folder: string; attachments: string[] }>(
        '/email-simulator/send',
        form,
      );
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['emails'] }),
  });
};
