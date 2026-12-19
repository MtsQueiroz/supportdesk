import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Headset, Inbox, LoaderCircle } from 'lucide-react';
import type { Priority, Status } from '@/lib/contracts';
import { errorMessage } from '@/lib/api';
import { initials, priorityNames, statusNames } from '@/lib/presentation';

export function Brand() {
  return <span className="brand"><span className="brand-mark"><Headset size={19} aria-hidden /></span>SupportDesk</span>;
}

export function Avatar({ name, size = 'regular' }: { name: string; size?: 'small' | 'regular'; }) {
  return <span className={'avatar ' + size} aria-hidden>{initials(name)}</span>;
}

export function StatusBadge({ status }: { status: Status; }) {
  return <span className={'status-pill ' + status.toLowerCase()}><span aria-hidden />{statusNames[status]}</span>;
}

export function PriorityLabel({ priority }: { priority: Priority; }) {
  return <span className={'priority-label ' + priority.toLowerCase()}><span aria-hidden />{priorityNames[priority]}</span>;
}

export function Loading({ label = 'Loading…' }: { label?: string; }) {
  return <div className="loading" role="status"><LoaderCircle size={18} aria-hidden />{label}</div>;
}

export function Feedback({ message, tone }: { message: string; tone: 'error' | 'success'; }) {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle2;
  return <div className={'feedback ' + tone} role={tone === 'error' ? 'alert' : 'status'}><Icon size={18} aria-hidden />{message}</div>;
}

export function Failure({ error, retry }: { error: unknown; retry: () => void; }) {
  return (
    <div className="state-box">
      <Feedback message={errorMessage(error)} tone="error" />
      <button className="button secondary" onClick={retry}>Try again</button>
    </div>
  );
}

export function Empty({ title, description }: { title: string; description: string; }) {
  return <div className="state-box"><Inbox size={25} aria-hidden /><strong>{title}</strong><p>{description}</p></div>;
}

export function PageHeading({ title, description, children }: {
  title: string; description?: string; children?: ReactNode;
}) {
  return <header className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</header>;
}

export function Pagination({ page, limit, total, onChange }: {
  page: number; limit: number; total: number; onChange: (page: number) => void;
}) {
  const lastPage = Math.max(1, Math.ceil(total / limit));
  const range = total && page <= lastPage
    ? ((page - 1) * limit + 1) + '–' + Math.min(page * limit, total) + ' of ' + total
    : total + ' results';
  return (
    <nav className="pagination" aria-label="Results pages">
      <span>{range}</span>
      <div>
        <button className="button secondary small" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
        <button className="button secondary small" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>Next</button>
      </div>
    </nav>
  );
}
