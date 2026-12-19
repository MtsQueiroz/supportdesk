'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Send } from 'lucide-react';
import { Feedback, PageHeading } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { categories, priorities } from '@/lib/contracts';
import type { TicketRow } from '@/lib/contracts';
import { categoryNames, priorityNames } from '@/lib/presentation';

export default function NewTicketPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const input = Object.fromEntries(new FormData(event.currentTarget));
      const ticket = await api<TicketRow>('/tickets', { method: 'POST', body: JSON.stringify(input) });
      router.replace('/tickets/' + ticket.id + '?created=1');
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="back-link" href="/tickets"><ArrowLeft size={16} aria-hidden />Back to tickets</Link>
      <PageHeading title="New ticket" description="Describe the issue so the support team can investigate." />
      <form className="panel form-stack ticket-form" onSubmit={submit}>
        {error && <Feedback tone="error" message={error} />}
        <label>Title<input name="title" required minLength={5} maxLength={140} placeholder="Summarize the issue" /></label>
        <div className="form-grid">
          <label>Category<select name="category" required defaultValue="">
            <option value="" disabled>Select a category</option>
            {categories.map((category) => <option key={category} value={category}>{categoryNames[category]}</option>)}
          </select></label>
          <label>Priority<select name="priority" defaultValue="MEDIUM">
            {priorities.map((priority) => <option key={priority} value={priority}>{priorityNames[priority]}</option>)}
          </select></label>
        </div>
        <label>Description<textarea name="description" required minLength={10} maxLength={8000} rows={7}
          placeholder="What happened? Include the steps to reproduce the issue and relevant details." /></label>
        <div className="form-actions">
          <Link className="button secondary" href="/tickets">Cancel</Link>
          <button type="submit" className="button primary" disabled={busy}>
            <Send size={16} aria-hidden />{busy ? 'Creating…' : 'Create ticket'}
          </button>
        </div>
      </form>
    </>
  );
}
