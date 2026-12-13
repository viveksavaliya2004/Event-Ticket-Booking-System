import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { authService } from '../services/authService.js';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  parseCookieValue,
  REFRESH_COOKIE_NAME,
} from '../utils/cookies.js';
import type { LoginInput, RegisterInput } from '../validators/authValidators.js';

export const authController = {
  register: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await authService.register(req.body as RegisterInput);
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(result.refreshMaxAgeMs),
      );
      res.status(201).json({
        success: true,
        data: { user: result.user, token: result.token },
      });
    } catch (error) {
      next(error);
    }
  },

  login: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await authService.login(req.body as LoginInput);
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(result.refreshMaxAgeMs),
      );
      res.status(200).json({
        success: true,
        data: { user: result.user, token: result.token },
      });
    } catch (error) {
      next(error);
    }
  },

  refresh: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = parseCookieValue(req, REFRESH_COOKIE_NAME);
      const result = await authService.refreshSession(rawToken);
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(result.refreshMaxAgeMs),
      );
      res.status(200).json({
        success: true,
        data: { user: result.user, token: result.token },
      });
    } catch (error) {
      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      next(error);
    }
  },

  logout: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = parseCookieValue(req, REFRESH_COOKIE_NAME);
      await authService.logout(rawToken);
      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      res.status(200).json({
        success: true,
        data: { loggedOut: true },
      });
    } catch (error) {
      next(error);
    }
  },

  me: (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('UNAUTHENTICATED', 'Authentication required'));
      return;
    }
    res.status(200).json({
      success: true,
      data: { user: req.user },
    });
  },
};
