import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listEntitlements,
  updateEntitlements,
  listPendingWaivers,
  waiveVisitBills,
  listPendingAppointmentApprovals,
  approveAppointmentByHR,
  rejectAppointmentByHR,
  listCompanyStaff,
  updateCompanyStaffCategory,
  listPendingPaymentApprovals,
  approveHRPayment,
  rejectHRPayment,
} from './hr.service';

export const listEntitlementsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rows = await listEntitlements(req.user!.role, req.user!.locationId);
    sendSuccess({ res, data: rows });
  },
);

export const updateEntitlementsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const user = await updateEntitlements(
      parseInt(req.params.userId, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Entitlements updated', data: user });
  },
);

export const listPendingWaiversController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rows = await listPendingWaivers(req.user!.role, req.user!.locationId);
    sendSuccess({ res, data: rows });
  },
);

export const waiveVisitController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const type = req.params.type as 'appointment' | 'admission';
    if (type !== 'appointment' && type !== 'admission') {
      res.status(400).json({ success: false, message: "type must be 'appointment' or 'admission'" });
      return;
    }
    const result = await waiveVisitBills(
      type,
      parseInt(req.params.id, 10),
      req.user!.id,
    );
    sendSuccess({ res, message: 'Bills waived successfully', data: result });
  },
);

export const listAppointmentApprovalsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rows = await listPendingAppointmentApprovals(req.user!.role, req.user!.locationId);
    sendSuccess({ res, data: rows });
  },
);

export const approveAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const result = await approveAppointmentByHR(parseInt(req.params.id, 10), req.user!.id);
    sendSuccess({ res, message: 'Appointment approved and scheduled', data: result });
  },
);

export const rejectAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { reason } = req.body as { reason?: string };
    if (!reason) {
      res.status(400).json({ success: false, message: 'reason is required' });
      return;
    }
    const result = await rejectAppointmentByHR(parseInt(req.params.id, 10), req.user!.id, reason);
    sendSuccess({ res, message: 'Appointment rejected', data: result });
  },
);

export const listCompanyStaffController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rows = await listCompanyStaff(req.user!.role, req.user!.locationId);
    sendSuccess({ res, data: rows });
  },
);

export const updateCompanyStaffCategoryController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { staff_category } = req.body as { staff_category?: string | null };
    const patient = await updateCompanyStaffCategory(
      parseInt(req.params.patientId, 10),
      staff_category ?? null,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Staff category updated', data: patient });
  },
);

export const listPaymentApprovalsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rows = await listPendingPaymentApprovals(req.user!.role, req.user!.locationId);
    sendSuccess({ res, data: rows });
  },
);

export const approveHRPaymentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const source = req.params.source as 'appointment_bill' | 'billing';
    if (source !== 'appointment_bill' && source !== 'billing') {
      res.status(400).json({ success: false, message: "source must be 'appointment_bill' or 'billing'" });
      return;
    }
    const result = await approveHRPayment(source, parseInt(req.params.id, 10), req.user!.id);
    sendSuccess({ res, message: 'Payment approved and cleared', data: result });
  },
);

export const rejectHRPaymentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const source = req.params.source as 'appointment_bill' | 'billing';
    if (source !== 'appointment_bill' && source !== 'billing') {
      res.status(400).json({ success: false, message: "source must be 'appointment_bill' or 'billing'" });
      return;
    }
    const { reason } = req.body as { reason?: string };
    if (!reason) {
      res.status(400).json({ success: false, message: 'reason is required' });
      return;
    }
    const result = await rejectHRPayment(source, parseInt(req.params.id, 10), req.user!.id, reason);
    sendSuccess({ res, message: 'Payment method rejected — bill reset to pending', data: result });
  },
);

