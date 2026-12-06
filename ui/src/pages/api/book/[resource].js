// Every row of one core list, in one response.
//
// The core serves at most 200 rows a page, and its cursor is the previous
// page's last created_at, so a full read is one request after another: about
// 30 for the accounts and as many for the entities. Walked from the browser,
// every step crosses the internet twice (browser to here, here to the core)
// and every page view pays the whole walk again; that made the dashboard,
// the Call Report and the insurance pages take 8-10 seconds to show anything.
//
// Here the walk runs once on the server, and the result is cached by the
// CDN: fresh for 30 seconds, then served (for up to a day) while a new walk
// runs in the background (stale-while-revalidate), so a page view almost
// never waits for one. The response says when it was read (`readAt`), and pages that call
// themselves live show that time. `?fresh=1` skips the cache, for a Refresh
// button that must not be answered from it.
//
// Read-only, and only the three list endpoints the browser may already page
// through the proxy (they are in the generated allowlist), with no query
// parameters: a filtered list is small and goes through the proxy.

import { CoreApiError, coreGet } from "../../../lib/coreApi";

const RESOURCES = new Set(["accounts", "entities", "transfers"]);
const PAGE = 200;
// A stop for a pagination bug, far above the book's size (about 6,000 rows).
const CAP = 50000;
// Core requests in flight at once: measured 2026-12-05, the core answers about
// five side by side in ~400 ms and queues the rest. And how many slices a
// busy range splits into.
const CONCURRENCY = 5;
const FAN = 4;
// The first cuts, back from the newest row: most of a book is recent.
const HOUR = 3600e3;
const FIRST_CUTS = [6, 24, 72, 168, 336, 720, 1440, 2880, 5760].map((h) => h * HOUR);

/** A few requests at a time, so the walk never floods the core. */
function limiter(n) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= n || !queue.length) return;
    active += 1;
    const { fn, resolve, reject } = queue.shift();
    fn().then(resolve, reject).finally(() => { active -= 1; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
}

const ms = (ts) => Date.parse(ts);

/**
 * Every row, read by time slices in parallel.
 *
 * The list is newest first and the cursor is a created_at: `after=T` returns
 * the rows created before T. So the rows created in [lo, hi) can be read on
 * their own, starting at after=hi and stopping at the first row before lo,
 * and different slices can be read at once. A slice that turns out to hold
 * more than a page is split into FAN smaller ones, so a burst of rows created
 * in the same minute (test runs make them) is read by several requests side
 * by side, not one page after another.
 *
 * Slices overlap by one millisecond at each cut, so a row created exactly at
 * a cut cannot fall between two of them; the overlap is removed by id.
 */
async function walk(resource) {
  const run = limiter(CONCURRENCY);
  const byId = new Map();
  let truncated = false;
  let requests = 0;

  const page = (afterMs) => run(() => {
    requests += 1;
    const params = new URLSearchParams({ limit: String(PAGE) });
    if (afterMs != null) params.set("after", new Date(afterMs).toISOString());
    return coreGet(resource, params);
  });

  // Read [lo, hi): hi null means "from the newest row".
  async function slice(lo, hi) {
    if (byId.size >= CAP || requests > CAP / 10) { truncated = true; return; }
    const body = await page(hi);
    const rows = body.data ?? [];
    for (const r of rows) {
      if (ms(r.created_at) >= lo) byId.set(r.id, r);
    }
    const last = rows.length ? ms(rows[rows.length - 1].created_at) : null;
    // Done: the core has no more rows, or this page already reached lo.
    if (!body.pagination?.has_more || last == null || last < lo) return;
    if (!Number.isFinite(last)) { truncated = true; return; }
    // More of this slice remains, in [lo, last]. Read it in FAN parts at once.
    const top = last + 1; // the one-millisecond overlap
    // The cursor is a timestamp with no tie-breaker: when a single millisecond
    // holds more rows than a page, asking again returns the same page. Say the
    // read is incomplete rather than loop on it.
    if (hi != null && top >= hi) { truncated = true; return; }
    if (top - lo <= FAN) return slice(lo, top);
    const step = (top - lo) / FAN;
    const cuts = Array.from({ length: FAN + 1 }, (_, k) => Math.round(lo + k * step));
    await Promise.all(cuts.slice(0, -1).map((c, k) => slice(c, k === FAN - 1 ? top : cuts[k + 1] + 1)));
  }

  // The newest page first; then the rest in slices reaching back from it,
  // narrow near the present and wider into the past, down to 1970.
  const first = await page(null);
  const rows = first.data ?? [];
  for (const r of rows) byId.set(r.id, r);
  const last = rows.length ? ms(rows[rows.length - 1].created_at) : null;
  if (first.pagination?.has_more && last != null) {
    if (!Number.isFinite(last)) truncated = true;
    else {
      const top = last + 1;
      const cuts = FIRST_CUTS.map((d) => top - d).filter((c) => c > 0);
      const bounds = [top, ...cuts, 0];
      await Promise.all(bounds.slice(0, -1).map((hi, k) => slice(bounds[k + 1], k === 0 ? hi : hi + 1)));
    }
  }
  // Newest first, as the core lists them.
  const data = [...byId.values()].sort((a, b) => ms(b.created_at) - ms(a.created_at));
  return { data, truncated, readAt: new Date().toISOString(), requests };
}

// A cold read is a few seconds; this leaves room if the core is slow.
export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ detail: "read-only" });
  }
  const { resource, fresh } = req.query;
  if (!RESOURCES.has(resource)) return res.status(404).json({ detail: `not a book list: ${resource}` });

  try {
    const body = await walk(resource);
    // An incomplete read is never cached: the next request tries again.
    if (fresh || body.truncated) {
      res.setHeader("Cache-Control", "no-store");
    } else {
      // The CDN keeps it (Vercel's own header, which browsers never see);
      // a browser always asks again, so it never shows its own old copy.
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Vercel-CDN-Cache-Control", "max-age=30, stale-while-revalidate=86400");
    }
    return res.status(200).json(body);
  } catch (e) {
    res.setHeader("Cache-Control", "no-store");
    if (e instanceof CoreApiError) return res.status(e.status).json(e.body ?? { detail: e.message });
    console.error("book read failed:", e);
    return res.status(502).json({ detail: "could not reach the core API" });
  }
}
