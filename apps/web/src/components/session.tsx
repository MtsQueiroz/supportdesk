'use client';

import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api';
import type { Account } from '@/lib/contracts';
import { useResource } from '@/lib/use-resource';
import { Failure, Loading } from './ui';

const SessionContext = createContext<Account | null>(null);

export function useAccount() {
  const account = useContext(SessionContext);
  if (!account) throw new Error('Missing account context.');
  return account;
}

export function Session({ children }: { children: ReactNode; }) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);
  const { data, loading, error, reload } = useResource<Account>('/auth/me');
  const unauthorized = error instanceof ApiError && error.status === 401;

  useEffect(() => {
    const expire = () => setExpired(true);
    window.addEventListener('supportdesk:session-expired', expire);
    return () => window.removeEventListener('supportdesk:session-expired', expire);
  }, []);
  useEffect(() => {
    if (expired || unauthorized) router.replace('/login');
  }, [expired, unauthorized, router]);

  if (error && !unauthorized) return <main className="center-screen"><Failure error={error} retry={reload} /></main>;
  if (expired || unauthorized || (loading && !data)) {
    return <main className="center-screen"><Loading label="Checking your session…" /></main>;
  }
  return data ? <SessionContext.Provider value={data}>{children}</SessionContext.Provider> : null;
}
