import type { PublicUserDto } from '../services/authService.js';

declare global {
  namespace Express {
    interface Request {
      user?: PublicUserDto;
    }
  }
}

export {};
