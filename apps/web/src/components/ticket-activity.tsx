'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Send } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import type { Activity, ActivityPage, Status } from '@/lib/contracts';
import { dateTime, statusNames } from '@/lib/presentation';
import { useResource } from '@/lib/use-resource';
import { Avatar, Failure, Feedback, Loading } from './ui';

function eventDescription(event: Activity) {
  switch (event.kind) {
    case 'CREATED': return 'opened this ticket';
    case 'STATUS_CHANGED': return 'changed the status from ' + statusNames[event.fromValue as Status] + ' to ' + statusNames[event.toValue as Status];
    case 'ASSIGNMENT_CHANGED': return event.toValue ? 'assigned this ticket to ' + event.toValue : 'removed the assignment';
    case 'COMMENT': return 'added a comment';
  }
}

export function TicketActivity({ path, refreshVersion, canComment, onPosted }: {
  path: string; refreshVersion: number; canComment: boolean; onPosted: () => void;
}) {
  const { data, error, loading, reload } = useResource<ActivityPage>(path + '/activity', refreshVersion);
  const [olderPages, setOlderPages] = useState<(ActivityPage & { firstPage: ActivityPage })>();
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [posting, setPosting] = useState(false);
  const [comment, setComment] = useState('');
  const [feedback, setFeedback] = useState<{ message: string; tone: 'success' | 'error'; }>();
  const older = olderPages?.firstPage === data ? olderPages : undefined;
  const nextBefore = older ? older.nextBefore : data?.nextBefore;
  const events = [...(data?.items ?? []), ...(older?.items ?? [])];

  async function loadOlder() {
    if (!data || !nextBefore) return;
    setLoadingOlder(true);
    setFeedback(undefined);
    try {
      const result = await api<ActivityPage>(path + '/activity?before=' + nextBefore);
      setOlderPages({
        firstPage: data,
        items: [...(older?.items ?? []), ...result.items],
        nextBefore: result.nextBefore,
      });
    } catch (cause) {
      setFeedback({ tone: 'error', message: errorMessage(cause) });
    } finally {
      setLoadingOlder(false);
    }
  }

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPosting(true);
    setFeedback(undefined);
    try {
      await api(path + '/comments', { method: 'POST', body: JSON.stringify({ body: comment }) });
      setComment('');
      setFeedback({ tone: 'success', message: 'Comment posted.' });
      reload();
      onPosted();
    } catch (cause) {
      setFeedback({ tone: 'error', message: errorMessage(cause) });
    } finally {
      setPosting(false);
    }
  }

  return (
    <section className="panel detail-panel" aria-labelledby="activity-heading">
      <h2 id="activity-heading">Activity</h2>
      {feedback && <Feedback {...feedback} />}
      {canComment && <form className="form-stack comment-form" onSubmit={postComment}>
        <label>Comment<textarea value={comment} onChange={(event) => setComment(event.target.value)}
          placeholder="Write an update for everyone on this ticket" rows={3} required maxLength={4000}
          disabled={posting} /></label>
        <button className="button primary small" disabled={posting || !comment.trim()}>
          <Send size={15} aria-hidden />{posting ? 'Posting…' : 'Post comment'}
        </button>
      </form>}
      {error ? <Failure error={error} retry={reload} /> : !data ? <Loading label="Loading activity…" /> : (
        <>
          <ol className="activity-list">
            {events.map((event) => <li key={event.id}>
              <Avatar name={event.actor.name} size="small" />
              <div><p><strong>{event.actor.name}</strong> {eventDescription(event)}</p>
                <time dateTime={event.createdAt}>{dateTime(event.createdAt)}</time>
                {event.body && <div className="activity-comment preserve-text">{event.body}</div>}
              </div>
            </li>)}
          </ol>
          {nextBefore && <button className="button secondary small" onClick={loadOlder}
            disabled={loading || loadingOlder || posting}>
            {loadingOlder ? 'Loading…' : 'Load earlier activity'}
          </button>}
        </>
      )}
    </section>
  );
}
