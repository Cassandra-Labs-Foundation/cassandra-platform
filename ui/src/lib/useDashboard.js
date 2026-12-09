// Loads everything the compliance monitoring pages render: the control
// catalogue (manifest), the heartbeat, and the live aggregates — then builds
// the shared model. Both the overview and the policy page use it.
//
// `provenance` filters only the live aggregates (`data`); it re-loads all three
// because that is what the standalone dashboard does when the evidence-origin
// chip changes, and the model must be rebuilt against the matching heartbeat.
//
// The core takes about a second to answer each of these, so the last result is
// kept: in memory for moves inside the console (overview -> policy -> back),
// and the heartbeat and aggregates in sessionStorage for a reload. A page with
// a kept result shows it at once and refreshes it behind (`refreshing`); only
// a first visit waits on the core.
import { useEffect, useState } from "react";
import { fetchDashboardManifest, fetchDashboardHeartbeat, fetchDashboardData } from "./api";
import { buildModel } from "./dashboardModel";

let manifestCache = null;
const modelCache = new Map(); // provenance -> { model, at }
const STORE_KEY = (p) => `cassandra.dashboard.v1.${p}`;

function stored(provenance) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY(provenance));
    if (!raw) return null;
    const { hb, d, at } = JSON.parse(raw);
    return { model: buildModel(hb, d, null), at };
  } catch {
    return null;
  }
}

function store(provenance, hb, d, at) {
  try {
    window.sessionStorage.setItem(STORE_KEY(provenance), JSON.stringify({ hb, d, at }));
  } catch {
    // Full or unavailable: the in-memory copy still serves moves in the console.
  }
}

function kept(provenance) {
  if (!modelCache.has(provenance)) {
    const s = stored(provenance);
    if (s) modelCache.set(provenance, s);
  }
  return modelCache.get(provenance) || null;
}

export function useDashboard(provenance = "all") {
  const [manifest, setManifest] = useState(manifestCache);
  // Only the in-memory copy here: it is empty on a full page load, so the first
  // render matches the server's; the stored copy is picked up in the effect.
  const [entry, setEntry] = useState(() => modelCache.get(provenance) || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const k = kept(provenance);
    setEntry(k);
    if (manifestCache) setManifest(manifestCache);
    setLoading(true);
    (async () => {
      try {
        const [m, hb, d] = await Promise.all([
          manifestCache ? Promise.resolve(manifestCache) : fetchDashboardManifest(),
          fetchDashboardHeartbeat({ slim: false }),
          fetchDashboardData(provenance),
        ]);
        if (cancelled) return;
        manifestCache = m;
        const at = Date.now();
        const built = buildModel(hb, d, modelCache.get(provenance)?.model || null);
        const next = { model: built, at };
        modelCache.set(provenance, next);
        store(provenance, hb, d, at);
        setManifest(m);
        setEntry(next);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [provenance]);

  const model = entry?.model || null;
  return {
    manifest,
    model,
    // `loading` stays true only while there is nothing to show.
    loading: loading && !(model && manifest),
    refreshing: loading && !!(model && manifest),
    shownAt: entry?.at || null,
    error,
  };
}
