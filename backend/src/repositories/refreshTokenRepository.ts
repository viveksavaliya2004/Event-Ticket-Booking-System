import type { Prisma, RefreshToken, User } from '@prisma/client';
import { prisma } from './prisma.js';

export interface CreateRefreshTokenData {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
}

export interface RefreshTokenWithUser extends RefreshToken {
  user: User;
}

export const refreshTokenRepository = {
  async runInTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },

  async create(data: CreateRefreshTokenData): Promise<RefreshToken> {
    return prisma.refreshToken.create({ data });
  },

  async createInTx(
    tx: Prisma.TransactionClient,
    data: CreateRefreshTokenData,
  ): Promise<RefreshToken> {
    return tx.refreshToken.create({ data });
  },

  async findByTokenHashWithUserInTx(
    tx: Prisma.TransactionClient,
    tokenHash: string,
  ): Promise<RefreshTokenWithUser | null> {
    return tx.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  async markRotatedIfActiveInTx(
    tx: Prisma.TransactionClient,
    id: string,
    replacedById: string,
    revokedAt: Date,
  ): Promise<boolean> {
    // Conditional update prevents two concurrent /refresh calls from rotating the same token twice.
    const res = await tx.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt, replacedById },
    });
    return res.count === 1;
  },

  async revokeById(id: string, revokedAt: Date): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt },
    });
  },

  async revokeFamily(familyId: string, revokedAt: Date): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt },
    });
  },

  async revokeByTokenHash(tokenHash: string, revokedAt: Date): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt },
    });
  },
};
