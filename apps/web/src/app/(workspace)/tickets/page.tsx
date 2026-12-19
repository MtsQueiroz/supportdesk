'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Search } from 'lucide-react';
import { useAccount } from '@/components/session';
import { NewTicketLink, TicketTable } from '@/components/ticket-table';
import { Failure, Loading, PageHeading, Pagination } from '@/components/ui';
import { categories, priorities, statuses } from '@/lib/contracts';
import type { Page, TicketRow } from '@/lib/contracts';
import { categoryNames, priorityNames, statusNames } from '@/lib/presentation';
import { useResource } from '@/lib/use-resource';

const initialFilters = { search: '', status: '', priority: '', category: '', assignment: '', sort: 'updated' };
type FilterKey = keyof typeof initialFilters;

export default function TicketsPage() {
  const { role } = useAccount();
  const [filters, setFilters] = useState(initialFilters);
  const [draftSearch, setDraftSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ page: String(page), limit: '12' });
  Object.entries(filters).forEach(([key, value]) => {
    if (typeof value === 'string' && value) query.set(key, value);
  });
  const { data, error, reload } = useResource<Page<TicketRow>>('/tickets?' + query);

  function updateFilter(key: FilterKey, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateFilter('search', draftSearch.trim());
  }

  function reset() {
    setDraftSearch('');
    setFilters(initialFilters);
    setPage(1);
  }

  return (
    <>
      <PageHeading title={role === 'CUSTOMER' ? 'My tickets' : 'Tickets'}
        description={role === 'CUSTOMER' ? 'Find and follow your support requests.' : 'Search and triage support requests.'}>
        <NewTicketLink />
      </PageHeading>
      <section className="panel" aria-label="Ticket list">
        <div className="filters">
          <form className="inline-search" onSubmit={search}>
            <Search size={18} aria-hidden />
            <input aria-label="Search tickets" placeholder="Search by title, description, or ticket ID" value={draftSearch}
              onChange={(event) => setDraftSearch(event.target.value)} maxLength={120} />
            <button type="submit" className="button secondary small">Search</button>
          </form>
          <div className="filter-row">
            <label>Status<select value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((status) => <option value={status} key={status}>{statusNames[status]}</option>)}
            </select></label>
            <label>Priority<select value={filters.priority} onChange={(event) => updateFilter('priority', event.target.value)}>
              <option value="">All priorities</option>
              {priorities.map((priority) => <option value={priority} key={priority}>{priorityNames[priority]}</option>)}
            </select></label>
            <label>Category<select value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
              <option value="">All categories</option>
              {categories.map((category) => <option value={category} key={category}>{categoryNames[category]}</option>)}
            </select></label>
            {role !== 'CUSTOMER' && <label>Assignment<select value={filters.assignment}
              onChange={(event) => updateFilter('assignment', event.target.value)}>
              <option value="">All assignments</option>
              {role === 'AGENT' && <option value="mine">Assigned to me</option>}
              <option value="unassigned">Unassigned</option>
            </select></label>}
            <label>Sort by<select value={filters.sort} onChange={(event) => updateFilter('sort', event.target.value)}>
              <option value="updated">Last updated</option><option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option><option value="priority">Highest priority</option>
            </select></label>
            <button className="button secondary clear-filters" onClick={reset} disabled={
              !draftSearch && Object.entries(filters).every(([key, value]) => value === initialFilters[key as FilterKey])
            }>Clear filters</button>
          </div>
        </div>
        {error ? <Failure error={error} retry={reload} /> : !data ? <Loading label="Loading tickets…" /> : (
          <>
            <TicketTable tickets={data.items} />
            <Pagination page={data.page} limit={data.limit} total={data.total} onChange={setPage} />
          </>
        )}
      </section>
    </>
  );
}
