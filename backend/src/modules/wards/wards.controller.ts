import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listWards, getWardById, createWard, updateWard, toggleWardActive,
  listBeds, createBed, updateBedStatus, assignBed, releaseBed,
} from './wards.service';
import type {
  CreateWardDto, UpdateWardDto, CreateBedDto, UpdateBedStatusDto, AssignBedDto,
} from './wards.validation';

// ── Wards ──────────────────────────────────────────────────────────────────

export const listWardsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listWards(
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getWardController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const ward = await getWardById(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: ward });
  },
);

export const createWardController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const ward = await createWard(req.body as CreateWardDto, req.user!.locationId);
    sendSuccess({ res, statusCode: 201, message: 'Ward created', data: ward });
  },
);

export const updateWardController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const ward = await updateWard(
      parseInt(req.params.id, 10),
      req.body as UpdateWardDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Ward updated', data: ward });
  },
);

export const deactivateWardController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const ward = await toggleWardActive(
      parseInt(req.params.id, 10), false, req.user!.role, req.user!.locationId,
    );
    sendSuccess({ res, message: 'Ward deactivated', data: ward });
  },
);

export const activateWardController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const ward = await toggleWardActive(
      parseInt(req.params.id, 10), true, req.user!.role, req.user!.locationId,
    );
    sendSuccess({ res, message: 'Ward activated', data: ward });
  },
);

// ── Beds ───────────────────────────────────────────────────────────────────

export const listBedsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const beds = await listBeds(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: beds });
  },
);

export const createBedController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bed = await createBed(
      parseInt(req.params.id, 10),
      req.body as CreateBedDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Bed created', data: bed });
  },
);

export const updateBedStatusController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bed = await updateBedStatus(parseInt(req.params.id, 10), req.body as UpdateBedStatusDto);
    sendSuccess({ res, message: 'Bed status updated', data: bed });
  },
);

export const assignBedController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bed = await assignBed(parseInt(req.params.id, 10), req.body as AssignBedDto);
    sendSuccess({ res, message: 'Bed assigned', data: bed });
  },
);

export const releaseBedController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const bed = await releaseBed(parseInt(req.params.id, 10));
    sendSuccess({ res, message: 'Bed released', data: bed });
  },
);
