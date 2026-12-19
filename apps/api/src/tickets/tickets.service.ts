import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ActivityKind, Prisma, Role, TicketStatus } from '@prisma/client';
import type { Account } from '../auth/session';
import { pageResult } from '../common/request.dto';
import { PrismaService } from '../database/prisma.service';
import { activitySelect, ticketListSelect } from './ticket-fields';
import { canComment, canManageTicket, permittedStatuses, ticketScope } from './ticket-policy';
import type { CreateTicketDto, TicketQuery, TicketSort } from './tickets.dto';

const maxTicketId = 2_147_483_647;

const ticketOrders: Record<TicketSort, Prisma.TicketOrderByWithRelationInput[]> = {
  updated: [{ updatedAt: 'desc' }, { id: 'desc' }],
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  priority: [{ priority: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }],
};

const ticketDetailSelect = {
  ...ticketListSelect,
  requesterId: true,
  assigneeId: true,
  description: true,
  resolvedAt: true,
} satisfies Prisma.TicketSelect;

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) { }

  async list(account: Account, query: TicketQuery) {
    const where: Prisma.TicketWhereInput = {
      ...ticketScope(account),
      status: query.status,
      category: query.category,
      priority: query.priority,
    };
    if (query.assignment === 'mine') where.assigneeId = account.id;
    if (query.assignment === 'unassigned') where.assigneeId = null;

    if (query.search) {
      const textMatch = { contains: query.search, mode: 'insensitive' } as const;
      where.OR = [{ title: textMatch }, { description: textMatch }];

      const reference = query.search.match(/^(?:#|SD-)?(\d+)$/i)?.[1];
      const referenceId = Number(reference);
      if (referenceId > 0 && referenceId <= maxTicketId) where.OR.push({ id: referenceId });
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.ticket.findMany({
        where, select: ticketListSelect, orderBy: ticketOrders[query.sort],
        skip: (query.page - 1) * query.limit, take: query.limit,
      }),
      this.prisma.ticket.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return pageResult(items, total, query);
  }

  create(account: Account, input: CreateTicketDto) {
    return this.prisma.ticket.create({
      data: {
        ...input,
        requesterId: account.id,
        activity: { create: { actorId: account.id, kind: ActivityKind.CREATED } },
      },
      select: ticketListSelect,
    });
  }

  async detail(account: Account, id: number) {
    const ticket = await this.findVisibleTicket(this.prisma, account, id);
    const mayManage = canManageTicket(account, ticket);
    return {
      ...ticket,
      actions: {
        statuses: mayManage ? permittedStatuses(ticket.status) : [],
        canAssign: account.role === Role.ADMIN,
        canComment: canComment(account, ticket),
      },
    };
  }

  async activity(account: Account, id: number, before?: number) {
    await this.findVisibleTicket(this.prisma, account, id);
    const limit = 20;
    const rows = await this.prisma.ticketActivity.findMany({
      where: { ticketId: id, id: before ? { lt: before } : undefined },
      orderBy: { id: 'desc' },
      take: limit + 1,
      select: activitySelect,
    });
    const items = rows.slice(0, limit);
    return { items, nextBefore: rows.length > limit ? items[items.length - 1].id : null };
  }

  async comment(account: Account, id: number, body: string) {
    return this.prisma.serializable(async (transaction) => {
      const ticket = await this.findVisibleTicket(transaction, account, id);
      if (!canComment(account, ticket)) throw new ForbiddenException('You cannot comment on this ticket.');

      await transaction.ticket.update({ where: { id }, data: { updatedAt: new Date() } });
      return transaction.ticketActivity.create({
        data: { ticketId: id, actorId: account.id, kind: ActivityKind.COMMENT, body },
        select: activitySelect,
      });
    });
  }

  async changeStatus(account: Account, id: number, status: TicketStatus) {
    await this.prisma.serializable(async (transaction) => {
      const ticket = await this.findVisibleTicket(transaction, account, id);
      if (!canManageTicket(account, ticket)) throw new ForbiddenException('You cannot change this ticket.');
      if (ticket.status === status) return;
      if (!permittedStatuses(ticket.status).includes(status)) {
        throw new ConflictException('That status change is not allowed.');
      }
      if (ticket.status === TicketStatus.RESOLVED && ticket.assigneeId) {
        const agent = await transaction.user.findFirst({
          where: { id: ticket.assigneeId, role: Role.AGENT, active: true },
          select: { id: true },
        });
        if (!agent) throw new ConflictException('Assign an active agent or clear the assignment before reopening.');
      }

      await transaction.ticket.update({
        where: { id },
        data: {
          status,
          resolvedAt: status === TicketStatus.RESOLVED ? new Date() : null,
          activity: {
            create: {
              actorId: account.id, kind: ActivityKind.STATUS_CHANGED,
              fromValue: ticket.status, toValue: status,
            },
          },
        },
      });
    });
  }

  async assign(account: Account, id: number, assigneeId: string | null) {
    if (account.role !== Role.ADMIN) throw new ForbiddenException('Only administrators can assign tickets.');
    await this.prisma.serializable(async (transaction) => {
      const ticket = await this.findVisibleTicket(transaction, account, id);
      if (ticket.assigneeId === assigneeId) return;
      const assignee = assigneeId && await transaction.user.findFirst({
        where: { id: assigneeId, role: Role.AGENT, active: true },
        select: { name: true },
      });
      if (assigneeId && !assignee) throw new ConflictException('Choose an active support agent.');

      await transaction.ticket.update({
        where: { id },
        data: {
          assigneeId,
          activity: {
            create: {
              actorId: account.id, kind: ActivityKind.ASSIGNMENT_CHANGED,
              fromValue: ticket.assignee?.name, toValue: assignee ? assignee.name : null,
            },
          },
        },
      });
    });
  }

  private async findVisibleTicket(transaction: Prisma.TransactionClient, account: Account, id: number) {
    if (id < 1 || id > maxTicketId) throw new NotFoundException('Ticket not found.');
    const ticket = await transaction.ticket.findFirst({
      where: { id, ...ticketScope(account) },
      select: ticketDetailSelect,
    });
    if (!ticket) throw new NotFoundException('Ticket not found.');
    return ticket;
  }
}
