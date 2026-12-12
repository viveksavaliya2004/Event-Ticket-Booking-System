import { Router, type Request, type Response, type NextFunction } from 'express';
import { prisma } from '../repositories/prisma.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        database: 'connected',
      },
    });
  } catch (error) {
    next(error);
  }
});
