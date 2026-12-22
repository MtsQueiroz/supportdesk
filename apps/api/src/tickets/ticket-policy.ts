import { Role, TicketStatus } from '@prisma/client';
import type { Account } from '../auth/session';

const transitions: Record<TicketStatus, readonly TicketStatus[]> = {
  OPEN: [TicketStatus.IN_PROGRESS, TicketStatus.WAITING, TicketStatus.RESOLVED],
  IN_PROGRESS: [TicketStatus.OPEN, TicketStatus.WAITING, TicketStatus.RESOLVED],
  WAITING: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED],
  RESOLVED: [TicketStatus.OPEN],
};

type TicketOwnership = { requesterId: string; assigneeId: string | null; };

export function permittedStatuses(status: TicketStatus): readonly TicketStatus[] {
  return transitions[status];
}

export function ticketScope(account: Account) {
  return account.role === Role.CUSTOMER ? { requesterId: account.id } : { requester: { demoExpiresAt: null } };
}

export function canManageTicket(account: Account, ticket: TicketOwnership): boolean {
  return account.role === Role.ADMIN || (account.role === Role.AGENT && ticket.assigneeId === account.id);
}

export function canComment(account: Account, ticket: TicketOwnership): boolean {
  return ticket.requesterId === account.id || canManageTicket(account, ticket);
}
