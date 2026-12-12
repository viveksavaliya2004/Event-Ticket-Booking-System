import { Prisma, Role, type User } from '@prisma/client';
import { ConflictError } from '../errors/AppError.js';
import { prisma } from './prisma.js';

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
}

export const userRepository = {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  async createUser(data: CreateUserData): Promise<User> {
    try {
      return await prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          // Public registration always creates USER; never trust client-supplied role.
          role: Role.USER,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      throw error;
    }
  },
};
