// src/lib/context/SessionContext.jsx
import React, { createContext, useContext, useEffect, useState } from 'react';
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
  useEffect(() => {
    let cancelled = false;
    // A page reached without a session (browser Back after signing out serves
    // the page from history, past the middleware) goes to sign-in, not an
    // empty shell.
    const toLogin = () => {
      if (window.location.pathname === '/login') return;
      window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`);
    };
    const onShow = (e) => { if (e.persisted) window.location.reload(); };
    window.addEventListener('pageshow', onShow);
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => {
        if (r.status === 401) { toLogin(); return null; }
        return r.ok ? r.json() : null;
      })
      .then((me) => {
        if (cancelled || !me) return;
        setUser({ name: me.name, role: me.seatLabel, org: me.org, email: me.email, seat: me.seat, can: me.can ?? [] });
        setDirectory(me.directory ?? []);
      })
      .catch(() => {});
    return () => { cancelled = true; window.removeEventListener('pageshow', onShow); };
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
    signOut: async () => {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      window.location.replace('/login');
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
      {children}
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