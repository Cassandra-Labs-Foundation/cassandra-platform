// src/pages/business.jsx
//
// Business banking: every customer that is not one person — businesses,
// trusts and joint customers — with its status, what it holds, what needs a
// person, and the way into its record.
//
// What is live: the entities and their type and status (GET /entities), every
// account (GET /accounts), and each listed customer's verification history
// (GET /entities/{id}/verifications, read for the rows on screen). What is
// not: who may act for the customer. The core has no record of signers or
// authorized users yet (GET /entities/{id}/roles is only proposed in
// core/core-api.yaml), so every row says the authority data is unavailable
// rather than leaving the question blank.
//
// Names repeat in the demo data, so every row keeps its reference beside the
// name, and both the name and the button open that exact record by id.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { TabRow } from '../components/coverage/CoverageParts';
import { Banner, LoadingPanel, Panel, Pill, buttonClass } from '../components/ui/Console';
import { fetchDepositBook, fetchVerificationSummary, formatCents, formatWhen } from '../lib/api';
import { coverageForEntity, isHeld, summarizeDepositor } from '../lib/coverage';
import { attentionFor, shortRef, statusLabel, statusTone, TYPE_LABEL, heldAccountsPhrase } from '../lib/attention';
import { useCharter } from '../lib/context/CharterContext';

const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'business', label: 'Businesses' },
  { id: 'trust', label: 'Trusts' },
  { id: 'joint', label: 'Joint' },
];
const NON_PERSON = new Set(['business', 'trust', 'joint']);
const PAGE = 50;
const VERIFY_CONCURRENCY = 6;

