import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { bookingService } from '../services/bookingService.js';
import { getRouteParam } from '../utils/requestHelpers.js';
import type { BookEventInput, MyBookingsQuery } from '../validators/bookingValidators.js';

export const bookingController = {
  book: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const { tickets } = req.body as BookEventInput;
      const booking = await bookingService.bookTickets(
        req.user.id,
        getRouteParam(req, 'id'),
        tickets,
      );
      res.status(201).json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  },

  listMine: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await bookingService.listMyBookings(
        req.user.id,
        req.query as unknown as MyBookingsQuery,
      );
      res.status(200).json({ success: true, data: result.items, meta: result.meta });
    } catch (error) {
      next(error);
    }
  },

  getById: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const booking = await bookingService.getBookingById(
        getRouteParam(req, 'id'),
        req.user.id,
        req.user.role,
      );
      res.status(200).json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  },

  cancel: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const booking = await bookingService.cancelBooking(req.user.id, getRouteParam(req, 'id'));
      res.status(200).json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  },
};
