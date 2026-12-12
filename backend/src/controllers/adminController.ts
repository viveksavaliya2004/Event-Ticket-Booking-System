import type { NextFunction, Request, Response } from 'express';
import { bookingService } from '../services/bookingService.js';
import type { AdminBookingsQuery } from '../validators/bookingValidators.js';

export const adminController = {
  getStats: async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await bookingService.getAdminStats();
      res.status(200).json({ success: true, data: stats });
    } catch (error) {
      next(error);
    }
  },

  listBookings: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await bookingService.listAdminBookings(
        req.query as unknown as AdminBookingsQuery,
      );
      res.status(200).json({ success: true, data: result.items, meta: result.meta });
    } catch (error) {
      next(error);
    }
  },
};
