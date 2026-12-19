import { CircleCheck, CircleDot, Clock3, MessagesSquare } from 'lucide-react';
import type { Dashboard, Status } from '@/lib/contracts';
import { priorities } from '@/lib/contracts';
import { statusNames, weekday } from '@/lib/presentation';
import { PriorityLabel } from './ui';

const metrics = [
  { status: 'OPEN', icon: CircleDot, color: 'blue' },
  { status: 'IN_PROGRESS', icon: Clock3, color: 'teal' },
  { status: 'WAITING', icon: MessagesSquare, color: 'amber' },
  { status: 'RESOLVED', icon: CircleCheck, color: 'green' },
] as const;

export function DashboardMetrics({ status }: { status: Record<Status, number>; }) {
  return (
    <dl className="metric-grid">
      {metrics.map(({ status: key, icon: Icon, color }) => (
        <div className="panel metric-card" key={key}>
          <dt>{statusNames[key]}</dt><dd>{status[key].toLocaleString('en')}</dd>
          <span className={'metric-icon ' + color}><Icon size={19} aria-hidden /></span>
        </div>
      ))}
    </dl>
  );
}

export function DashboardCharts({ daily, priority, averageResolutionHours }: Pick<Dashboard, 'daily' | 'priority' | 'averageResolutionHours'>) {
  const maxDaily = Math.max(1, ...daily.map(({ total }) => total));
  const totalPriority = priorities.reduce((sum, key) => sum + priority[key], 0);
  const average = averageResolutionHours === null ? 'No resolved tickets'
    : averageResolutionHours < 1 ? Math.round(averageResolutionHours * 60) + ' min'
      : averageResolutionHours.toFixed(1) + ' h';

  return (
    <div className="dashboard-charts">
      <section className="panel chart-panel" aria-labelledby="daily-heading">
        <div className="panel-heading">
          <div><h2 id="daily-heading">Ticket volume</h2><p>New tickets over the last 7 days</p></div>
        </div>
        <ul className="bars">
          {daily.map(({ day, total }) => (
            <li className="bar" key={day}>
              <div className="bar-track">
                <span className="bar-filler" style={{ flexGrow: total / maxDaily }} aria-hidden />
                <span className="bar-number" title={day}>{total}</span>
              </div>
              <time dateTime={day} title={day}>{weekday(day)}</time>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel chart-panel" aria-labelledby="priority-heading">
        <div className="panel-heading">
          <div><h2 id="priority-heading">Active by priority</h2><p>All unresolved tickets in scope</p></div>
        </div>
        <ul className="priority-bars">
          {[...priorities].reverse().map((key) => (
            <li key={key}>
              <PriorityLabel priority={key} />
              <span className="priority-track" aria-hidden><span className={key.toLowerCase()} style={{ width: (priority[key] / (totalPriority || 1)) * 100 + '%' }} /></span>
              <strong>{priority[key]}</strong>
            </li>
          ))}
        </ul>
        <dl className="resolution"><dt>Average time to resolve</dt><dd>{average}</dd></dl>
      </section>
    </div>
  );
}
