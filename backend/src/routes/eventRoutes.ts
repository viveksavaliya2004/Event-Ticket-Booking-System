import { Role } from '@prisma/client';
import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { eventController } from '../controllers/eventController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { bookEventSchema } from '../validators/bookingValidators.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidators.js';

export const eventRouter = Router();

eventRouter.use(authenticate);

/**
 * @openapi
 * /events:
 *   get:
 *     tags: [Events]
 *     summary: List upcoming events (paginated)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Paginated list of upcoming events }
 */
eventRouter.get('/', validate(listEventsQuerySchema), eventController.list);

/**
 * @openapi
 * /events/search:
 *   get:
 *     tags: [Events]
 *     summary: Search and filter events
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Filtered paginated list of events }
 *       400: { description: Invalid filter ranges }
 */
eventRouter.get('/search', validate(searchEventsQuerySchema), eventController.search);

/**
 * @openapi
 * /events:
 *   post:
 *     tags: [Events]
 *     summary: Create a new event (ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201: { description: Event created }
 *       403: { description: Admin required }
 *       409: { description: Duplicate event code }
 */
eventRouter.post('/', authorize(Role.ADMIN), validate(createEventSchema), eventController.create);

/**
 * @openapi
 * /events/{id}:
 *   get:
 *     tags: [Events]
 *     summary: Get event details by ID
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: Event details }
 *       404: { description: Event not found }
 */
eventRouter.get('/:id', validate(eventIdParamSchema), eventController.getById);

/**
 * @openapi
 * /events/{id}:
 *   put:
 *     tags: [Events]
 *     summary: Update an event (ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Event updated }
 *       409: { description: Duplicate code or seats below booked }
 */
eventRouter.put('/:id', authorize(Role.ADMIN), validate(updateEventSchema), eventController.update);

/**
 * @openapi
 * /events/{id}:
 *   delete:
 *     tags: [Events]
 *     summary: Delete an event with no bookings (ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Event deleted }
 *       409: { description: Event has bookings }
 */
eventRouter.delete(
  '/:id',
  authorize(Role.ADMIN),
  validate(eventIdParamSchema),
  eventController.remove,
);

/**
 * @openapi
 * /events/{id}/add-seats:
 *   post:
 *     tags: [Events]
 *     summary: Add seats to an event (ADMIN)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Seats added }
 */
eventRouter.post(
  '/:id/add-seats',
  authorize(Role.ADMIN),
  validate(addSeatsSchema),
  eventController.addSeats,
);

/**
 * @openapi
 * /events/{id}/book:
 *   post:
 *     tags: [Bookings]
 *     summary: Book tickets for an upcoming event
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201: { description: Booking confirmed }
 *       409: { description: Insufficient seats or event started }
 */
eventRouter.post('/:id/book', validate(bookEventSchema), bookingController.book);
