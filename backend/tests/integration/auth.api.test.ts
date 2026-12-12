import { Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { resetDatabase, testPrisma } from '../helpers/testDb.js';

interface AuthPayload {
  success: boolean;
  data?: {
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
      createdAt: string;
      passwordHash?: string;
    };
    token?: string;
  };
  error?: {
    code: string;
    message: string;
    details: Array<{ field?: string; message: string }>;
  };
}

describe('Auth API (Integration)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new USER, hashes password with bcrypt cost 12, normalizes email, and returns JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Asha Patel',
        email: '  Asha@Example.COM  ',
        password: 'Password123',
        role: 'ADMIN',
      });

      const body = res.body as AuthPayload;
      expect(res.status).toBe(201);
      expect(body.success).toBe(true);
      expect(body.data?.user.email).toBe('asha@example.com');
      expect(body.data?.user.role).toBe('USER');
      expect(body.data?.user.passwordHash).toBeUndefined();
      expect(body.data?.token).toBeTruthy();

      const saved = await testPrisma.user.findUnique({ where: { email: 'asha@example.com' } });
      expect(saved).not.toBeNull();
      expect(saved?.role).toBe(Role.USER);
      expect(saved?.passwordHash.startsWith('$2b$12$')).toBe(true);
      expect(await bcrypt.compare('Password123', saved?.passwordHash ?? '')).toBe(true);
    });

    it('rejects duplicate email with 409 EMAIL_TAKEN', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Asha Patel',
        email: 'asha@example.com',
        password: 'Password123',
      });

      const dup = await request(app).post('/api/auth/register').send({
        name: 'Another Asha',
        email: 'ASHA@example.com',
        password: 'Password123',
      });

      const body = dup.body as AuthPayload;
      expect(dup.status).toBe(409);
      expect(body.success).toBe(false);
      expect(body.error?.code).toBe('EMAIL_TAKEN');
    });

    it('rejects invalid email and weak passwords with 400 VALIDATION_ERROR', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      });

      const body = res.body as AuthPayload;
      expect(res.status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error?.code).toBe('VALIDATION_ERROR');
      expect(body.error?.details.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and returns user + JWT', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        password: 'Password123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'ROHAN@example.com',
        password: 'Password123',
      });

      const body = res.body as AuthPayload;
      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data?.user.email).toBe('rohan@example.com');
      expect(body.data?.token).toBeTruthy();
    });

    it('returns the exact same 401 INVALID_CREDENTIALS message for unknown email and wrong password', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        password: 'Password123',
      });

      const unknownRes = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com',
        password: 'Password123',
      });
      const wrongPassRes = await request(app).post('/api/auth/login').send({
        email: 'rohan@example.com',
        password: 'WrongPassword1',
      });

      const unknownBody = unknownRes.body as AuthPayload;
      const wrongPassBody = wrongPassRes.body as AuthPayload;

      expect(unknownRes.status).toBe(401);
      expect(wrongPassRes.status).toBe(401);
      expect(unknownBody.error?.code).toBe('INVALID_CREDENTIALS');
      expect(wrongPassBody.error?.code).toBe('INVALID_CREDENTIALS');
      expect(unknownBody.error?.message).toBe(wrongPassBody.error?.message);
    });
  });

  describe('GET /api/auth/me & token validation', () => {
    it('returns current user profile with valid Bearer token', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Me User',
        email: 'me@example.com',
        password: 'Password123',
      });
      const token = (reg.body as AuthPayload).data?.token ?? '';

      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      const body = res.body as AuthPayload;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data?.user.email).toBe('me@example.com');
      expect(body.data?.user.passwordHash).toBeUndefined();
    });

    it('rejects missing, malformed, expired, wrong-signature, and deleted-user tokens with 401', async () => {
      const noToken = await request(app).get('/api/auth/me');
      expect(noToken.status).toBe(401);

      const badFormat = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.jwt');
      expect(badFormat.status).toBe(401);

      const wrongSig = jwt.sign({ role: 'USER' }, 'wrong-secret', {
        subject: '00000000-0000-0000-0000-000000000001',
      });
      const wrongSigRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${wrongSig}`);
      expect(wrongSigRes.status).toBe(401);

      const expired = jwt.sign(
        { role: 'USER' },
        process.env.JWT_SECRET ?? 'test_jwt_secret_key_at_least_32_characters_long',
        { subject: '00000000-0000-0000-0000-000000000001', expiresIn: -10 },
      );
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expired}`);
      expect(expiredRes.status).toBe(401);

      const reg = await request(app).post('/api/auth/register').send({
        name: 'Temp User',
        email: 'temp@example.com',
        password: 'Password123',
      });
      const regBody = reg.body as AuthPayload;
      const userId = regBody.data?.user.id ?? '';
      const token = regBody.data?.token ?? '';

      await testPrisma.user.delete({ where: { id: userId } });

      const deletedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(deletedRes.status).toBe(401);
    });
  });
});
