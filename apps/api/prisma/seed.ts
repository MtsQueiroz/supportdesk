import { ActivityKind, PrismaClient, Role, TicketStatus } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { hashPassword, verifyPassword } from '../src/auth/password';
import { demoTicketDate, demoTickets, hourInMs } from '../src/tickets/demo-tickets';

const prisma = new PrismaClient();
const demoPassword = 'SupportDeskDemo!';
const previousAgentName = 'Jamie Rivera';

const demoAccounts = [
  { name: 'Marcos Oliveira', previousName: 'Morgan Lee', email: 'admin@supportdesk.example', role: Role.ADMIN },
  { name: 'João da Silva', previousName: previousAgentName, email: 'agent@supportdesk.example', role: Role.AGENT },
  { name: 'Camila Santos', previousName: 'Taylor Chen', email: 'customer@supportdesk.example', role: Role.CUSTOMER },
  { name: 'Alex Pereira', previousName: 'Alex Morgan', email: 'alex@supportdesk.example', role: Role.CUSTOMER },
];

async function seed() {
  if (process.env.ENABLE_DEMO_SEED !== 'true') {
    throw new Error('Set ENABLE_DEMO_SEED=true to install the demo accounts.');
  }

  const passwordHash = await hashPassword(demoPassword);
  const now = new Date();
  const tickets = demoTickets.map((ticket) => ({
    ...ticket,
    createdAt: demoTicketDate(ticket.date, now),
  }));
  const firstTicketTime = Math.min(...tickets.map((ticket) => ticket.createdAt.getTime()));
  const accountCreatedAt = new Date(firstTicketTime - 24 * hourInMs);

  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT 1::int FROM pg_advisory_xact_lock(72160982)`;

    const [admin, agent, customer, secondCustomer] = await Promise.all(
      demoAccounts.map(async ({ name, previousName, email, role }) => {
        const account = await transaction.user.upsert({
          where: { email },
          create: { name, email, role, passwordHash, createdAt: accountCreatedAt },
          update: {},
          select: { id: true, name: true, passwordHash: true },
        });
        const rename = account.name === previousName;
        const passwordChanged = account.passwordHash !== passwordHash
          && !(await verifyPassword(demoPassword, account.passwordHash));
        if (!rename && !passwordChanged) return { ...account, passwordChanged };

        const updated = await transaction.user.update({
          where: { id: account.id },
          data: {
            ...(rename && { name }),
            ...(passwordChanged && { passwordHash }),
          },
          select: { id: true, name: true },
        });
        if (passwordChanged) await transaction.session.deleteMany({ where: { userId: account.id } });
        return { ...updated, passwordChanged };
      }),
    );

    const requesterIds = { customer: customer.id, secondCustomer: secondCustomer.id };
    const refreshOldDates = [admin, agent, customer, secondCustomer].some((account) => account.passwordChanged);
    for (const { title, description, category, priority, status, requester, date, createdAt } of tickets) {
      const requesterId = requesterIds[requester];
      const existing = await transaction.ticket.findFirst({
        where: { requesterId, title },
        select: {
          id: true, description: true, category: true, priority: true, status: true,
          assigneeId: true, createdAt: true, updatedAt: true, resolvedAt: true,
          _count: { select: { activity: true } },
        },
      });
      const assigned = status !== TicketStatus.OPEN;
      const assigneeId = assigned ? agent.id : null;
      const resolved = status === TicketStatus.RESOLVED;

      if (existing) {
        if (assigned && agent.name !== previousAgentName) {
          await transaction.ticketActivity.updateMany({
            where: {
              ticketId: existing.id,
              actorId: admin.id,
              kind: ActivityKind.ASSIGNMENT_CHANGED,
              createdAt: existing.createdAt,
              fromValue: null,
              toValue: previousAgentName,
            },
            data: { toValue: agent.name },
          });
        }

        if (refreshOldDates && 'month' in date) {
          const originalTime = existing.createdAt.getTime();
          const originalUpdate = assigned ? originalTime + 6 * hourInMs : originalTime;
          const backdated = demoTicketDate(date, new Date(originalTime + 6 * hourInMs));
          const untouched = existing.description === description && existing.category === category
            && existing.priority === priority && existing.status === status
            && existing.assigneeId === assigneeId && existing.updatedAt.getTime() === originalUpdate
            && (existing.resolvedAt?.getTime() ?? null) === (resolved ? originalUpdate : null)
            && existing._count.activity === (assigned ? 4 : 1);

          if (untouched && backdated < existing.createdAt) {
            const updatedAt = new Date(backdated.getTime() + (assigned ? 6 * hourInMs : 0));
            await transaction.ticket.update({
              where: { id: existing.id },
              data: { createdAt: backdated, updatedAt, resolvedAt: resolved ? updatedAt : null },
            });
            await transaction.ticketActivity.updateMany({
              where: { ticketId: existing.id, createdAt: existing.createdAt },
              data: { createdAt: backdated },
            });
            if (assigned) {
              await transaction.ticketActivity.updateMany({
                where: { ticketId: existing.id, createdAt: existing.updatedAt },
                data: { createdAt: updatedAt },
              });
            }
          }
        }
        continue;
      }

      const wait = 'hoursAgo' in date ? Math.min(date.hoursAgo / 2, 6) : 6;
      const respondedAt = new Date(createdAt.getTime() + wait * hourInMs);
      const activity: Prisma.TicketActivityCreateManyTicketInput[] = [
        { kind: ActivityKind.CREATED, actorId: requesterId, createdAt },
      ];

      if (assigned) {
        activity.push(
          { kind: ActivityKind.ASSIGNMENT_CHANGED, actorId: admin.id, toValue: agent.name, createdAt },
          {
            kind: ActivityKind.COMMENT,
            actorId: agent.id,
            createdAt: respondedAt,
            body: resolved
              ? 'We completed the requested update. Please leave a reply if you need anything else.'
              : 'I am reviewing this request and will share an update here.',
          },
          {
            kind: ActivityKind.STATUS_CHANGED,
            actorId: agent.id,
            createdAt: respondedAt,
            fromValue: TicketStatus.OPEN,
            toValue: status,
          },
        );
      }

      await transaction.ticket.create({
        data: {
          title,
          description,
          category,
          priority,
          status,
          requesterId,
          assigneeId,
          createdAt,
          updatedAt: assigned ? respondedAt : createdAt,
          resolvedAt: resolved ? respondedAt : null,
          activity: { createMany: { data: activity } },
        },
      });
    }
  }, { timeout: 15000 });
}

void seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
