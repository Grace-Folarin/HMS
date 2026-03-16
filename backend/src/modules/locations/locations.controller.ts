import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listLocations,
  getLocationById,
  createLocation,
  updateLocation,
  toggleLocationActive,
} from './locations.service';

export const listLocationsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listLocations(req.query as Record<string, string>);
    sendSuccess({ res, data: rows, meta });
  },
);

export const getLocationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const loc = await getLocationById(parseInt(req.params.id, 10));
    sendSuccess({ res, data: loc });
  },
);

export const createLocationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const loc = await createLocation(req.body);
    sendSuccess({ res, statusCode: 201, message: 'Location created', data: loc });
  },
);

export const updateLocationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const loc = await updateLocation(parseInt(req.params.id, 10), req.body);
    sendSuccess({ res, message: 'Location updated', data: loc });
  },
);

export const deactivateLocationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const loc = await toggleLocationActive(parseInt(req.params.id, 10), false);
    sendSuccess({ res, message: 'Location deactivated', data: loc });
  },
);

export const activateLocationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const loc = await toggleLocationActive(parseInt(req.params.id, 10), true);
    sendSuccess({ res, message: 'Location activated', data: loc });
  },
);
