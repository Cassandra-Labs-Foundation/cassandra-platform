// src/pages/business.jsx
//
// Business banking: every entity that is not one person. Businesses, trusts
// and joint owners, with who owns them, what they hold, and where their
// deposit insurance stands.
//
// What is live: the entities and their type (GET /entities), their owners and
// ownership percentages (the entity's `owners`), and their accounts
// (GET /accounts). What is not: who may act for the entity — signers,
// authorized users, the controlling person, trustees. The core has no record
// of that yet; GET /entities/{id}/roles is declared under x-proposed-paths in
// core/core-api.yaml, and this page says so in the one place it would show,
// rather than filling the column with names nobody recorded.
import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Info, KeyRound, Search } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { EntityLink, StatusChip, TabRow, TypeChip } from '../components/coverage/CoverageParts';
import { fetchDepositBook, formatCents, formatWhen } from '../lib/api';
import { coverageForEntity, isHeld, summarizeDepositor } from '../lib/coverage';
import { useCharter } from '../lib/context/CharterContext';

const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'business', label: 'Businesses' },
  { id: 'trust', label: 'Trusts' },
  { id: 'joint', label: 'Joint' },
];
const NON_PERSON = new Set(['business', 'trust', 'joint']);
const PAGE = 100;

export default function BusinessBanking() {
  const { t } = useCharter();
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');
  const [type, setType] = useState('all');
  const [withAccounts, setWithAccounts] = useState(true);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    let cancelled = false;
    fetchDepositBook()
      .then((b) => { if (!cancelled) setBook(b); })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, []);

  const entities = useMemo(() => {
    if (!book) return [];
    const byEntity = new Map();
    for (const a of book.accounts) {
      // Closed accounts hold nothing; the Call Report and coverage leave them out too.
      if (!a.entity_id || !isHeld(a)) continue;
      if (!byEntity.has(a.entity_id)) byEntity.set(a.entity_id, []);
      byEntity.get(a.entity_id).push(a);
    }
    return book.entities
      .filter((e) => NON_PERSON.has(e.type))
      .map((e) => {
        const accounts = byEntity.get(e.id) ?? [];
        return { entity: e, accounts, coverage: summarizeDepositor(e, coverageForEntity(e, accounts)) };
      });
  }, [book]);

  const counts = useMemo(() => {
    const base = entities.filter((x) => !withAccounts || x.accounts.length);
    return Object.fromEntries(TYPES.map((ty) => [ty.id, base.filter((x) => ty.id === 'all' || x.entity.type === ty.id).length]));
  }, [entities, withAccounts]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entities
      .filter((x) => type === 'all' || x.entity.type === type)
      .filter((x) => !withAccounts || x.accounts.length)
      .filter((x) => !needle
        || (x.entity.name ?? '').toLowerCase().includes(needle)
        || x.entity.id.toLowerCase().includes(needle))
      .sort((a, b) => b.coverage.balanceCents - a.coverage.balanceCents);
  }, [entities, type, withAccounts, query]);

  useEffect(() => { setShown(PAGE); }, [type, withAccounts, query]);

  return (
    <MainLayout title="Business banking" subtitle={`Businesses, trusts and joint ${t.customers}: owners, accounts, ${t.insurance.kind}`}>
      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3">
          <h3 className="font-medium text-red-800">Could not read the entities</h3>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      )}
      {!book && !error && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-slate-500">Reading every entity and account…</div>
      )}

      {book?.truncated && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3">
          <h3 className="font-medium text-red-800">The read stopped before the end</h3>
          <p className="mt-1 text-sm text-red-700">
            The core did not return every entity and account, so this list, its counts and its balances are incomplete, and no entity's insurance is determined.
          </p>
        </div>
      )}

      {book && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-sm text-slate-600 shadow-sm">
              <div className="flex items-start gap-2.5">
                <Briefcase size={16} className="mt-0.5 shrink-0 text-slate-400" />
                <p>
                  <span className="font-medium text-slate-800">From the core:</span> each entity, its
                  type, how many owners are on file and what share of it they account for
                  (each owner by name on the entity's page), and every account it holds. Coverage is
                  computed per entity and never pooled across entities; a business stays
                  &ldquo;not determined&rdquo; until its independent-activity review is on record.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900 shadow-sm">
              <div className="flex items-start gap-2.5">
                <KeyRound size={16} className="mt-0.5 shrink-0 text-amber-600" />
                <p>
                  <span className="font-medium">Not in the core yet:</span> who may act for an entity —
                  signers, authorized users, the controlling person, trustees, beneficiaries. Proposed as{' '}
                  <span className="font-mono text-xs">GET/POST /entities/{'{id}'}/roles</span>. Until it
                  exists, each entity page shows the empty roster and what it will hold.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
              <TabRow
                label="Entity type"
                tabs={TYPES.map((ty) => ({ id: ty.id, label: ty.label, count: counts[ty.id] ?? 0 }))}
                value={type}
                onChange={setType}
              />
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={withAccounts} onChange={(e) => setWithAccounts(e.target.checked)} />
                With open accounts only
              </label>
              <label className="relative w-full sm:ml-auto sm:w-auto">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name or id"
                  aria-label="Filter entities by name or id"
                  className="w-full rounded-md border border-slate-200 py-1.5 pl-8 pr-2 text-sm sm:w-56"
                />
              </label>
            </div>

            {rows.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No entity matches.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Entity</th>
                      <th className="px-4 py-2 font-medium">Type</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                      <th className="px-4 py-2 font-medium">Owners on file</th>
                      <th className="px-4 py-2 font-medium">Who can act</th>
                      <th className="px-4 py-2 font-medium text-right">Open accounts</th>
                      <th className="px-4 py-2 font-medium text-right">Balance</th>
                      <th className="px-4 py-2 font-medium">{t.insurance.Kind}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.slice(0, shown).map(({ entity, accounts, coverage }) => {
                      const owners = Array.isArray(entity.owners) ? entity.owners : [];
                      const pct = owners.reduce((s, o) => s + (Number(o.percent) || 0), 0);
                      return (
                        <tr key={entity.id}>
                          <td className="max-w-xs px-4 py-2.5"><EntityLink entity={entity} /></td>
                          <td className="px-4 py-2.5"><TypeChip type={entity.type} /></td>
                          <td className="px-4 py-2.5 text-slate-600">{entity.status}</td>
                          <td className="px-4 py-2.5">
                            {owners.length === 0 ? <span className="text-slate-400">None</span> : (
                              <span>{owners.length} <span className="text-slate-500">· {pct}% accounted for</span></span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-400">Not recorded</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{accounts.length}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatCents(coverage.balanceCents)}</td>
                          <td className="px-4 py-2.5">
                            {book.truncated ? <span className="text-slate-400">Not determined: partial read</span>
                              : accounts.length ? <StatusChip status={coverage.status} overLimit={coverage.uninsuredCents > 0} />
                              : <span className="text-slate-400">No open accounts</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {rows.length > shown && (
                  <div className="border-t border-slate-100 p-3 text-center">
                    <button onClick={() => setShown((n) => n + PAGE)} className="text-sm font-medium text-accent hover:text-accent-deep">
                      Show {Math.min(PAGE, rows.length - shown)} more of {rows.length - shown}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Info size={12} /> Read-only, as of {formatWhen(book.readAt)}. Ownership percentages are as the core holds them; a
            beneficial-ownership certification below 100% is normal (only owners of 25% or more are named).
          </p>
        </div>
      )}
    </MainLayout>
  );
}
