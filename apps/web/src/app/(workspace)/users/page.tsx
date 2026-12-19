'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { useAccount } from '@/components/session';
import { Empty, Failure, Feedback, Loading, PageHeading, Pagination } from '@/components/ui';
import { UserRow } from '@/components/user-row';
import { roles } from '@/lib/contracts';
import type { Account, Page } from '@/lib/contracts';
import { roleNames } from '@/lib/presentation';
import { useResource } from '@/lib/use-resource';

export default function UsersPage() {
  const account = useAccount();
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ message: string; tone: 'error' | 'success'; }>();
  const query = new URLSearchParams({ page: String(page), limit: '12' });
  if (search) query.set('search', search);
  if (role) query.set('role', role);
  const { data, error, reload } = useResource<Page<Account>>(account.role === 'ADMIN' ? '/users?' + query : null);

  if (account.role !== 'ADMIN') return (
    <div className="state-box"><h1>Access restricted</h1>
      <p>Only administrators can manage users.</p><Link className="button secondary" href="/dashboard">Go to dashboard</Link>
    </div>
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(draftSearch.trim());
    setFeedback(undefined);
    setPage(1);
  }

  return (
    <>
      <PageHeading title="Users" description="Manage workspace roles and account access." />
      {feedback && <Feedback {...feedback} />}
      <section className="panel" aria-label="User directory">
        <div className="filters user-filters">
          <form className="inline-search" onSubmit={submit}>
            <Search size={18} aria-hidden />
            <input aria-label="Search users" placeholder="Search by name or email" value={draftSearch}
              onChange={(event) => setDraftSearch(event.target.value)} maxLength={100} />
            <button className="button secondary small" type="submit">Search</button>
          </form>
          <label>Role<select value={role} onChange={(event) => {
            setRole(event.target.value);
            setFeedback(undefined);
            setPage(1);
          }}>
            <option value="">All roles</option>
            {roles.map((key) => <option key={key} value={key}>{roleNames[key]}</option>)}
          </select></label>
        </div>
        {error ? <Failure error={error} retry={reload} /> : !data ? <Loading label="Loading users…" /> : (
          <>
            {data.items.length ? <ul className="user-list">{data.items.map((user) => (
              <UserRow key={user.id + user.role + user.active} user={user} ownAccount={user.id === account.id}
                onSaved={() => {
                  setFeedback({ tone: 'success', message: 'User access updated.' });
                  reload();
                }}
                onError={(message) => setFeedback({ tone: 'error', message })} />
            ))}</ul> : <Empty title="No users found" description="Try another search or role." />}
            <Pagination page={data.page} total={data.total} limit={data.limit} onChange={setPage} />
          </>
        )}
      </section>
    </>
  );
}
