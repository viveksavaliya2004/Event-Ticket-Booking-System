import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { resetDatabase, testPrisma } from '../helpers/testDb.js';

function extractCookiePair(setCookieHeader: string[] | string | undefined, name: string): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = cookies.find((c) => c.startsWith(`${name}=`));
  return match ?? '';
}

function parseCookieValue(cookieHeader: string, name: string): string {
  const prefix = `${name}=`;
  const semi = cookieHeader.indexOf(';');
  const pair = semi === -1 ? cookieHeader : cookieHeader.slice(0, semi);
  return pair.startsWith(prefix) ? pair.slice(prefix.length) : '';
}

describe('HttpOnly Refresh Cookie Rotation & Revocation (Integration)', () => {
  const app = createApp();
  const COOKIE_NAME = 'etb_refresh_token';

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('sets an HttpOnly SameSite=Strict refresh cookie on register/login and stores SHA-256 hash in DB', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Cookie User',
      email: 'cookie@example.com',
      password: 'Password123',
    });

    expect(reg.status).toBe(201);
    const cookieHeader = extractCookiePair(reg.headers['set-cookie'], COOKIE_NAME);
    expect(cookieHeader).toContain(`${COOKIE_NAME}=`);
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Strict');
    expect(cookieHeader).toContain('Path=/api/auth');

    const rawToken = parseCookieValue(cookieHeader, COOKIE_NAME);
    expect(rawToken.length).toBeGreaterThanOrEqual(32);

    const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const saved = await testPrisma.refreshToken.findUnique({ where: { tokenHash: expectedHash } });
    expect(saved).not.toBeNull();
    expect(saved?.revokedAt).toBeNull();
  });

  it('rotates refresh token on POST /api/auth/refresh and revokes entire family on replay attack', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Rotate User',
      email: 'rotate@example.com',
      password: 'Password123',
    });

    const firstCookie = extractCookiePair(reg.headers['set-cookie'], COOKIE_NAME);
    const firstRaw = parseCookieValue(firstCookie, COOKIE_NAME);

    // Refresh once -> gets new access token & rotated cookie
    const refreshed = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=${firstRaw}`);

    expect(refreshed.status).toBe(200);
    const refreshedBody = refreshed.body as {
      success: boolean;
      data: { user: { email: string }; token: string };
    };
    expect(refreshedBody.success).toBe(true);
    expect(refreshedBody.data.user.email).toBe('rotate@example.com');
    expect(refreshedBody.data.token).toBeTruthy();

    const secondCookie = extractCookiePair(refreshed.headers['set-cookie'], COOKIE_NAME);
    const secondRaw = parseCookieValue(secondCookie, COOKIE_NAME);
    expect(secondRaw).toBeTruthy();
    expect(secondRaw).not.toBe(firstRaw);

    // Old token must be marked revoked & replaced
    const firstHash = crypto.createHash('sha256').update(firstRaw).digest('hex');
    const oldRow = await testPrisma.refreshToken.findUnique({ where: { tokenHash: firstHash } });
    expect(oldRow?.revokedAt).not.toBeNull();
    expect(oldRow?.replacedById).not.toBeNull();

    // Replaying the already-rotated token triggers family-wide revocation
    const replay = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=${firstRaw}`);
    expect(replay.status).toBe(401);

    // Even the newer token in the compromised family must now be rejected
    const compromisedFollowup = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=${secondRaw}`);
    expect(compromisedFollowup.status).toBe(401);
  });

  it('revokes refresh token in DB and clears cookie on POST /api/auth/logout', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'Password123',
    });
    const cookieHeader = extractCookiePair(reg.headers['set-cookie'], COOKIE_NAME);
    const rawToken = parseCookieValue(cookieHeader, COOKIE_NAME);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `${COOKIE_NAME}=${rawToken}`);

    expect(logoutRes.status).toBe(200);
    const clearedCookie = extractCookiePair(logoutRes.headers['set-cookie'], COOKIE_NAME);
    expect(clearedCookie).toContain(`${COOKIE_NAME}=;`);

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const dbRow = await testPrisma.refreshToken.findUnique({ where: { tokenHash } });
    expect(dbRow?.revokedAt).not.toBeNull();

    const refreshAfterLogout = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=${rawToken}`);
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('rejects missing, malformed, and expired refresh cookies with 401', async () => {
    const noCookie = await request(app).post('/api/auth/refresh');
    expect(noCookie.status).toBe(401);

    const badCookie = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=not-a-valid-token`);
    expect(badCookie.status).toBe(401);

    const user = await testPrisma.user.create({
      data: { name: 'Exp', email: 'exp@example.com', passwordHash: 'hash' },
    });
    const expRaw = 'expired_raw_token_example_1234567890';
    await testPrisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: crypto.createHash('sha256').update(expRaw).digest('hex'),
        familyId: crypto.randomUUID(),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const expRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=${expRaw}`);
    expect(expRes.status).toBe(401);
  });
});
