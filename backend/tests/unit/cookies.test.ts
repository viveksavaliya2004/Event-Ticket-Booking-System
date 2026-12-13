import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  parseCookieValue,
} from '../../src/utils/cookies.js';

describe('cookies utility unit tests', () => {
  it('parses URL-encoded cookie values safely and returns undefined when missing', async () => {
    const app = express();
    app.get('/read', (req, res) => {
      res.json({
        found: parseCookieValue(req, 'etb_refresh_token') ?? null,
        missing: parseCookieValue(req, 'other') ?? null,
      });
    });

    const withCookie = await request(app)
      .get('/read')
      .set('Cookie', 'foo=bar; etb_refresh_token=abc%3D123; baz=qux');
    expect(withCookie.body).toEqual({ found: 'abc=123', missing: null });

    const withoutCookie = await request(app).get('/read');
    expect(withoutCookie.body).toEqual({ found: null, missing: null });
  });

  it('builds HttpOnly SameSite=Strict cookie options scoped to /api/auth', () => {
    const opts = getRefreshCookieOptions(60_000);
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe('strict');
    expect(opts.path).toBe('/api/auth');
    expect(opts.maxAge).toBe(60_000);

    const clearOpts = getClearRefreshCookieOptions();
    expect(clearOpts.httpOnly).toBe(true);
    expect(clearOpts.sameSite).toBe('strict');
    expect(clearOpts.path).toBe('/api/auth');
  });
});
