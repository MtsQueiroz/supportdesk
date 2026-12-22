export const roles = ['CUSTOMER', 'AGENT', 'ADMIN'] as const;
export const categories = ['ACCOUNT', 'BILLING', 'TECHNICAL', 'GENERAL'] as const;
export const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const statuses = ['OPEN', 'IN_PROGRESS', 'WAITING', 'RESOLVED'] as const;

export type Role = (typeof roles)[number];
export type Category = (typeof categories)[number];
export type Priority = (typeof priorities)[number];
export type Status = (typeof statuses)[number];
export type Person = { id: string; name: string; };
export type Account = Person & { email: string; role: Role; active: boolean; createdAt: string; demoExpiresAt: string | null; };

export type TicketRow = {
  id: number;
  title: string;
  category: Category;
  priority: Priority;
  status: Status;
  createdAt: string;
  updatedAt: string;
  requester: Person;
  assignee: Person | null;
};

export type TicketDetail = TicketRow & {
  description: string;
  resolvedAt: string | null;
  actions: { statuses: Status[]; canAssign: boolean; canComment: boolean; };
};

export type Activity = {
  id: number;
  kind: 'CREATED' | 'COMMENT' | 'STATUS_CHANGED' | 'ASSIGNMENT_CHANGED';
  body: string | null;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
  actor: Person;
};

export type ActivityPage = { items: Activity[]; nextBefore: number | null; };
export type Page<T> = { items: T[]; total: number; page: number; limit: number; };

export type Dashboard = {
  status: Record<Status, number>;
  priority: Record<Priority, number>;
  daily: { day: string; total: number; }[];
  averageResolutionHours: number | null;
  recent: TicketRow[];
};
