import type { Category, Priority, Role, Status } from './contracts';

export const statusNames: Record<Status, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING: 'Waiting',
  RESOLVED: 'Resolved',
};
export const categoryNames: Record<Category, string> = {
  ACCOUNT: 'Account access', BILLING: 'Billing', TECHNICAL: 'Technical issue', GENERAL: 'General',
};
export const priorityNames: Record<Priority, string> = {
  LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent',
};
export const roleNames: Record<Role, string> = {
  CUSTOMER: 'Customer', AGENT: 'Support agent', ADMIN: 'Administrator',
};

const timelineFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const shortDateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const utcDayFormat = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' });
export const dateTime = (value: string) => timelineFormat.format(new Date(value));
export const shortDate = (value: string) => shortDateFormat.format(new Date(value));
export const weekday = (value: string) => utcDayFormat.format(new Date(value));
export const reference = (id: number) => 'SD-' + String(id).padStart(4, '0');

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('');
}
