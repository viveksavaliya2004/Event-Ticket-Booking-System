import { Role } from '@prisma/client';
import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { adminBookingsQuerySchema } from '../validators/bookingValidators.js';

export const adminRouter = Router();

adminRouter.use(authenticate, authorize(Role.ADMIN));

/**
 * @openapi
 * /admin/stats:
 *   get:
 *     tags: [Admin]
 *     summary: Get dashboard inventory and booking statistics (ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Aggregate statistics }
 */
adminRouter.get('/stats', adminController.getStats);

/**
 * @openapi
 * /admin/bookings:
 *   get:
 *     tags: [Admin]
 *     summary: List all bookings with user and event details (ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Paginated list of all bookings }
 */
adminRouter.get('/bookings', validate(adminBookingsQuerySchema), adminController.listBookings);
