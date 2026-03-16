import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  createInvoice,
  getInvoiceById,
  getInvoiceByAdmission,
  listInvoices,
  recordPayment,
  listAllAppointmentBills,
  listAppointmentBillsByAppt,
  listMyAppointmentBills,
  getAppointmentBillById,
  recordAppointmentBillPayment,
} from './billing.service';

export const createInvoiceController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const invoice = await createInvoice(req.body, req.user!.id, req.user!.locationId);
    sendSuccess({ res, statusCode: 201, message: 'Invoice generated', data: invoice });
  },
);

export const getInvoiceController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const invoice = await getInvoiceById(parseInt(req.params.id, 10));
    sendSuccess({ res, data: invoice });
  },
);

export const getInvoiceByAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const invoices = await getInvoiceByAdmission(parseInt(req.params.admissionId, 10));
    sendSuccess({ res, data: invoices });
  },
);

export const listInvoicesController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listInvoices(
      req.query as { page?: string; limit?: string; status?: string },
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const recordPaymentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const invoice = await recordPayment(parseInt(req.params.id, 10), req.body);
    sendSuccess({ res, message: 'Payment recorded', data: invoice });
  },
);

// ─── Appointment Bills ────────────────────────────────────────────────────────

export const listAllAppointmentBillsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listAllAppointmentBills(
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const listMyAppointmentBillsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listMyAppointmentBills(
      req.user!.id,
      req.query as Record<string, string>,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const listAppointmentBillsByApptController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bills = await listAppointmentBillsByAppt(
      parseInt(req.params.apptId, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: bills });
  },
);

export const getAppointmentBillController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bill = await getAppointmentBillById(parseInt(req.params.id, 10));
    sendSuccess({ res, data: bill });
  },
);

export const recordAppointmentBillPaymentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bill = await recordAppointmentBillPayment(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Payment recorded', data: bill });
  },
);
