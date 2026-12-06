// src/pages/coverage.jsx
//
// Deposit insurance (a bank, FDIC) or share insurance (a credit union,
// NCUSIF), per depositor, for the whole book.
//
// Computed here from every entity and every account (lib/coverage.js) until
// the core serves GET /deposit-insurance/coverage, which core/core-api.yaml
// declares under x-proposed-paths. The page is the shape that endpoint has to
// fill: one row per depositor, money kept in three piles that never mix —
// insured, uninsured, and not yet determined. A pile of "not determined" is
// the honest answer for a business with no independent-activity review or a
// trust with no beneficiaries, and the page shows it as its own figure rather
// than folding it into either of the other two.
import React, { useEffect, useMemo, useState } from 'react';
import { Info, Search } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { EntityLink, StatusChip, TabRow, TypeChip } from '../components/coverage/CoverageParts';
import { fetchDepositBook, formatCents, formatWhen } from '../lib/api';
import { coverageBook, STANDARD_MAX_CENTS, STATUS } from '../lib/coverage';
import { useCharter } from '../lib/context/CharterContext';

const PAGE = 100;

const FILTERS = [
  { id: 'over', label: 'Over the limit', test: (d) => d.uninsuredCents > 0 },
  { id: 'pending', label: 'Not determined', test: (d) => d.status !== 'determined' },
  { id: 'all', label: 'All depositors', test: () => true },
];

function Tile({ label, cents, note, tone = 'text-slate-900' }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1.5 text-2xl font-semibold tabular-nums ${tone}`}>{formatCents(cents)}</div>
      {note && <div className="mt-1 text-xs text-slate-500">{note}</div>}
    </div>
  );
}

export default function Coverage() {
  const { t } = useCharter();
  const ins = t.insurance;
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('over');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    let cancelled = false;
    fetchDepositBook()
      .then((b) => { if (!cancelled) setBook(b); })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, []);

  const computed = useMemo(() => (book ? coverageBook(book.entities, book.accounts) : null), [book]);

  const rows = useMemo(() => {
    if (!computed) return [];
    const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
    const needle = query.trim().toLowerCase();
    return computed.depositors
      .filter(f.test)
      .filter((d) => !needle
        || (d.entity.name ?? '').toLowerCase().includes(needle)
        || d.entity.id.toLowerCase().includes(needle))
      .sort((a, b) => (b.uninsuredCents - a.uninsuredCents) || (b.pendingCents - a.pendingCents) || (b.balanceCents - a.balanceCents));
  }, [computed, filter, query]);

  useEffect(() => { setShown(PAGE); }, [filter, query]);

  const totals = computed?.totals;
  const counts = useMemo(() => {
    if (!computed) return {};
    return Object.fromEntries(FILTERS.map((f) => [f.id, computed.depositors.filter(f.test).length]));
  }, [computed]);

  return (
    <MainLayout
      title={ins.Kind}
      subtitle={`${ins.insurer} coverage per depositor, ${formatCents(STANDARD_MAX_CENTS)} per ownership category`}
    >
      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3">
          <h3 className="font-medium text-red-800">Could not read the deposit book</h3>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      )}

      {!computed && !error && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-slate-500">
          Reading every entity and account…
        </div>
      )}

      {computed && book.truncated && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <h3 className="font-medium text-red-800">Coverage cannot be determined from a partial read</h3>
          <p className="mt-1 text-sm text-red-700">
            The core stopped returning accounts before the end of the book. Insurance adds up every
            account a depositor holds, so a missing account would change a depositor&rsquo;s insured
            and uninsured figures. Nothing is shown as determined until the whole book reads.
          </p>
        </div>
      )}

      {computed && !book.truncated && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Tile label={t.deposits} cents={totals.balanceCents}
              note={`${totals.depositors.toLocaleString()} depositors${totals.holderlessAccounts ? `; ${formatCents(totals.holderlessCents)} in ${totals.holderlessAccounts} accounts with no depositor, in none of the three figures` : ''}`} />
            <Tile label="Insured" cents={totals.insuredCents} tone="text-emerald-700"
              note="Determined rows only" />
            <Tile label="Uninsured" cents={totals.uninsuredCents} tone={totals.uninsuredCents ? 'text-rose-700' : 'text-slate-900'}
              note={`${totals.overLimitDepositors.toLocaleString()} depositors over the limit`} />
            <Tile label="Not determined" cents={totals.pendingCents} tone={totals.pendingCents ? 'text-amber-700' : 'text-slate-900'}
              note={`${totals.pendingDepositors.toLocaleString()} depositors need a review or a record`} />
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-sm text-slate-600 shadow-sm">
            <div className="flex items-start gap-2.5">
              <Info size={16} className="mt-0.5 shrink-0 text-slate-400" />
              <p>
                Computed in the browser from the core&rsquo;s accounts, read{' '}
                {formatWhen(book.readAt)}. Each depositor is capped on its own; balances are never
                pooled across entities. Businesses wait on an independent-activity review and trusts
                on their beneficiaries, neither of which the core records yet, so their money sits in
                &ldquo;Not determined&rdquo; instead of being guessed. The core endpoint that will
                replace this, <span className="font-mono text-xs">GET /deposit-insurance/coverage</span>,
                is proposed in the API spec.
                {totals.closedAccounts > 0 && (
                  <> {totals.closedAccounts.toLocaleString()} closed accounts are left out, as the Call Report leaves
                    them out{totals.closedWithBalance > 0 && <>; {totals.closedWithBalance.toLocaleString()} of them still
                    show a balance, {formatCents(totals.closedCents)} in all, which is not counted here</>}.</>
                )}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
              <TabRow
                label="Which depositors"
                tabs={FILTERS.map((f) => ({ id: f.id, label: f.label, count: (counts[f.id] ?? 0).toLocaleString() }))}
                value={filter}
                onChange={setFilter}
              />
              <label className="relative w-full sm:ml-auto sm:w-auto">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name or id"
                  aria-label="Filter depositors by name or id"
                  className="w-full rounded-md border border-slate-200 py-1.5 pl-8 pr-2 text-sm sm:w-56"
                />
              </label>
            </div>

            {rows.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No depositor matches.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Depositor</th>
                      <th className="px-4 py-2 font-medium">Type</th>
                      <th className="px-4 py-2 font-medium text-right">Accounts</th>
                      <th className="px-4 py-2 font-medium text-right">Balance</th>
                      <th className="px-4 py-2 font-medium text-right">Insured</th>
                      <th className="px-4 py-2 font-medium text-right">Uninsured</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.slice(0, shown).map((d) => (
                      <tr key={d.entity.id}>
                        <td className="max-w-xs px-4 py-2.5"><EntityLink entity={d.entity} /></td>
                        <td className="px-4 py-2.5"><TypeChip type={d.entity.type} /></td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{d.accountCount}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatCents(d.balanceCents)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {d.status === 'determined' ? formatCents(d.insuredCents) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className={`px-4 py-2.5 text-right tabular-nums ${d.uninsuredCents > 0 ? 'font-semibold text-rose-700' : ''}`}>
                          {d.status === 'determined' ? formatCents(d.uninsuredCents) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-4 py-2.5" title={STATUS[d.status]?.label}>
                          <StatusChip status={d.status} overLimit={d.uninsuredCents > 0} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > shown && (
                  <div className="border-t border-slate-100 p-3 text-center">
                    <button onClick={() => setShown((n) => n + PAGE)} className="text-sm font-medium text-accent hover:text-accent-deep">
                      Show {Math.min(PAGE, rows.length - shown)} more of {(rows.length - shown).toLocaleString()}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </MainLayout>
  );
}