export default function BusinessBanking() {
  const { t } = useCharter();
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');
  const [type, setType] = useState('all');
  const [withAccounts, setWithAccounts] = useState(true);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [kyc, setKyc] = useState({});
  const requested = useRef(new Set());
  const kycRef = useRef(kyc);
  kycRef.current = kyc;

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
    const needle = query.trim().toLowerCase().replace(/^ent_/, '');
    return entities
      .filter((x) => type === 'all' || x.entity.type === type)
      .filter((x) => !withAccounts || x.accounts.length)
      .filter((x) => !needle
        || (x.entity.name ?? '').toLowerCase().includes(needle)
        || x.entity.id.toLowerCase().includes(needle))
      .sort((a, b) => b.coverage.balanceCents - a.coverage.balanceCents);
  }, [entities, type, withAccounts, query]);

  useEffect(() => { setShown(PAGE); }, [type, withAccounts, query]);

  // The book comes from a cache that can be a few minutes old, so a business
  // opened minutes ago may not be in it. When a search finds nothing, read the
  // book fresh once for that search before saying there is no match.
  const [checkedFresh, setCheckedFresh] = useState('');
  const [checking, setChecking] = useState(false);
  const [freshError, setFreshError] = useState('');
  const needle = query.trim().toLowerCase();
  // Each new attempt gets its own fresh read: clearing the box forgets the last one.
  useEffect(() => { if (!needle) setCheckedFresh(''); }, [needle]);
  useEffect(() => {
    if (!book || !needle || rows.length || checking || checkedFresh === needle) return;
    const timer = setTimeout(() => {
      setChecking(true);
      setCheckedFresh(needle);
      fetchDepositBook({ fresh: true })
        .then((b) => { setBook(b); setFreshError(''); })
        .catch((e) => setFreshError(e?.message || 'could not read the latest records'))
        .finally(() => setChecking(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [book, needle, rows.length, checking, checkedFresh]);

  // Verification is one request per customer, so it is read only for the rows
  // on screen, a few at a time.
  const visible = rows.slice(0, shown);
  const visibleKey = visible.map((x) => x.entity.id).join(',');
  useEffect(() => {
    const todo = visible.map((x) => x.entity.id).filter((id) => !requested.current.has(id));
    if (!todo.length) return;
    todo.forEach((id) => requested.current.add(id));
    let cancelled = false;
    let next = 0;
    const worker = async () => {
      while (!cancelled && next < todo.length) {
        const id = todo[next++];
        const summary = await fetchVerificationSummary(id);
        if (!cancelled) setKyc((m) => ({ ...m, [id]: summary }));
      }
    };
    Promise.all(Array.from({ length: Math.min(VERIFY_CONCURRENCY, todo.length) }, worker));
    // A row left unread when the page changes is read again next time it shows.
    return () => {
      cancelled = true;
      todo.forEach((id) => { if (!(id in kycRef.current)) requested.current.delete(id); });
    };
  }, [visibleKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const attention = (x) => attentionFor({
    entity: x.entity,
    kyc: kyc[x.entity.id],
    coverageStatus: book?.truncated ? null : x.coverage.status,
    insuranceKind: t.insurance.kind,
  });

  return (
    <MainLayout
      eyebrow="Operations / Businesses"
      title="Business banking"
      subtitle={`Find a business, see what needs review and open its ${t.customer} record.`}
    >
      {error && (
        <Banner tone="bad" title={`Could not read the ${t.customer} records`}>{error}</Banner>
      )}
      {!book && !error && <LoadingPanel>Reading every {t.customer} and account…</LoadingPanel>}

      {book?.truncated && (
        <Banner tone="bad" title="The read stopped before the end" className="mb-5">
          Not every {t.customer} and account came back, so this list, its counts and its balances are incomplete,
          and no {t.customer}&rsquo;s coverage is determined.
        </Banner>
      )}

      {book && (
        <div className="space-y-4">
          <Panel>
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
              <TabRow
                label={`${t.Customer} type`}
                tabs={TYPES.map((ty) => ({ id: ty.id, label: ty.label, count: counts[ty.id] ?? 0 }))}
                value={type}
                onChange={setType}
              />
              <label className="relative w-full sm:ml-auto sm:w-64">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name or reference"
                  aria-label="Find a business by name or reference"
                  className="w-full rounded-lg border border-line bg-white py-2 pl-8 pr-2 text-sm placeholder:text-ink-soft"
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-ink-muted">
                <input type="checkbox" checked={withAccounts} onChange={(e) => setWithAccounts(e.target.checked)} className="h-4 w-4 accent-[#1f5eff]" />
                Held accounts only
              </label>
            </div>

            {rows.length === 0 && (checking || (needle && checkedFresh !== needle)) ? (
              <div className="px-5 py-8 text-center text-sm text-ink-muted" role="status">
                Checking the latest records…
              </div>
            ) : rows.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-ink-muted">
                {freshError && needle ? (
                  <>
                    <p className="font-medium text-ink">No match in the records loaded earlier.</p>
                    <p className="mt-1 text-rose-700" role="alert">Could not check the latest records ({freshError}), so a {t.customer} added in the last few minutes may be missing.</p>
                  </>
                ) : (
                  <p className="font-medium text-ink">{book.truncated ? `No match in the ${t.customers} that were read.` : `No ${t.customer} matches.`}</p>
                )}
                <p className="mt-1">
                  {query ? 'Check the name or reference, ' : ''}
                  {withAccounts ? `or include ${t.customers} with no held accounts.` : 'or choose another type.'}
                </p>
              </div>
            ) : (
              <>
                {/* Wide screens: a table. */}
                <div className="hidden md:block">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-ink-muted">
                      <tr className="border-b border-line">
                        <th scope="col" className="px-5 py-2.5 font-medium">Business</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{t.Customer} status</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Held accounts</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Needs attention</th>
                        <th scope="col" className="px-5 py-2.5"><span className="sr-only">Open</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {visible.map((x) => (
                        <tr key={x.entity.id} className="align-top">
                          <td className="max-w-xs px-5 py-3.5"><NameCell entity={x.entity} /></td>
                          <td className="px-4 py-3.5"><Pill tone={statusTone(x.entity.status)}>{statusLabel(x.entity.status)}</Pill></td>
                          <td className="px-4 py-3.5"><BalanceCell accounts={x.accounts} cents={x.coverage.balanceCents} /></td>
                          <td className="px-4 py-3.5"><AttentionLines items={attention(x)} /></td>
                          <td className="px-5 py-3.5 text-right">
                            <Link href={`/members/${x.entity.id}`} className={buttonClass.primary} aria-label={`Open ${t.customer} ${x.entity.name ?? ''} ${shortRef(x.entity.id)}`}>
                              Open {t.customer}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Phones and narrow tablets: one card per customer. */}
                <ul className="divide-y divide-line md:hidden">
                  {visible.map((x) => (
                    <li key={x.entity.id} className="space-y-3 px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <NameCell entity={x.entity} />
                        <Pill tone={statusTone(x.entity.status)}>{statusLabel(x.entity.status)}</Pill>
                      </div>
                      <BalanceCell accounts={x.accounts} cents={x.coverage.balanceCents} />
                      <AttentionLines items={attention(x)} />
                      <Link href={`/members/${x.entity.id}`} className={`${buttonClass.primary} w-full`}>Open {t.customer}</Link>
                    </li>
                  ))}
                </ul>

                {rows.length > shown && (
                  <div className="border-t border-line p-3 text-center">
                    <button onClick={() => setShown((n) => n + PAGE)} className="text-sm font-medium text-accent hover:text-accent-deep">
                      Show {Math.min(PAGE, rows.length - shown)} more of {rows.length - shown}
                    </button>
                  </div>
                )}
              </>
            )}
            <div className="border-t border-line px-5 py-2.5 text-xs text-ink-muted">
              {book.truncated ? 'At least ' : ''}{rows.length.toLocaleString()} matching {rows.length === 1 ? 'record' : 'records'}{freshError && needle ? ' in the copy read earlier (the latest records could not be checked)' : ''} · synthetic demo records · read {formatWhen(book.readAt)}
            </div>
          </Panel>
        </div>
      )}
    </MainLayout>
  );
}

function NameCell({ entity }) {
  return (
    <div className="min-w-0">
      <Link href={`/members/${entity.id}`} className="font-semibold text-accent hover:text-accent-deep hover:underline">
        {entity.name || 'Unnamed'}
      </Link>
      <div className="mt-0.5 text-xs text-ink-muted">
        {TYPE_LABEL[entity.type] ?? 'Type not on file'} · Ref. <span className="font-mono">{shortRef(entity.id)}</span>
      </div>
    </div>
  );
}

function BalanceCell({ accounts, cents }) {
  if (!accounts.length) return <span className="text-sm text-ink-soft">No held accounts</span>;
  return (
    <div>
      <div className="font-semibold tabular-nums text-ink">{formatCents(cents)}</div>
      <div className="text-xs text-ink-muted">Across {heldAccountsPhrase(accounts).label}</div>
    </div>
  );
}

function AttentionLines({ items }) {
  if (!items.length) return <span className="text-sm text-ink-soft">Nothing flagged</span>;
  return (
    <ul className="space-y-0.5 text-sm">
      {items.map((it) => (
        <li key={it.id} className={`flex gap-1.5 ${it.pending ? 'text-ink-soft' : 'text-ink'}`}>
          <span aria-hidden="true" className={it.pending ? 'text-ink-soft' : 'text-amber-600'}>•</span>
          {it.short}
        </li>
      ))}
    </ul>
  );
}
