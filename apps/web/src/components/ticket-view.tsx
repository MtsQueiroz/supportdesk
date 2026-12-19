'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { TicketDetail } from '@/lib/contracts';
import { categoryNames, dateTime, reference } from '@/lib/presentation';
import { useResource } from '@/lib/use-resource';
import { TicketActivity } from './ticket-activity';
import { TicketControls } from './ticket-controls';
import { Failure, Feedback, Loading, PageHeading, PriorityLabel, StatusBadge } from './ui';

export function TicketView({ id, created }: { id: number; created: boolean; }) {
  const path = '/tickets/' + id;
  const { data, error, loading, reload } = useResource<TicketDetail>(path);
  const [revision, setRevision] = useState(0);

  function refresh() {
    reload();
    setRevision((value) => value + 1);
  }

  return (
    <>
      <Link className="back-link" href="/tickets"><ArrowLeft size={16} aria-hidden />Back to tickets</Link>
      {error ? <Failure error={error} retry={reload} /> : !data ? <Loading label="Loading ticket…" /> : (
        <>
          <PageHeading title={data.title} description={reference(data.id) + ' · ' + categoryNames[data.category]}>
            <StatusBadge status={data.status} />
          </PageHeading>
          {created && <Feedback tone="success" message="Ticket created successfully." />}
          <div className="ticket-detail-grid">
            <div className="detail-main">
              <section className="panel detail-panel" aria-labelledby="description-heading">
                <h2 id="description-heading">Description</h2><p className="preserve-text">{data.description}</p>
              </section>
              <TicketActivity key={path} path={path} refreshVersion={revision}
                canComment={data.actions.canComment} onPosted={reload} />
            </div>
            <aside className="detail-aside">
              <section className="panel detail-panel" aria-labelledby="details-heading">
                <h2 id="details-heading">Ticket details</h2>
                <dl className="detail-properties">
                  <div><dt>Requester</dt><dd>{data.requester.name}</dd></div>
                  <div><dt>Assignee</dt><dd>{data.assignee?.name ?? 'Unassigned'}</dd></div>
                  <div><dt>Priority</dt><dd><PriorityLabel priority={data.priority} /></dd></div>
                  <div><dt>Created</dt><dd><time dateTime={data.createdAt}>{dateTime(data.createdAt)}</time></dd></div>
                  <div><dt>Updated</dt><dd><time dateTime={data.updatedAt}>{dateTime(data.updatedAt)}</time></dd></div>
                  {data.resolvedAt && <div><dt>Resolved</dt><dd><time dateTime={data.resolvedAt}>{dateTime(data.resolvedAt)}</time></dd></div>}
                </dl>
              </section>
              <TicketControls ticket={data} path={path} refresh={refresh} refreshing={loading} />
            </aside>
          </div>
        </>
      )}
    </>
  );
}
