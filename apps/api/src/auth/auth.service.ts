import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { LoginDto, RegisterDto } from './auth.dto';
import { hashPassword, verifyPassword } from './password';
import { accountSelect, newSession, tokenHash } from './session';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) { }

  async register(input: RegisterDto, previousToken?: string) {
    const passwordHash = await hashPassword(input.password);
    const { token, record } = newSession();
    const account = await this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          email: input.email.toLowerCase(),
          name: input.name,
          passwordHash,
          sessions: { create: record },
        },
        select: accountSelect,
      });
      await this.revokeSession(transaction, previousToken);
      return user;
    });
    return { account, token };
  }

  async login(input: LoginDto, previousToken?: string) {
    const email = input.email.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, active: true, passwordHash: true },
    });
    const valid = await verifyPassword(input.password, user?.passwordHash);
    if (!user?.active || !valid) throw new UnauthorizedException('Email or password is incorrect.');

    const { token, record } = newSession();
    const account = await this.prisma.serializable(async (transaction) => {
      const current = await transaction.user.findUnique({
        where: { id: user.id, role: user.role, active: true, passwordHash: user.passwordHash },
        select: accountSelect,
      });
      if (!current) throw new UnauthorizedException('Email or password is incorrect.');

      await transaction.session.deleteMany({
        where: { userId: user.id, expiresAt: { lte: new Date() } },
      });
      await this.revokeSession(transaction, previousToken);
      await transaction.session.create({ data: { ...record, userId: user.id } });
      return current;
    });
    return { account, token };
  }

  logout(token: string | undefined) {
    return this.revokeSession(this.prisma, token);
  }

  private async revokeSession(transaction: Prisma.TransactionClient, token?: string) {
    if (token) await transaction.session.deleteMany({ where: { tokenHash: tokenHash(token) } });
  }
}
