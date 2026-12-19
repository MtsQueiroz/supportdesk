import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { TicketRow } from '@/lib/contracts';
import { categoryNames, dateTime, reference, shortDate } from '@/lib/presentation';
import { Avatar, Empty, PriorityLabel, StatusBadge } from './ui';

export function NewTicketLink() {
  return <Link className="button primary" href="/tickets/new"><Plus size={18} aria-hidden />New ticket</Link>;
}

export function TicketTable({ tickets, compact = false }: { tickets: TicketRow[]; compact?: boolean; }) {
  if (!tickets.length) return <Empty title="No tickets found" description="New or matching tickets will appear here." />;

  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Ticket results">
      <table className="data-table ticket-table">
        <thead><tr><th scope="col">Ticket</th><th scope="col">Status</th><th scope="col">Priority</th>
          {!compact && <th className="optional-column" scope="col">Assignee</th>}
          <th className="optional-column" scope="col">Updated</th>
        </tr></thead>
        <tbody>{tickets.map((ticket) => (
          <tr key={ticket.id}>
            <td><Link className="row-title" href={'/tickets/' + ticket.id}>{ticket.title}</Link>
              <small>{reference(ticket.id)} <span aria-hidden>·</span> {categoryNames[ticket.category]}</small></td>
            <td><StatusBadge status={ticket.status} /></td>
            <td><PriorityLabel priority={ticket.priority} /></td>
            {!compact && <td className="optional-column">{ticket.assignee
              ? <span className="person-inline"><Avatar size="small" name={ticket.assignee.name} />{ticket.assignee.name}</span>
              : <span className="muted">Unassigned</span>}</td>}
            <td className="optional-column"><time dateTime={ticket.updatedAt} title={dateTime(ticket.updatedAt)}>{shortDate(ticket.updatedAt)}</time></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
