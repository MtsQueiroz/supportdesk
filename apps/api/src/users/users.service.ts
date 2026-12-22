import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { Prisma, Role, TicketStatus } from '@prisma/client';
import { accountSelect } from '../auth/session';
import type { Account } from '../auth/session';
import { pageResult } from '../common/request.dto';
import { PrismaService } from '../database/prisma.service';
import type { UpdateUserDto, UserQuery } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) { }

  async list(query: UserQuery) {
    const where: Prisma.UserWhereInput = {
      role: query.role,
      demoExpiresAt: null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: accountSelect,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return pageResult(items, total, query);
  }

  async agents() {
    return this.prisma.user.findMany({
      where: { role: Role.AGENT, active: true },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async update(actor: Account, id: string, input: UpdateUserDto) {
    if (actor.id === id) throw new BadRequestException('Ask another administrator to edit your account.');
    if (input.role === undefined && input.active === undefined) {
      throw new BadRequestException('Provide a role or account status.');
    }

    return this.prisma.serializable(async (transaction) => {
      const current = await transaction.user.findUnique({ where: { id, demoExpiresAt: null }, select: accountSelect });
      if (!current) throw new NotFoundException('User not found.');
      const role = input.role ?? current.role;
      const active = input.active ?? current.active;
      if (role === current.role && active === current.active) return current;

      if (current.role === Role.ADMIN && current.active && (role !== Role.ADMIN || !active)) {
        const otherAdmins = await transaction.user.count({
          where: { id: { not: id }, role: Role.ADMIN, active: true },
        });
        if (!otherAdmins) throw new ConflictException('At least one active administrator is required.');
      }

      if (current.role === Role.AGENT && (role !== Role.AGENT || !active)) {
        const activeTickets = await transaction.ticket.count({
          where: { assigneeId: id, status: { not: TicketStatus.RESOLVED } },
        });
        if (activeTickets) throw new ConflictException('Reassign open tickets before removing agent access.');
      }

      const updated = await transaction.user.update({
        where: { id }, data: { role, active }, select: accountSelect,
      });
      await transaction.session.deleteMany({ where: { userId: id } });
      return updated;
    });
  }
}
