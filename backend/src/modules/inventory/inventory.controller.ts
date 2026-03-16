import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listInventoryItems, getItemById, createItem, updateItem,
  toggleItem, addTransaction, listTransactions,
} from './inventory.service';
import type { CreateItemDto, UpdateItemDto, TransactionDto } from './inventory.validation';

export const listItemsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listInventoryItems(
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getItemController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const item = await getItemById(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: item });
  },
);

export const createItemController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const item = await createItem(req.body as CreateItemDto, req.user!.locationId);
    sendSuccess({ res, statusCode: 201, message: 'Item created', data: item });
  },
);

export const updateItemController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const item = await updateItem(
      parseInt(req.params.id, 10),
      req.body as UpdateItemDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Item updated', data: item });
  },
);

export const toggleItemController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const item = await toggleItem(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Item status toggled', data: item });
  },
);

export const addTransactionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const item = await addTransaction(
      parseInt(req.params.id, 10),
      req.body as TransactionDto,
      req.user!.id,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Transaction recorded', data: item });
  },
);

export const listTransactionsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listTransactions(
      parseInt(req.params.id, 10),
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: rows, meta });
  },
);
