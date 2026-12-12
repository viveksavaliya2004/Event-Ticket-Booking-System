import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { bookingIdParamSchema, myBookingsQuerySchema } from '../validators/bookingValidators.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

/**
 * @openapi
 * /bookings/me:
 *   get:
 *     tags: [Bookings]
 *     summary: List current user's bookings (paginated)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Paginated list of bookings }
 */
bookingRouter.get('/me', validate(myBookingsQuerySchema), bookingController.listMine);

/**
 * @openapi
 * /bookings/{id}:
 *   get:
 *     tags: [Bookings]
 *     summary: Get booking details by ID (owner or ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Booking details }
 *       404: { description: Booking not found }
 */
bookingRouter.get('/:id', validate(bookingIdParamSchema), bookingController.getById);

/**
 * @openapi
 * /bookings/{id}/cancel:
 *   post:
 *     tags: [Bookings]
 *     summary: Cancel a confirmed booking before event start
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Booking cancelled and seats restored }
 *       404: { description: Booking not found }
 *       409: { description: Already cancelled or event started }
 */
bookingRouter.post('/:id/cancel', validate(bookingIdParamSchema), bookingController.cancel);
