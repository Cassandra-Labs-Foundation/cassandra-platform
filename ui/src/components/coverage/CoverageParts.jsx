// src/components/coverage/CoverageParts.jsx
//
// Pieces shared by /coverage, /business and the entity page. The numbers come
// from lib/coverage.js; this file only decides how a determined row and an
// undetermined one look different. Status is always a word, never colour
// alone.
import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, CircleHelp, Umbrella } from 'lucide-react';
import { formatCents } from '../../lib/api';
import { CATEGORY_LABEL, STATUS, STANDARD_MAX_CENTS } from '../../lib/coverage';
import { useCharter } from '../../lib/context/CharterContext';

const TONE = {
  ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-800 ring-amber-200',
  bad: 'bg-rose-50 text-rose-800 ring-rose-200',
  muted: 'bg-slate-100 text-slate-600 ring-slate-200',
};
const TONE_ICON = { ok: CheckCircle2, warn: AlertTriangle, bad: AlertTriangle, muted: CircleHelp };

export function StatusChip({ status, overLimit = false }) {
  const s = STATUS[status] ?? { label: status, tone: 'muted' };
  const tone = status === 'determined' && overLimit ? 'bad' : s.tone;
  const label = status === 'determined' && overLimit ? 'Over the limit' : s.label;
  const Icon = TONE_ICON[tone];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE[tone]}`}>
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}

export function TypeChip({ type }) {
  return (
    <span className="inline-flex rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium capitalize text-slate-600">
      {type ?? 'no type'}
    </span>
  );
}

/** An entity's name and a short id, linked to its page. Test data repeats names, so the id stays visible. */
export function EntityLink({ entity }) {
  const short = entity.id?.replace(/^ent_/, '').slice(0, 8);
  return (
    <Link href={`/members/${entity.id}`} className="group block min-w-0">
      <span className="block truncate font-medium text-accent group-hover:text-accent-deep">
        {entity.name || (entity.missing ? 'Entity not found' : 'Unnamed')}
      </span>
      <span className="block font-mono text-[11px] text-slate-400">{short}</span>
    </Link>
  );
}

/**
 * One depositor's coverage, one row per ownership category: the card on the
 * entity page. An undetermined row shows the most it could be insured for,
 * labelled as that, and the reason it is not settled.
 */
export function CoverageCard({ summary, entityType }) {
  const { t } = useCharter();
  const ins = t.insurance;
  return (
    <div className="min-w-0 rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-5 pb-3">
        <div className="min-w-0">
          <h2 className="flex items-center text-base font-semibold text-ink">
            <Umbrella size={18} className="mr-2 text-slate-400" />
            {ins.Kind}
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-slate-500">
            {ins.insurer} {ins.kind} is per depositor and ownership category, across every account
            this {entityType === 'person' ? 'person' : 'entity'} holds here, to {formatCents(STANDARD_MAX_CENTS)} each.
            It never pools with anyone else&rsquo;s. Closed accounts are left out.
          </p>
        </div>
        {summary?.status && !summary.error && <StatusChip status={summary.status} overLimit={summary.uninsuredCents > 0} />}
      </div>

      {summary?.error ? (
        <p className="px-6 pb-6 text-sm text-rose-700">
          Could not read this {entityType === 'person' ? 'person' : 'entity'}&rsquo;s accounts ({summary.error}), so
          coverage is unknown. It is not zero.
        </p>
      ) : !summary || summary.rows.length === 0 ? (
        <p className="px-6 pb-6 text-sm text-slate-500">No open accounts, so nothing to insure.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr className="border-y border-line">
                <th className="px-6 py-2 font-medium">Ownership category</th>
                <th className="px-6 py-2 font-medium text-right">Accounts</th>
                <th className="px-6 py-2 font-medium text-right">Balance</th>
                <th className="px-6 py-2 font-medium text-right">Limit</th>
                <th className="px-6 py-2 font-medium text-right">Insured</th>
                <th className="px-6 py-2 font-medium text-right">Uninsured</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.rows.map((r) => (
                <React.Fragment key={r.category}>
                  <tr>
                    <td className="px-6 pt-3">
                      <div className="font-medium text-slate-800">{CATEGORY_LABEL[r.category]}</div>
                    </td>
                    <td className="px-6 pt-3 text-right tabular-nums">{r.accounts.length}</td>
                    <td className="px-6 pt-3 text-right tabular-nums">{formatCents(r.balanceCents)}</td>
                    <td className="px-6 pt-3 text-right tabular-nums">
                      {r.limitCents == null ? <span className="text-slate-400">—</span> : formatCents(r.limitCents)}
                    </td>
                    <td className="px-6 pt-3 text-right tabular-nums">
                      {r.status === 'determined' ? formatCents(r.insuredCents) : (
                        <span className="text-slate-500">
                          {r.upToCents == null ? 'Not determined' : `Up to ${formatCents(r.upToCents)}`}
                        </span>
                      )}
                    </td>
                    <td className={`px-6 pt-3 text-right tabular-nums ${r.uninsuredCents > 0 ? 'font-semibold text-rose-700' : ''}`}>
                      {r.status === 'determined' ? formatCents(r.uninsuredCents) : <span className="text-slate-400">—</span>}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={6} className="px-6 pb-3 pt-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <StatusChip status={r.status} overLimit={r.uninsuredCents > 0} />
                        <span>{r.reason}</span>
                      </div>
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * A row of tabs with the keyboard behaviour tabs promise: one tab stop, arrow
 * keys (and Home/End) move and select.
 */
export function TabRow({ label, tabs, value, onChange }) {
  const refs = React.useRef({});
  const move = (e) => {
    // With nothing in this row selected, move from the tab that has focus.
    const sel = tabs.findIndex((t) => t.id === value);
    const i = sel >= 0 ? sel : Math.max(0, tabs.findIndex((t) => refs.current[t.id] === document.activeElement));
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = tabs.length - 1;
    if (n == null) return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[tabs[n].id]?.focus();
  };
  return (
    <div className="flex max-w-full flex-wrap gap-1" role="tablist" aria-label={label} onKeyDown={move}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => { refs.current[t.id] = el; }}
          role="tab"
          aria-selected={value === t.id}
          tabIndex={value === t.id || (i === 0 && !tabs.some((x) => x.id === value)) ? 0 : -1}
          onClick={() => onChange(t.id)}
          className={`min-h-9 rounded-lg px-3 py-1.5 text-sm font-medium ${value === t.id ? 'bg-[#edf3ff] text-ink' : 'text-ink-muted hover:bg-canvas hover:text-ink'}`}
        >
          {t.label}{t.count != null && <span className={`ml-1 tabular-nums ${value === t.id ? 'text-ink-muted' : 'text-ink-soft'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
