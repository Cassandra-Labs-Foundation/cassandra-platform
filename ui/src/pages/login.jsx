// Staff sign-in. Every other page needs a session (src/middleware.js).
import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { buttonClass } from '../components/ui/Console';

/** Only a path on this site: never send a signed-in person to another host. */
function safeNext(next) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.detail || `Sign-in failed (${res.status})`);
      // A full load, so every page starts from the new session.
      window.location.href = safeNext(router.query.next);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-4 text-ink">
      <Head><title>Sign in · Cassandra</title></Head>
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-line bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink" aria-hidden="true">
            <span className="block h-3.5 w-3.5 rounded-full border-[3px] border-white border-r-accent" />
          </span>
          <span className="text-lg font-bold tracking-tight">Cassandra</span>
        </div>
        <h1 className="text-xl font-semibold">Staff sign-in</h1>
        <p className="mt-1 text-sm text-ink-muted">Sign in with your staff account to see records and act on them.</p>

        <label className="mt-5 block text-sm font-medium" htmlFor="email">Email</label>
        <input
          id="email" type="email" autoComplete="username" required value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="password">Password</label>
        <input
          id="password" type="password" autoComplete="current-password" required value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
        />
        {error && <p className="mt-3 text-sm text-rose-700" role="alert">{error}</p>}
        <button type="submit" disabled={busy} className={`${buttonClass.primary} mt-5 w-full`}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="mt-4 text-xs text-ink-soft">Demo core · synthetic data</p>
      </form>
    </div>
  );
}
