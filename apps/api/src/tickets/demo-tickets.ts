import { TicketCategory, TicketPriority, TicketStatus } from '@prisma/client';

type DemoDate = { hoursAgo: number } | { month: number; day: number };

type DemoTicket = {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  requester: 'customer' | 'secondCustomer';
  date: DemoDate;
};

export const demoTickets: DemoTicket[] = [
  {
    title: 'Unable to access billing portal',
    description: 'The billing portal returns an error when I open it from workspace settings. I need to review the next invoice.',
    category: TicketCategory.BILLING,
    priority: TicketPriority.HIGH,
    status: TicketStatus.OPEN,
    requester: 'customer',
    date: { hoursAgo: 1 },
  },
  {
    title: 'Update permissions for a new teammate',
    description: 'A teammate joined the operations team this week. Could you help us check which workspace permissions they need?',
    category: TicketCategory.ACCOUNT,
    priority: TicketPriority.MEDIUM,
    status: TicketStatus.IN_PROGRESS,
    requester: 'customer',
    date: { hoursAgo: 4 },
  },
  {
    title: 'Reports export creates a blank CSV',
    description: 'The CSV downloads successfully, but the file only contains the column headings. The reports page shows 36 results.',
    category: TicketCategory.TECHNICAL,
    priority: TicketPriority.HIGH,
    status: TicketStatus.WAITING,
    requester: 'secondCustomer',
    date: { hoursAgo: 8 },
  },
  {
    title: 'Request a copy of the November invoice',
    description: 'Could you send us a copy of the November invoice for our records? Our finance team needs the invoice number as well.',
    category: TicketCategory.BILLING,
    priority: TicketPriority.LOW,
    status: TicketStatus.RESOLVED,
    requester: 'customer',
    date: { month: 11, day: 26 },
  },
  {
    title: 'Two-factor code is not arriving',
    description: 'I can sign in with my password, but the verification code never arrives. I checked the spam folder and tried twice.',
    category: TicketCategory.ACCOUNT,
    priority: TicketPriority.URGENT,
    status: TicketStatus.IN_PROGRESS,
    requester: 'secondCustomer',
    date: { month: 11, day: 12 },
  },
  {
    title: 'Question about workspace notifications',
    description: 'Could you explain how workspace notifications behave when multiple teams are watching the same request?',
    category: TicketCategory.GENERAL,
    priority: TicketPriority.LOW,
    status: TicketStatus.OPEN,
    requester: 'secondCustomer',
    date: { month: 10, day: 29 },
  },
  {
    title: 'Dashboard refreshes continuously',
    description: 'The dashboard reloads every few seconds while I am reviewing the weekly report. It happens on two browsers.',
    category: TicketCategory.TECHNICAL,
    priority: TicketPriority.HIGH,
    status: TicketStatus.RESOLVED,
    requester: 'customer',
    date: { month: 10, day: 16 },
  },
  {
    title: 'Change the billing contact',
    description: 'We need to update the billing contact for future invoices after a change on our finance team.',
    category: TicketCategory.BILLING,
    priority: TicketPriority.MEDIUM,
    status: TicketStatus.RESOLVED,
    requester: 'secondCustomer',
    date: { month: 10, day: 3 },
  },
  {
    title: 'Invite expires before acceptance',
    description: 'I invited a teammate this morning. Their invitation already says it expired when they try to accept it.',
    category: TicketCategory.ACCOUNT,
    priority: TicketPriority.MEDIUM,
    status: TicketStatus.WAITING,
    requester: 'customer',
    date: { month: 9, day: 24 },
  },
  {
    title: 'Clarify how monthly usage is calculated',
    description: 'We are reconciling usage for the month. Could you explain which actions count toward the monthly total?',
    category: TicketCategory.BILLING,
    priority: TicketPriority.LOW,
    status: TicketStatus.RESOLVED,
    requester: 'customer',
    date: { month: 9, day: 11 },
  },
  {
    title: 'Error when uploading a profile picture',
    description: 'The upload finishes and then shows an error when I use a JPG photo under one megabyte.',
    category: TicketCategory.TECHNICAL,
    priority: TicketPriority.MEDIUM,
    status: TicketStatus.OPEN,
    requester: 'secondCustomer',
    date: { month: 9, day: 4 },
  },
  {
    title: 'Help setting up email notifications',
    description: 'We want our team to receive email alerts for new requests. Could you help us find the relevant preferences?',
    category: TicketCategory.GENERAL,
    priority: TicketPriority.LOW,
    status: TicketStatus.RESOLVED,
    requester: 'secondCustomer',
    date: { month: 8, day: 20 },
  },
];

export const hourInMs = 60 * 60 * 1000;

export function demoTicketDate(date: DemoDate, now: Date): Date {
  if ('hoursAgo' in date) return new Date(now.getTime() - date.hoursAgo * hourInMs);

  const currentYear = now.getUTCFullYear();
  const thisYear = Date.UTC(currentYear, date.month - 1, date.day, 14);
  const cutoff = now.getTime() - 6 * hourInMs;
  return new Date(thisYear <= cutoff
    ? thisYear
    : Date.UTC(currentYear - 1, date.month - 1, date.day, 14));
}
