'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Brand, Feedback } from './ui';

export function AuthForm({ mode }: { mode: 'login' | 'register'; }) {
  const router = useRouter();
  const registering = mode === 'register';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api('/auth/' + mode, { method: 'POST', body: JSON.stringify(fields) });
      router.replace('/dashboard');
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <div className="auth-content">
        <Brand />
        <section className="panel auth-card">
          <h1>{registering ? 'Create an account' : 'Sign in'}</h1>
          <p className="muted">{registering ? 'Open support tickets and follow their progress.' : 'Access your support workspace.'}</p>
          <form className="form-stack" method="post" onSubmit={submit}>
            {error && <Feedback tone="error" message={error} />}
            {registering && <label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>}
            <label>Email address<input name="email" type="email" maxLength={254} autoComplete="email" required /></label>
            <div className="form-field">
              <label htmlFor="password">Password</label>
              <div className="password-field">
                <input id="password" name="password" type={visible ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'} required
                  minLength={registering ? 12 : undefined} maxLength={128}
                  aria-describedby={registering ? 'password-hint' : undefined} />
                <button className="icon-button" type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                  aria-controls="password" onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
                </button>
              </div>
              {registering && <small id="password-hint">Use at least 12 characters.</small>}
            </div>
            <button className="button primary" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}<ArrowRight size={17} aria-hidden />
            </button>
          </form>
        </section>
        <p className="auth-switch">
          {registering ? 'Already have an account?' : 'Need an account?'}{' '}
          <Link href={registering ? '/login' : '/register'}>{registering ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </div>
    </main>
  );
}
