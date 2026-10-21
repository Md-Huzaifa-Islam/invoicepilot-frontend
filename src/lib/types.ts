// Shapes returned by invoicepilot-backend (duplicated here: the repos share no code).

export type Role = 'CLERK' | 'ADMIN';
export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const INVOICE_STATUSES = [
  'RECEIVED',
  'EXTRACTED',
  'NEEDS_REVIEW',
  'APPROVED',
  'PENDING_ADMIN',
  'REJECTED',
  'EXPORTED',
  'FAILED',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const FIELD_NAMES = [
  'vendorName',
  'vendorTaxId',
  'invoiceNumber',
  'invoiceDate',
  'dueDate',
  'currency',
  'subtotal',
  'tax',
  'total',
  'poNumber',
  'paymentTerms',
  'bankDetailsPresent',
  'bankAccount',
] as const;
export type FieldName = (typeof FIELD_NAMES)[number];

export interface BBox {
  page: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface FieldValue {
  value: string | boolean | null;
  confidence: number;
  sourceText?: string | null;
  bbox?: BBox | null;
  edited?: boolean;
}

export interface LineItemRow {
  description: FieldValue;
  qty: FieldValue;
  unitPrice: FieldValue;
  amount: FieldValue;
  bbox?: BBox | null;
}

export type Fields = Record<FieldName, FieldValue>;

export interface RuleResult {
  id: string;
  label: string;
  passed: boolean;
  severity: 'error' | 'warning';
  message: string;
  fields: string[];
  anomaly?: boolean;
  related?: { invoiceId: string; invoiceNumber: string | null } | null;
}

export interface InvoiceRow {
  id: string;
  status: InvoiceStatus;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  total: string | null;
  currency: string | null;
  overallConfidence: number | null;
  reviewReasons: string[];
  extractedBy: string | null;
  createdAt: string;
  updatedAt: string;
  vendorId: string | null;
  vendor: string | null;
  newVendor: boolean;
  filename: string;
  source: 'UPLOAD' | 'EMAIL';
  senderEmail: string | null;
  mime: string;
  flags: { id: string; severity: 'error' | 'warning'; anomaly: boolean }[];
}

export interface InvoicePage {
  items: InvoiceRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Partial<Record<InvoiceStatus, number>>;
}

export interface PageInfo {
  width: number;
  height: number;
  rotation: number;
  ocr: boolean;
}

export interface PipelineEvent {
  id: string;
  stage: string;
  status: 'ok' | 'failed' | 'info';
  detail: Record<string, unknown> | null;
  createdAt: string;
}

export interface InvoiceDetail {
  id: string;
  status: InvoiceStatus;
  documentId: string;
  vendorId: string | null;
  fields: Fields | null;
  lineItems: LineItemRow[] | null;
  extracted: { fields: Fields; lineItems: LineItemRow[] } | null;
  total: string | null;
  currency: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  overallConfidence: number | null;
  ruleResults: RuleResult[] | null;
  reviewReasons: string[];
  extractedBy: string | null;
  extractionMs: number | null;
  warnings: string[];
  exportedRef: string | null;
  exportError: string | null;
  duplicateOfId: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  document: {
    id: string;
    filename: string;
    mime: string;
    size: number;
    source: 'UPLOAD' | 'EMAIL';
    senderEmail: string | null;
    pages: number | null;
    pageInfo: PageInfo[] | null;
    createdAt: string;
  };
  vendor: {
    id: string;
    name: string;
    requiresPo: boolean;
    avgTotal: string;
    invoiceCount: number;
    bankLast4: string | null;
    taxId: string | null;
  } | null;
  corrections: {
    id: string;
    field: string;
    before: string | null;
    after: string | null;
    createdAt: string;
    user: string | null;
  }[];
  actions: {
    id: string;
    action: string;
    reason: string | null;
    createdAt: string;
    user: string | null;
    role: Role | null;
  }[];
  events: PipelineEvent[];
  exports: ExportAttempt[];
  duplicateCandidateId: string | null;
  relatedInvoiceIds: string[];
}

export interface Validation {
  ruleResults: RuleResult[];
  reasons: string[];
  lowConfidence: string[];
}

export interface ExportAttempt {
  id: string;
  invoiceId: string;
  target: string;
  status: 'SUCCESS' | 'FAILED';
  ref: string | null;
  error: string | null;
  executionId: string | null;
  createdAt: string;
  invoiceNumber?: string | null;
  total?: string | null;
  currency?: string | null;
}

export interface Vendor {
  id: string;
  name: string;
  aliases: string[];
  taxId: string | null;
  bankLast4: string | null;
  hasBankDetails: boolean;
  requiresPo: boolean;
  avgTotal: string;
  invoiceCount: number;
  currency: string | null;
  email: string | null;
  invoices: number;
  spend: string;
  createdAt: string;
}

export interface Settings {
  confidenceThreshold: number;
  autoApprove: boolean;
  approvalLimit: number | null;
  exportTarget: 'csv' | 'sheets' | 'xero';
  simulateExportFailure: boolean;
  integrations: {
    extractorUrl: string;
    n8nEditorUrl: string;
    notifyChannel: 'dev' | 'slack' | 'email';
    googleSheetsConfigured: boolean;
    storageDriver: 'local' | 's3';
  };
}

export interface Dashboard {
  byStatus: Partial<Record<InvoiceStatus, number>>;
  totals: { invoices: number; routed: number };
  autoApproval: { auto: number; routed: number; rate: number | null };
  processing: {
    avgMinutes: number | null;
    medianMinutes: number | null;
    autoPathSeconds: number | null;
    avgExtractionMs: number | null;
  };
  accuracy: {
    decidedInvoices: number;
    corrections: number;
    overall: number | null;
    fields: { field: FieldName; label: string; corrected: number; accuracy: number | null }[];
  };
  topVendors: {
    vendorId: string;
    name: string;
    currency: string | null;
    spend: string;
    invoices: number;
  }[];
  upcoming: {
    items: {
      id: string;
      invoiceNumber: string | null;
      dueDate: string;
      total: string | null;
      currency: string | null;
      status: InvoiceStatus;
      vendor: string | null;
    }[];
    totals: { currency: string | null; total: string; n: number }[];
  };
  anomalies: {
    byRule: Record<string, number>;
    exactDuplicateFiles: number;
    mathErrors: number;
    fraudSignals: number;
  };
  daily: { day: string; received: number; auto: number; reviewed: number }[];
  generatedAt: string;
  today: string;
}

export interface WorkflowsInfo {
  available: boolean;
  editorUrl: string;
  error?: string;
  workflows: {
    id: string;
    name: string;
    active: boolean;
    updatedAt: string;
    nodes: number;
    description: string;
    url: string;
  }[];
  executions: {
    id: string;
    workflowId: string;
    workflowName: string;
    status: string;
    mode: string;
    startedAt: string;
    stoppedAt: string | null;
    durationMs: number | null;
    retryOf: string | null;
    url: string;
  }[];
}

export interface Notification {
  id: string;
  kind: 'anomaly' | 'due_soon' | 'digest' | 'export_failed' | 'workflow_error';
  channel: string;
  title: string;
  body: string;
  invoiceId: string | null;
  delivered: boolean;
  error: string | null;
  createdAt: string;
}

export interface EmailLog {
  id: string;
  messageId: string;
  fromAddress: string;
  subject: string;
  attachments: { filename: string; outcome: string; documentId?: string; invoiceId?: string }[];
  receivedAt: string;
}

export interface PendingFile {
  name: string;
  size: number;
  mime: string;
}

export interface UploadResult {
  filename: string;
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  documentId?: string;
  invoiceId?: string | null;
  receivedAt?: string;
}
