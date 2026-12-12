import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { eventService } from '../services/eventService.js';
import { getRouteParam } from '../utils/requestHelpers.js';
import type {
  AddSeatsInput,
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/eventValidators.js';

export const eventController = {
  create: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await eventService.createEvent(req.body as CreateEventInput);
      res.status(201).json({ success: true, data: event });
    } catch (error) {
      next(error);
    }
  },

  list: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await eventService.listEvents(
        req.query as unknown as ListEventsQuery,
        req.user.role,
      );
      res.status(200).json({ success: true, data: result.items, meta: result.meta });
    } catch (error) {
      next(error);
    }
  },

  search: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await eventService.searchEvents(
        req.query as unknown as SearchEventsQuery,
        req.user.role,
      );
      res.status(200).json({ success: true, data: result.items, meta: result.meta });
    } catch (error) {
      next(error);
    }
  },

  getById: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await eventService.getEventById(getRouteParam(req, 'id'));
      res.status(200).json({ success: true, data: event });
    } catch (error) {
      next(error);
    }
  },

  update: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await eventService.updateEvent(
        getRouteParam(req, 'id'),
        req.body as UpdateEventInput,
      );
      res.status(200).json({ success: true, data: event });
    } catch (error) {
      next(error);
    }
  },

  remove: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await eventService.deleteEvent(getRouteParam(req, 'id'));
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },

  addSeats: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as AddSeatsInput;
      const event = await eventService.addSeats(getRouteParam(req, 'id'), body.seats);
      res.status(200).json({ success: true, data: event });
    } catch (error) {
      next(error);
    }
  },
};
