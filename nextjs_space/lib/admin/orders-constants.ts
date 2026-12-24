export const ORDER_STATUSES = ['pending', 'processing', 'written', 'mailed', 'delivered', 'failed', 'cancelled'] as const;
export const MAIL_STATUSES = ['reserved', 'review_required', 'draft', 'test', 'submitted', 'processing', 'written', 'mailed', 'complete', 'delivered', 'problem', 'cancelled', 'failed'] as const;
export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'converted', 'closed'] as const;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: 'Pending', processing: 'Processing', written: 'Written', mailed: 'Mailed', delivered: 'Delivered', failed: 'Failed', cancelled: 'Cancelled',
};
export const LEAD_STATUS_LABEL: Record<string, string> = {
  new: 'New', contacted: 'Contacted', qualified: 'Qualified', converted: 'Converted', closed: 'Closed',
};
