'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import { roles } from '@/lib/contracts';
import type { Account, Role } from '@/lib/contracts';
import { roleNames } from '@/lib/presentation';
import { Avatar } from './ui';

export function UserRow({ user, ownAccount, onSaved, onError }: {
  user: Account; ownAccount: boolean; onSaved: () => void; onError: (message: string) => void;
}) {
  const [role, setRole] = useState(user.role);
  const [active, setActive] = useState(user.active);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const changes: Partial<Pick<Account, 'role' | 'active'>> = {};
    if (user.role !== role) changes.role = role;
    if (user.active !== active) changes.active = active;
    if (changes.role === undefined && changes.active === undefined) return;

    setBusy(true);
    try {
      await api('/users/' + user.id, { method: 'PATCH', body: JSON.stringify(changes) });
      onSaved();
    } catch (cause) {
      onError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="user-row">
      <div className="person-inline">
        <Avatar name={user.name} /><span><strong>{user.name}{ownAccount ? ' (you)' : ''}</strong><small>{user.email}</small></span>
      </div>
      {ownAccount ? <span className="muted">{roleNames[user.role]} · {user.active ? 'Active' : 'Disabled'}</span> : (
        <form className="user-actions" onSubmit={save}>
          <label className="sr-only" htmlFor={'role-' + user.id}>Role for {user.name}</label>
          <select id={'role-' + user.id} value={role} onChange={(event) => setRole(event.target.value as Role)} disabled={busy}>
            {roles.map((key) => <option key={key} value={key}>{roleNames[key]}</option>)}
          </select>
          <label className="sr-only" htmlFor={'active-' + user.id}>Account status for {user.name}</label>
          <select id={'active-' + user.id} value={active ? 'active' : 'disabled'}
            onChange={(event) => setActive(event.target.value === 'active')} disabled={busy}>
            <option value="active">Active</option><option value="disabled">Disabled</option>
          </select>
          <button className="button secondary small" disabled={busy || (user.role === role && user.active === active)}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </form>
      )}
    </li>
  );
}
