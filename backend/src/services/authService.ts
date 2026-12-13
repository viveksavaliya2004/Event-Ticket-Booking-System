import crypto from 'node:crypto';
import { Role, type User } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ConflictError, UnauthorizedError } from '../errors/AppError.js';
import { refreshTokenRepository } from '../repositories/refreshTokenRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import type { LoginInput, RegisterInput } from '../validators/authValidators.js';

const BCRYPT_COST = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface AuthSessionResult {
  user: PublicUserDto;
  token: string;
  refreshToken: string;
  refreshMaxAgeMs: number;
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

function generateRawRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

async function issueSession(user: User): Promise<AuthSessionResult> {
  const refreshMaxAgeMs = env.REFRESH_TOKEN_EXPIRES_DAYS * DAY_MS;
  const rawRefreshToken = generateRawRefreshToken();
  const expiresAt = new Date(Date.now() + refreshMaxAgeMs);

  await refreshTokenRepository.create({
    userId: user.id,
    tokenHash: hashRefreshToken(rawRefreshToken),
    familyId: crypto.randomUUID(),
    expiresAt,
  });

  return {
    user: toPublicUserDto(user),
    token: signAccessToken(user),
    refreshToken: rawRefreshToken,
    refreshMaxAgeMs,
  };
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthSessionResult> {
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

    return issueSession(user);
  },

  async login(input: LoginInput): Promise<AuthSessionResult> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    return issueSession(user);
  },

  async refreshSession(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('UNAUTHENTICATED', 'Refresh token missing');
    }

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const now = new Date();
    const refreshMaxAgeMs = env.REFRESH_TOKEN_EXPIRES_DAYS * DAY_MS;
    const nextRawToken = generateRawRefreshToken();

    type RotationOutcome =
      | { status: 'ROTATED'; user: User }
      | { status: 'NOT_FOUND' }
      | { status: 'COMPROMISED'; familyId: string }
      | { status: 'EXPIRED'; tokenId: string };

    const outcome = await refreshTokenRepository.runInTransaction<RotationOutcome>(async (tx) => {
      const existing = await refreshTokenRepository.findByTokenHashWithUserInTx(tx, tokenHash);
      if (!existing) {
        return { status: 'NOT_FOUND' };
      }

      if (existing.revokedAt !== null) {
        return { status: 'COMPROMISED', familyId: existing.familyId };
      }

      if (existing.expiresAt.getTime() <= now.getTime()) {
        return { status: 'EXPIRED', tokenId: existing.id };
      }

      const nextRecord = await refreshTokenRepository.createInTx(tx, {
        userId: existing.userId,
        tokenHash: hashRefreshToken(nextRawToken),
        familyId: existing.familyId,
        expiresAt: new Date(now.getTime() + refreshMaxAgeMs),
      });

      const rotated = await refreshTokenRepository.markRotatedIfActiveInTx(
        tx,
        existing.id,
        nextRecord.id,
        now,
      );

      if (!rotated) {
        return { status: 'COMPROMISED', familyId: existing.familyId };
      }

      return { status: 'ROTATED', user: existing.user };
    });

    if (outcome.status === 'NOT_FOUND') {
      throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid refresh token');
    }

    if (outcome.status === 'COMPROMISED') {
      // Persist family-wide revocation outside the transaction so replay detection is never rolled back.
      await refreshTokenRepository.revokeFamily(outcome.familyId, now);
      throw new UnauthorizedError('UNAUTHENTICATED', 'Refresh token has been revoked');
    }

    if (outcome.status === 'EXPIRED') {
      await refreshTokenRepository.revokeById(outcome.tokenId, now);
      throw new UnauthorizedError('UNAUTHENTICATED', 'Refresh token has expired');
    }

    return {
      user: toPublicUserDto(outcome.user),
      token: signAccessToken(outcome.user),
      refreshToken: nextRawToken,
      refreshMaxAgeMs,
    };
  },

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    await refreshTokenRepository.revokeByTokenHash(hashRefreshToken(rawRefreshToken), new Date());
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
