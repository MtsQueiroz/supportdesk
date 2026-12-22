'use client';

import type { ReactNode } from 'react';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, LayoutDashboard, LogOut, Ticket, Users } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { roleNames } from '@/lib/presentation';
import { Session, useAccount } from './session';
import { Avatar, Brand, Feedback } from './ui';

const workspaceLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tickets', label: 'Tickets', icon: Ticket },
  { href: '/users', label: 'Users', icon: Users },
];

function Workspace({ children }: { children: ReactNode; }) {
  const account = useAccount();
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const links = workspaceLinks.filter((link) => link.href !== '/users' || account.role === 'ADMIN');

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await api('/auth/logout', { method: 'POST' });
      router.replace('/login');
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <div className="workspace">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar">
        <Link className="sidebar-brand" href="/dashboard" aria-label="SupportDesk dashboard"><Brand /></Link>
        <nav className="side-nav" aria-label="Workspace">
          <span className="nav-label">Workspace</span>
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link key={href} href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
                <Icon size={17} aria-hidden />{label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile"><Avatar name={account.name} /><span><strong>{account.name}</strong><small>{roleNames[account.role]}</small></span></div>
          <button className="icon-button" type="button" onClick={signOut} disabled={busy} aria-label="Sign out" title="Sign out"><LogOut size={18} aria-hidden /></button>
        </div>
      </aside>
      <div className="workspace-content">
        <header className="top-bar">
          <span>Support workspace</span><ChevronRight size={14} aria-hidden />
          <strong>{links.find(({ href }) => pathname === href || pathname.startsWith(href + '/'))?.label ?? 'Workspace'}</strong>
        </header>
        <main id="main" tabIndex={-1} className="main-content">
          {error && <Feedback tone="error" message={error} />}
          {account.demoExpiresAt && <p className="muted">This demo session is temporary. Use fictional data only.</p>}
          {children}
        </main>
      </div>
    </div>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode; }) {
  return <Session><Workspace>{children}</Workspace></Session>;
}
