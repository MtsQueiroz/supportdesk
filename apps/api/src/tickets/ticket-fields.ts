import type { Prisma } from '@prisma/client';

export const ticketListSelect = {
  id: true,
  title: true,
  category: true,
  priority: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  requester: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true } },
} satisfies Prisma.TicketSelect;

export const activitySelect = {
  id: true,
  kind: true,
  body: true,
  fromValue: true,
  toValue: true,
  createdAt: true,
  actor: { select: { id: true, name: true } },
} satisfies Prisma.TicketActivitySelect;
