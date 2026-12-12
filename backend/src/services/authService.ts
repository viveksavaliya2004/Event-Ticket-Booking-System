import { Role, type User } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ConflictError, UnauthorizedError } from '../errors/AppError.js';
import { userRepository } from '../repositories/userRepository.js';
import type { LoginInput, RegisterInput } from '../validators/authValidators.js';

const BCRYPT_COST = 12;

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface AuthResult {
  user: PublicUserDto;
  token: string;
}

export function toPublicUserDto(user: User): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

function signAccessToken(user: User): string {
  const options: SignOptions = {
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ role: user.role }, env.JWT_SECRET, options);
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
    const user = await userRepository.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    const token = signAccessToken(user);
    return { user: toPublicUserDto(user), token };
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const token = signAccessToken(user);
    return { user: toPublicUserDto(user), token };
  },

  async getCurrentUser(userId: string): Promise<PublicUserDto> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('UNAUTHENTICATED', 'Authentication required');
    }
    return toPublicUserDto(user);
  },

  async verifyAccessToken(token: string): Promise<PublicUserDto> {
    let userId: string;
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET);
      if (typeof decoded === 'string' || !decoded.sub) {
        throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid authentication token');
      }
      userId = decoded.sub;
    } catch {
      throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid or expired authentication token');
    }

    // Load user from DB on each request so role changes or deleted accounts take effect immediately.
    return this.getCurrentUser(userId);
  },
};
