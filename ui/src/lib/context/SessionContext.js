// src/lib/context/SessionContext.jsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { initialTellerDrawer } from '../mock';

// Create the context
const SessionContext = createContext(null);

// Provider component that wraps your app and makes session available to any child component
export function SessionProvider({ children }) {
  // The signed-in staff person, from /api/auth/me (the middleware has already
  // sent anyone without a session to /login). This used to be a fixed
  // "Sarah Thompson, Teller" on every page, which told nobody who was looking.
  // `directory` maps core token ids to people, so a record can name who
  // recommended or decided.
  const [user, setUser] = useState({ name: '', role: '', seat: null, can: [], loading: true });
  const [directory, setDirectory] = useState([]);
  // Nothing protected renders until the session is confirmed: browser Back
  // after sign-out can serve a page from history past the middleware, and the
  // shell must not flash before the redirect to sign-in.
  const [check, setCheck] = useState('checking'); // checking | ok | error
  const [signOutError, setSignOutError] = useState('');
  const router = useRouter();
  const open = router.pathname === '/login';
  useEffect(() => {
    let cancelled = false;
    // A page reached without a session (browser Back after signing out serves
    // the page from history, past the middleware) goes to sign-in, not an
    // empty shell.
    const toLogin = () => {
      if (window.location.pathname === '/login') return;
      window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`);
    };
    // A page restored whole from the back-forward cache is hidden at once, then
    // reloaded, so its old content is never shown.
    const onShow = (e) => {
      if (!e.persisted) return;
      document.documentElement.style.visibility = 'hidden';
      window.location.reload();
    };
    const onHide = () => { document.documentElement.style.visibility = 'hidden'; };
    window.addEventListener('pageshow', onShow);
    // Hidden on the way out too, so a cached copy is stored blank.
    window.addEventListener('pagehide', onHide);
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => {
        if (r.status === 401) { toLogin(); return null; }
        if (!r.ok) throw new Error(`status ${r.status}`);
        return r.json();
      })
      .then((me) => {
        if (cancelled || !me) return;
        setCheck('ok');
        setUser({ name: me.name, role: me.seatLabel, org: me.org, email: me.email, seat: me.seat, can: me.can ?? [], guest: !!me.guest });
        setDirectory(me.directory ?? []);
      })
      .catch(() => { if (!cancelled) setCheck('error'); });
    return () => { cancelled = true; window.removeEventListener('pageshow', onShow); window.removeEventListener('pagehide', onHide); };
  }, []);

  // Teller drawer state
  const [tellerDrawer, setTellerDrawer] = useState(initialTellerDrawer);

  // App-wide notifications
  // Starts EMPTY. This used to be seeded with an invented "System maintenance
  // scheduled for May 5, 2025" notice — a date already fourteen months past,
  // which put a permanent unread dot on the bell for an event that never
  // existed. Notifications now only appear when something adds one, so the
  // dot means what it says.
  const [notifications, setNotifications] = useState([]);

  // Active module tracking
  const [activeModule, setActiveModule] = useState('home');

  // Session value to be provided to consumers
  const value = {
    // User context
    user,
    setUser,
    directory,
    /** The person behind a core token id, or null. */
    whoIs: (tokenId) => directory.find((d) => d.token_id === tokenId) ?? null,
    can: (action) => (user.can ?? []).includes(action),
    // Only leaves once the server has cleared the session; otherwise says so
    // and keeps the person here to retry, instead of silently staying signed in.
    signOut: async () => {
      setSignOutError('');
      const ok = await fetch('/api/auth/logout', { method: 'POST' }).then((r) => r.ok, () => false);
      if (ok) window.location.replace('/login');
      else setSignOutError('Sign out failed, so you are still signed in. Check your connection and try again.');
    },
    
    // Teller drawer context
    tellerDrawer,
    setTellerDrawer,
    
    // Notifications context
    notifications,
    setNotifications,
    
    // Navigation context
    activeModule,
    setActiveModule,
    
    // Helper functions
    addNotification: (notification) => {
      setNotifications(prev => [
        ...prev, 
        { 
          id: Date.now(), 
          read: false,
          date: new Date().toISOString(),
          ...notification
        }
      ]);
    },
    markNotificationRead: (id) => {
      setNotifications(prev => 
        prev.map(note => 
          note.id === id ? { ...note, read: true } : note
        )
      );
    },
    clearNotifications: () => setNotifications([])
  };

  return (
    <SessionContext.Provider value={value}>
      {signOutError && (
        <div className="fixed top-3 left-1/2 z-50 -translate-x-1/2 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 shadow" role="alert">
          {signOutError}{' '}
          <button type="button" className="ml-2 underline" onClick={() => value.signOut()}>Try again</button>
          <button type="button" className="ml-2 underline" onClick={() => setSignOutError('')}>Dismiss</button>
        </div>
      )}
      {open || check === 'ok' ? children : check === 'error' ? (
        <p className="p-8 text-sm text-slate-700" role="alert">
          Could not check your sign-in. <a href="" className="underline">Reload the page</a> to try again.
        </p>
      ) : (
        <p className="p-8 text-sm text-slate-500" role="status">Checking your sign-in…</p>
      )}
    </SessionContext.Provider>
  );
}

// Custom hook to use the session context
export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}