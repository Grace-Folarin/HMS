import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listReferrals, getReferralById, createReferral, updateReferralStatus,
} from './referrals.service';
import type { CreateReferralDto, UpdateReferralStatusDto } from './referrals.validation';

export const listReferralsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listReferrals(
      req.query as { page?: string; limit?: string; status?: string; referral_type?: string; patient_id?: string },
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getReferralController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const referral = await getReferralById(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: referral });
  },
);

export const createReferralController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const referral = await createReferral(
      req.body as CreateReferralDto,
      req.user!.id,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Referral created', data: referral });
  },
);

export const updateReferralStatusController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const referral = await updateReferralStatus(
      parseInt(req.params.id, 10),
      req.body as UpdateReferralStatusDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Referral status updated', data: referral });
  },
);
