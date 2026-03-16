import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listLabOrders,
  getLabOrderById,
  getLabOrdersByAppointment,
  createLabOrder,
  addLabResult,
  updateLabOrderStatus,
} from './lab.service';

export const listLabOrdersController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listLabOrders(
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getLabOrderController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const order = await getLabOrderById(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: order });
  },
);

export const createLabOrderController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const order = await createLabOrder(req.body, req.user!.id, req.user!.locationId);
    sendSuccess({ res, statusCode: 201, message: 'Lab order created', data: order });
  },
);

export const addLabResultController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const order = await addLabResult(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.id,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Result recorded', data: order });
  },
);

export const updateLabStatusController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { status } = req.body as { status: 'In Progress' | 'Cancelled' };
    const order = await updateLabOrderStatus(
      parseInt(req.params.id, 10),
      status,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Status updated', data: order });
  },
);

export const getLabOrdersByAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const orders = await getLabOrdersByAppointment(
      parseInt(req.params.apptId, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: orders });
  },
);
