'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Person, TicketDetail } from '@/lib/contracts';
import { statusNames } from '@/lib/presentation';
import { useResource } from '@/lib/use-resource';
import { Feedback, Loading } from './ui';

export function TicketControls({ ticket, path, refresh, refreshing }: {
  ticket: TicketDetail; path: string; refresh: () => void; refreshing: boolean;
}) {
  const [pending, setPending] = useState<'assignment' | 'status' | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; tone: 'success' | 'error'; }>();
  const agents = useResource<Person[]>(ticket.actions.canAssign ? '/users/agents' : null);
  const currentAssignee = ticket.assignee;
  const unavailable = currentAssignee && !agents.data?.some(({ id }) => id === currentAssignee.id);

  async function update(event: FormEvent<HTMLFormElement>, action: 'assignment' | 'status') {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = form.get(action);
    if (value === null) return;
    const input = action === 'assignment' ? { assigneeId: value || null } : { status: value };

    setPending(action);
    setFeedback(undefined);
    try {
      await api(path + '/' + action, { method: 'PATCH', body: JSON.stringify(input) });
      setFeedback({ message: action === 'assignment' ? 'Assignment updated.' : 'Status updated.', tone: 'success' });
      refresh();
    } catch (error) {
      setFeedback({ message: errorMessage(error), tone: 'error' });
    } finally {
      setPending(null);
    }
  }

  if (!ticket.actions.canAssign && !ticket.actions.statuses.length) return null;
  return (
    <section className="panel detail-panel" aria-labelledby="manage-heading">
      <h2 id="manage-heading">Manage ticket</h2>
      <div className="form-stack">
        {feedback && <Feedback {...feedback} />}
        {ticket.actions.statuses.length > 0 && (
          <form className="form-stack compact-form" key={ticket.status} onSubmit={(event) => update(event, 'status')}>
            <label>Status<select name="status" defaultValue="" required>
              <option value="" disabled>Select a new status</option>
              {ticket.actions.statuses.map((status) => <option value={status} key={status}>{statusNames[status]}</option>)}
            </select></label>
            <button className="button secondary small" disabled={!!pending || refreshing}>
              {pending === 'status' ? 'Saving…' : 'Update status'}
            </button>
          </form>
        )}
        {ticket.actions.canAssign && (
          agents.error ? <div className="form-stack compact-form">
            <Feedback message={errorMessage(agents.error)} tone="error" />
            <button className="button secondary small" onClick={agents.reload}>Retry agent list</button>
          </div> : !agents.data ? <Loading label="Loading agents…" /> : (
            <form className="form-stack compact-form" key={currentAssignee?.id ?? 'unassigned'} onSubmit={(event) => update(event, 'assignment')}>
              <label>Assignee<select name="assignment" defaultValue={currentAssignee?.id ?? ''}>
                <option value="">Unassigned</option>
                {unavailable && currentAssignee && <option value={currentAssignee.id} disabled>{currentAssignee.name} (unavailable)</option>}
                {agents.data.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
              </select></label>
              <button className="button secondary small" disabled={!!pending || refreshing}>
                {pending === 'assignment' ? 'Saving…' : 'Save assignment'}
              </button>
            </form>
          )
        )}
      </div>
    </section>
  );
}
