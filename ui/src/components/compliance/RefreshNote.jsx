// Says when the monitoring figures on screen were read, and that newer ones
// are on the way while a kept copy is shown (see lib/useDashboard).
import React from "react";

export function fmtClock(at) {
  if (!at) return "earlier";
  return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function RefreshNote({ refreshing, shownAt }) {
  if (!refreshing) return null;
  return (
    <span role="status" className="inline-flex items-center gap-2 text-ink-muted">
      <span aria-hidden="true" className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
      Showing figures from {fmtClock(shownAt)}, updating…
    </span>
  );
}
