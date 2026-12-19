'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DashboardCharts, DashboardMetrics } from '@/components/dashboard-charts';
import { useAccount } from '@/components/session';
import { NewTicketLink, TicketTable } from '@/components/ticket-table';
import { Failure, Loading, PageHeading } from '@/components/ui';
import type { Dashboard } from '@/lib/contracts';
import { useResource } from '@/lib/use-resource';

export default function DashboardPage() {
  const account = useAccount();
  const { data, error, reload } = useResource<Dashboard>('/dashboard');
  const description = account.role === 'CUSTOMER'
    ? 'Track the status and activity of your support requests.'
    : 'Track ticket volume, priorities, and resolution across the support queue.';

  return (
    <>
      <PageHeading title="Dashboard" description={description}><NewTicketLink /></PageHeading>
      {error ? <Failure error={error} retry={reload} /> : !data ? <Loading label="Loading dashboard…" /> : (
        <>
          <DashboardMetrics status={data.status} />
          <DashboardCharts daily={data.daily} priority={data.priority} averageResolutionHours={data.averageResolutionHours} />
          <section className="panel" aria-labelledby="recent-heading">
            <div className="panel-heading"><h2 id="recent-heading">Recent tickets</h2>
              <Link className="button secondary small" href="/tickets">View all <ArrowRight size={15} aria-hidden /></Link>
            </div>
            <TicketTable tickets={data.recent} compact />
          </section>
        </>
      )}
    </>
  );
}
