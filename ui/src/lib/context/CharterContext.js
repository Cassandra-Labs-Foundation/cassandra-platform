// src/lib/context/CharterContext.js
//
// Which charter the console is speaking for. See lib/charter.js for why the
// setting lives in the browser for now.
//
// The first render always uses the deployment default, so server and client
// render the same HTML; a stored choice or `?charter=` is applied after mount.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { CHARTER_IDS, DEFAULT_CHARTER, STORAGE_KEY, charterFor, institutionFor, productLabel } from '../charter';

const CharterContext = createContext(null);

export function CharterProvider({ children }) {
  const router = useRouter();
  const [charterId, setCharterId] = useState(DEFAULT_CHARTER);

  // A stored choice, then a `?charter=` link, which also becomes the stored
  // choice so the setting survives navigation.
  useEffect(() => {
    let next = null;
    try {
      next = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage blocked: stay on the deployment default.
    }
    const fromQuery = router.isReady ? router.query.charter : undefined;
    if (typeof fromQuery === 'string' && CHARTER_IDS.includes(fromQuery)) {
      next = fromQuery;
      try {
        window.localStorage.setItem(STORAGE_KEY, fromQuery);
      } catch {
        // ignore
      }
    }
    if (next && CHARTER_IDS.includes(next)) setCharterId(next);
  }, [router.isReady, router.query.charter]);

  const chooseCharter = useCallback((id) => {
    if (!CHARTER_IDS.includes(id)) return;
    setCharterId(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo(() => {
    const charter = charterFor(charterId);
    return {
      charterId,
      charter,
      t: charter, // terms: t.customer, t.Customers, t.customerServices…
      institution: institutionFor(charter),
      productLabel: (accountType) => productLabel(charter, accountType),
      chooseCharter,
      isDefault: charterId === DEFAULT_CHARTER,
    };
  }, [charterId, chooseCharter]);

  return <CharterContext.Provider value={value}>{children}</CharterContext.Provider>;
}

export function useCharter() {
  const ctx = useContext(CharterContext);
  if (!ctx) throw new Error('useCharter must be used within a CharterProvider');
  return ctx;
}
