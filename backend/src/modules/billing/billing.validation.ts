import { z } from 'zod';

export const createInvoiceSchema = z.object({
  admissionId: z.number().int().positive().optional(),
  admission_id: z.number().int().positive().optional(),
  subtotal: z.number().min(0).optional(),
  total_amount: z.number().min(0).optional(),
  discountAmount: z.number().min(0).optional(),
  discount: z.number().min(0).optional(),
  taxAmount: z.number().min(0).optional(),
  tax: z.number().min(0).optional(),
  notes: z.string().optional(),
}).transform((d) => ({
  admissionId: (d.admissionId ?? d.admission_id) as number,
  subtotal: d.subtotal ?? d.total_amount ?? 0,
  discountAmount: d.discountAmount ?? d.discount ?? 0,
  taxAmount: d.taxAmount ?? d.tax ?? 0,
  notes: d.notes,
})).refine((d) => d.admissionId > 0, { message: 'admissionId is required', path: ['admissionId'] });

export const recordPaymentSchema = z.object({
  amountPaid: z.number().positive().optional(),
  amount_paid: z.number().positive().optional(),
  paymentMethod: z.enum(['HMO', 'Salary Deduction', 'Card', 'Transfer']).optional(),
  payment_method: z.string().optional(),
  insuranceClaimNo: z.string().optional(),
  insurance_claim_id: z.string().optional(),
  notes: z.string().optional(),
}).transform((d) => ({
  amountPaid: (d.amountPaid ?? d.amount_paid) as number,
  paymentMethod: (d.paymentMethod ?? d.payment_method ?? 'Card') as 'HMO' | 'Salary Deduction' | 'Card' | 'Transfer',
  insuranceClaimNo: d.insuranceClaimNo ?? d.insurance_claim_id,
  notes: d.notes,
})).refine((d) => d.amountPaid > 0, { message: 'amountPaid is required', path: ['amountPaid'] });

export type CreateInvoiceDto = {
  admissionId: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  notes?: string;
};

export type RecordPaymentDto = {
  amountPaid: number;
  paymentMethod: 'HMO' | 'Salary Deduction' | 'Card' | 'Transfer';
  insuranceClaimNo?: string;
  notes?: string;
};
