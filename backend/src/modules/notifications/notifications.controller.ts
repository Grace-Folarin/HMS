import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listNotifications, getUnreadCount, markAsRead, markAllRead,
} from './notifications.service';

export const listNotificationsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listNotifications(
      req.user!.id,
      req.query as { page?: string; limit?: string; unread_only?: string },
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getUnreadCountController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const count = await getUnreadCount(req.user!.id);
    sendSuccess({ res, data: { count } });
  },
);

export const markAsReadController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    await markAsRead(parseInt(req.params.id, 10), req.user!.id);
    sendSuccess({ res, data: null, message: 'Notification marked as read' });
  },
);

export const markAllReadController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    await markAllRead(req.user!.id);
    sendSuccess({ res, data: null, message: 'All notifications marked as read' });
  },
);
