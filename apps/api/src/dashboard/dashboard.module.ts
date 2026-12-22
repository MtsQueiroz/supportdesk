import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { Prisma, TicketPriority, TicketStatus } from '@prisma/client';
import { CurrentAccount } from '../auth/access';
import type { Account } from '../auth/session';
import { PrismaService } from '../database/prisma.service';
import { ticketListSelect } from '../tickets/ticket-fields';
import { ticketScope } from '../tickets/ticket-policy';

type TicketCount = { status: TicketStatus; priority: TicketPriority; total: number };

@Injectable()
class DashboardService {
  constructor(private readonly prisma: PrismaService) { }

  async overview(account: Account) {
    const where = ticketScope(account);
    const scope = where.requesterId
      ? Prisma.sql`AND "requesterId" = CAST(${where.requesterId} AS uuid)`
      : Prisma.sql`AND "requesterId" IN (SELECT "id" FROM "User" WHERE "demoExpiresAt" IS NULL)`;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - 6);
    const end = new Date(today);
    end.setUTCDate(end.getUTCDate() + 1);

    const [counts, recent, daily, resolution] = await this.prisma.$transaction([
      this.prisma.$queryRaw<TicketCount[]>`
        SELECT "status"::text AS "status", "priority"::text AS "priority", count(*)::int AS total
        FROM "Ticket"
        WHERE TRUE ${scope}
        GROUP BY "Ticket"."status", "Ticket"."priority"
      `,
      this.prisma.ticket.findMany({
        where, select: ticketListSelect, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: 5,
      }),
      this.prisma.$queryRaw<{ day: string; total: number; }[]>`
        SELECT to_char("createdAt", 'YYYY-MM-DD') AS day, count(*)::int AS total
        FROM "Ticket"
        WHERE "createdAt" >= ${start} AND "createdAt" < ${end} ${scope}
        GROUP BY 1 ORDER BY 1
      `,
      this.prisma.$queryRaw<{ hours: number | null; }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600)::float8 AS hours
        FROM "Ticket" WHERE "resolvedAt" IS NOT NULL ${scope}
      `,
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

    const status: Record<TicketStatus, number> = { OPEN: 0, IN_PROGRESS: 0, WAITING: 0, RESOLVED: 0 };
    const priority: Record<TicketPriority, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
    for (const row of counts) {
      status[row.status] += row.total;
      if (row.status !== TicketStatus.RESOLVED) priority[row.priority] += row.total;
    }

    return {
      status,
      priority,
      daily: Array.from({ length: 7 }, (_, index) => {
        const date = new Date(start);
        date.setUTCDate(date.getUTCDate() + index);
        const day = date.toISOString().slice(0, 10);
        return { day, total: daily.find((row) => row.day === day)?.total ?? 0 };
      }),
      averageResolutionHours: resolution[0]?.hours ?? null,
      recent,
    };
  }
}

@Controller('dashboard')
class DashboardController {
  constructor(private readonly dashboard: DashboardService) { }

  @Get()
  overview(@CurrentAccount() actor: Account) {
    return this.dashboard.overview(actor);
  }
}

@Module({ controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule { }
