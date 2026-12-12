import { Role } from '@prisma/client';
import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authorize } from '../../src/middleware/authMiddleware.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';

function createTestApp(role?: Role): express.Express {
  const app = express();
  app.use((req: Request, _res: Response, next) => {
    if (role) {
      req.user = {
        id: 'u1',
        name: 'Tester',
        email: 'tester@example.com',
        role,
        createdAt: new Date().toISOString(),
      };
    }
    next();
  });
  app.get('/admin-only', authorize(Role.ADMIN), (_req, res) => {
    res.status(200).json({ success: true });
  });
  app.use(errorHandler);
  return app;
}

describe('authorize middleware', () => {
  it('returns 403 FORBIDDEN when USER attempts ADMIN route', async () => {
    const res = await request(createTestApp(Role.USER)).get('/admin-only');
    expect(res.status).toBe(403);
  });

  it('returns 401 UNAUTHENTICATED when user is missing', async () => {
    const res = await request(createTestApp()).get('/admin-only');
    expect(res.status).toBe(401);
  });

  it('allows ADMIN user through', async () => {
    const res = await request(createTestApp(Role.ADMIN)).get('/admin-only');
    expect(res.status).toBe(200);
  });
});
