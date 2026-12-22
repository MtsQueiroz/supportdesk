import { Role, TicketStatus } from '@prisma/client';
import type { Account } from '../../src/auth/session';
import { canComment, canManageTicket, permittedStatuses, ticketScope } from '../../src/tickets/ticket-policy';

function account(id: string, role: Role): Account {
  return { id, name: id, email: id + '@example.test', role, active: true, createdAt: new Date(0), demoExpiresAt: null };
}

const ticket = { requesterId: 'requester', assigneeId: 'assigned' };

describe('ticket policy', () => {
  it('scopes customer reads to their own requests and hides demos from staff', () => {
    expect(ticketScope(account('requester', Role.CUSTOMER))).toEqual({ requesterId: 'requester' });
    expect(ticketScope(account('assigned', Role.AGENT))).toEqual({ requester: { demoExpiresAt: null } });
  });

  it('lets assigned agents and admins manage status', () => {
    expect(canManageTicket(account('assigned', Role.AGENT), ticket)).toBe(true);
    expect(canManageTicket(account('other', Role.AGENT), ticket)).toBe(false);
    expect(canManageTicket(account('admin', Role.ADMIN), ticket)).toBe(true);
    expect(canManageTicket(account('requester', Role.CUSTOMER), ticket)).toBe(false);
  });

  it('only lets the requester and authorized staff comment', () => {
    expect(canComment(account('requester', Role.CUSTOMER), ticket)).toBe(true);
    expect(canComment(account('other', Role.CUSTOMER), ticket)).toBe(false);
    expect(canComment(account('other', Role.AGENT), ticket)).toBe(false);
  });

  it('requires resolved tickets to reopen before progressing', () => {
    expect(permittedStatuses(TicketStatus.RESOLVED)).toEqual([TicketStatus.OPEN]);
    expect(permittedStatuses(TicketStatus.IN_PROGRESS)).toContain(TicketStatus.RESOLVED);
  });
});
