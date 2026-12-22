import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ActivityKind, TicketStatus } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { demoTicketDate, demoTickets, hourInMs } from '../tickets/demo-tickets';
import type { LoginDto, RegisterDto } from './auth.dto';
import { hashPassword, verifyPassword } from './password';
import { accountSelect, newSession, tokenHash } from './session';

const guestTickets = demoTickets.filter(({ requester }) => requester === 'customer').slice(0, 3);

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
      where: { email, demoExpiresAt: null },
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

  async startDemo(previousToken?: string) {
    const id = randomUUID();
    const now = new Date();
    const { token, record } = newSession();
    const account = await this.prisma.$transaction(async (transaction) => {
      await this.removeExpiredDemos(transaction, now);
      const user = await transaction.user.create({
        data: {
          id,
          name: 'Demo guest',
          email: id + '@guest.supportdesk.example',
          passwordHash: '',
          demoExpiresAt: record.expiresAt,
          sessions: { create: record },
          requested: {
            create: guestTickets.map(({ title, description, category, priority, status, date }) => {
              const createdAt = demoTicketDate(date, now);
              const updatedAt = status === TicketStatus.OPEN ? createdAt : new Date(createdAt.getTime() + hourInMs / 2);
              return {
                title, description, category, priority, status, createdAt, updatedAt,
                resolvedAt: status === TicketStatus.RESOLVED ? updatedAt : null,
                activity: { create: { actorId: id, kind: ActivityKind.CREATED, createdAt } },
              };
            }),
          },
        },
        select: accountSelect,
      });
      await this.revokeSession(transaction, previousToken);
      return user;
    });
    return { account, token };
  }

  logout(token: string | undefined) {
    return this.revokeSession(this.prisma, token);
  }

  private async revokeSession(transaction: Prisma.TransactionClient, token?: string) {
    if (token) await transaction.session.deleteMany({ where: { tokenHash: tokenHash(token) } });
  }

  private async removeExpiredDemos(transaction: Prisma.TransactionClient, now: Date) {
    const expired = await transaction.user.findMany({
      where: { demoExpiresAt: { lte: now } },
      orderBy: [{ demoExpiresAt: 'asc' }, { id: 'asc' }],
      take: 20,
      select: { id: true },
    });
    if (!expired.length) return;

    const ids = expired.map(({ id }) => id);
    await transaction.ticket.deleteMany({ where: { requesterId: { in: ids } } });
    await transaction.user.deleteMany({ where: { id: { in: ids } } });
  }
}
