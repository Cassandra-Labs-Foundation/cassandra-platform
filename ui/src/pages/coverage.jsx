// src/pages/coverage.jsx
//
// Deposit insurance (a bank, FDIC) or share insurance (a credit union,
// NCUSIF), per depositor, for the whole book.
//
// Computed here from every entity and every account (lib/coverage.js) until
// the core serves GET /deposit-insurance/coverage, which core/core-api.yaml
// declares under x-proposed-paths. Money is kept in three piles that never
// mix: insured, uninsured, and not yet determined. "Not determined" is the
// honest answer for a business with no independent-activity review or a trust
// with no beneficiaries; it is its own figure, never folded into zero.
//
// Because the figures are worked out in the browser, every one of them is
// labelled an estimate, and the page says what it could not count (closed
// accounts that still hold money, accounts with no depositor) before anyone
// reads the totals. ?review=<entity id> opens one depositor's working.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Search, X } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { StatusChip, TabRow } from '../components/coverage/CoverageParts';
import { AttentionList, Banner, LoadingPanel, Panel, Pill, StatTile, buttonClass } from '../components/ui/Console';
import { fetchDepositBook, formatCents, formatWhen } from '../lib/api';
import { CATEGORY_LABEL, coverageBook, STANDARD_MAX_CENTS, STATUS } from '../lib/coverage';
import { shortRef, TYPE_LABEL, heldAccountsPhrase } from '../lib/attention';
import { useCharter } from '../lib/context/CharterContext';

const PAGE = 100;

const FILTERS = [
  { id: 'review', label: 'Review needed', test: (d) => d.status !== 'determined' },
  { id: 'over', label: 'Over the limit', test: (d) => d.uninsuredCents > 0 },
  { id: 'all', label: 'All depositors', test: () => true },
];

const typeLabel = (type) => TYPE_LABEL[type] ?? 'Type not on file';

/** What is missing for an undetermined depositor, in one sentence. */
function missingLine(d) {
  const open = d.rows.filter((r) => r.status !== 'determined');
  if (open.length === 0) return null;
  const what = [...new Set(open.map((r) => STATUS[r.status]?.label ?? r.status))].join('; ');
  return `Missing: ${what.charAt(0).toLowerCase()}${what.slice(1)}. Insured and uninsured amounts stay undetermined until it is on file.`;
}

function DepositorCell({ d, onReview }) {
  const name = d.entity.name || 'Name not on file';
  return (
    <div className="min-w-0">
      <button type="button" onClick={onReview} className="text-left font-semibold text-accent hover:text-accent-deep hover:underline">
        {name}
      </button>
      <div className="mt-0.5 text-xs text-ink-muted">
        {typeLabel(d.entity.type)} · Ref. <span className="font-mono">{shortRef(d.entity.id)}</span>
      </div>
    </div>
  );
}

const Money = ({ d, field }) => (d.status === 'determined'
  ? <span className={field === 'uninsuredCents' && d[field] > 0 ? 'font-semibold text-rose-700' : ''}>{formatCents(d[field])}</span>
  : <span className="text-ink-soft">Not determined</span>);

/** One depositor's working: each ownership category, what is settled and what is not. */
function ReviewPanel({ d, readAt, onClose }) {
  const { t } = useCharter();
  const missing = missingLine(d);
  return (
    <Panel
      id="depositor-review"
      title={d.entity.name || 'Name not on file'}
      meta={<>{typeLabel(d.entity.type)} · Ref. <span className="font-mono">{shortRef(d.entity.id)}</span> · {heldAccountsPhrase(d.rows.flatMap((r) => r.accounts)).label}</>}
      action={(
        <>
          {!d.entity.missing && (
            <Link href={`/members/${d.entity.id}`} className={buttonClass.secondary}>Open {t.customer} record</Link>
          )}
          <button type="button" onClick={onClose} className={buttonClass.secondary} aria-label="Close depositor review">
            <X size={15} aria-hidden="true" /> Close
          </button>
        </>
      )}
    >
      <div className="grid gap-3 border-b border-line p-5 sm:grid-cols-3">
        <StatTile size="sm" label="Balance in scope" value={formatCents(d.balanceCents)} note="Every account except closed ones" />
        <StatTile size="sm" label="Estimated insured" value={d.status === 'determined' ? formatCents(d.insuredCents) : 'Not determined'}
          tone={d.status === 'determined' ? 'good' : 'muted'} note="Prototype estimate" />
        <StatTile size="sm" label="Estimated uninsured" value={d.status === 'determined' ? formatCents(d.uninsuredCents) : 'Not determined'}
          tone={d.status !== 'determined' ? 'muted' : d.uninsuredCents > 0 ? 'bad' : 'default'} note="Prototype estimate" />
      </div>
      {missing && <Banner tone="warn" className="mx-5 mt-5" title="Coverage not determined">{missing}</Banner>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-2.5 font-medium">Ownership category</th>
              <th className="px-5 py-2.5 text-right font-medium">Accounts</th>
              <th className="px-5 py-2.5 text-right font-medium">Balance</th>
              <th className="px-5 py-2.5 text-right font-medium">Limit</th>
              <th className="px-5 py-2.5 text-right font-medium">Estimated insured</th>
              <th className="px-5 py-2.5 text-right font-medium">Estimated uninsured</th>
            </tr>
          </thead>
          <tbody>
            {d.rows.map((r) => (
              <React.Fragment key={r.category}>
                <tr>
                  <td className="px-5 pt-3 font-medium text-ink">{CATEGORY_LABEL[r.category]}</td>
                  <td className="px-5 pt-3 text-right tabular-nums">{r.accounts.length}</td>
                  <td className="px-5 pt-3 text-right tabular-nums">{formatCents(r.balanceCents)}</td>
                  <td className="px-5 pt-3 text-right tabular-nums">{r.limitCents == null ? <span className="text-ink-soft">Not determined</span> : formatCents(r.limitCents)}</td>
                  <td className="px-5 pt-3 text-right tabular-nums">
                    {r.status === 'determined' ? formatCents(r.insuredCents)
                      : <span className="text-ink-soft">{r.upToCents == null ? 'Not determined' : `Not determined (at most ${formatCents(r.upToCents)})`}</span>}
                  </td>
                  <td className={`px-5 pt-3 text-right tabular-nums ${r.status === 'determined' && r.uninsuredCents > 0 ? 'font-semibold text-rose-700' : ''}`}>
                    {r.status === 'determined' ? formatCents(r.uninsuredCents) : <span className="text-ink-soft">Not determined</span>}
                  </td>
                </tr>
                <tr className="border-b border-line">
                  <td colSpan={6} className="px-5 pb-3 pt-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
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
      <p className="px-5 py-4 text-xs text-ink-muted">
        Review record, reviewer and review date: not held in this console. This page does not record a
        decision or move funds. Figures read {formatWhen(readAt)}; {t.insurance.insurer} limits apply per
        depositor and ownership category, {formatCents(STANDARD_MAX_CENTS)} each.
      </p>
    </Panel>
  );
}

export default function Coverage() {
  const { t } = useCharter();
  const ins = t.insurance;
  const router = useRouter();
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('review');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  const reviewId = typeof router.query.review === 'string' ? router.query.review : null;
  const setReview = (id) => {
    const q = { ...router.query };
    if (id) q.review = id; else delete q.review;
    router.replace({ pathname: router.pathname, query: q }, undefined, { shallow: true, scroll: false });
  };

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
    const needle = query.trim().toLowerCase().replace(/^ent_/, '');
    return computed.depositors
      .filter(f.test)
      .filter((d) => !needle
        || (d.entity.name ?? '').toLowerCase().includes(needle)
        || d.entity.id.toLowerCase().includes(needle))
      .sort((a, b) => (b.uninsuredCents - a.uninsuredCents) || (b.pendingCents - a.pendingCents) || (b.balanceCents - a.balanceCents));
  }, [computed, filter, query]);

  useEffect(() => { setShown(PAGE); }, [filter, query]);

  const reviewed = useMemo(
    () => (computed && reviewId ? computed.depositors.find((d) => d.entity.id === reviewId) ?? null : null),
    [computed, reviewId],
  );

  useEffect(() => {
    if (reviewed) document.getElementById('depositor-review')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [reviewed]);

  const totals = computed?.totals;
  const counts = useMemo(() => {
    if (!computed) return {};
    return Object.fromEntries(FILTERS.map((f) => [f.id, computed.depositors.filter(f.test).length]));
  }, [computed]);

  const exceptions = useMemo(() => {
    if (!computed) return [];
    const out = [];
    if (totals.closedWithBalance > 0) {
      out.push({
        id: 'closed',
        short: 'Closed accounts',
        title: `${formatCents(totals.closedCents)} in ${totals.closedWithBalance.toLocaleString()} closed accounts`,
        body: 'Closed accounts that still show a balance are excluded from every figure here. Reconcile the balances before relying on the totals. Suggested owner: deposit operations.',
      });
    }
    if (totals.holderlessAccounts > 0) {
      out.push({
        id: 'holderless',
        short: 'No depositor',
        title: `${formatCents(totals.holderlessCents)} in ${totals.holderlessAccounts.toLocaleString()} accounts with no depositor`,
        body: `These accounts have no linked depositor, so they sit outside the insured, uninsured and not-determined amounts. Link each to its holder. Suggested owner: ${t.customerServices}.`,
      });
    }
    const orphaned = computed.depositors.filter((d) => d.entity.missing);
    if (orphaned.length > 0) {
      out.push({
        id: 'orphaned',
        short: 'Depositor record missing',
        title: `${orphaned.length.toLocaleString()} depositors with no ${t.customer} record`,
        body: `Their accounts point at a depositor the core does not return, so the ownership category is unknown. Suggested owner: ${t.customerServices}.`,
      });
    }
    return out;
  }, [computed, totals, t]);

  return (
    <MainLayout
      eyebrow="Compliance / Coverage"
      title={ins.insurer === 'FDIC' ? 'Deposit coverage' : 'Share insurance coverage'}
      subtitle="Review coverage estimates, missing records and balances needing attention."
    >
      {error && (
        <Banner tone="bad" title="Could not read the deposit book">{error}</Banner>
      )}

      {!computed && !error && <LoadingPanel>Reading every {t.customer} and account…</LoadingPanel>}

      {computed && book.truncated && (
        <Banner tone="bad" title="Coverage cannot be determined from a partial read">
          The core stopped returning accounts before the end of the book. Insurance adds up every account a
          depositor holds, so a missing account would change a depositor&rsquo;s insured and uninsured
          figures. Nothing is shown until the whole book reads.
        </Banner>
      )}

      {computed && !book.truncated && (
        <div className="space-y-6">
          <Banner tone="info" title="Prototype estimates">
            Calculated in the browser from the core&rsquo;s records, read {formatWhen(book.readAt)}. Confirm the
            calculation basis below before taking action.
          </Banner>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Deposits in scope" value={formatCents(totals.balanceCents)}
              note={`${totals.depositors.toLocaleString()} depositors · every account except closed ones${totals.holderlessCents ? ` · includes ${formatCents(totals.holderlessCents)} with no depositor, outside the three estimates` : ''}`} />
            <StatTile label="Estimated insured" value={formatCents(totals.insuredCents)} tone="good"
              note="Calculated depositors only" />
            <StatTile label="Estimated uninsured" value={formatCents(totals.uninsuredCents)} tone={totals.uninsuredCents ? 'bad' : 'default'}
              note={`${totals.overLimitDepositors.toLocaleString()} depositors over the limit`} />
            <StatTile label="Not determined" value={formatCents(totals.pendingCents)} tone={totals.pendingCents ? 'warn' : 'default'}
              note={`${totals.pendingDepositors.toLocaleString()} depositors need a review or a record`} />
          </div>

          {exceptions.length > 0 && (
            <Panel title="Data exceptions need review" meta={`${exceptions.length} kind${exceptions.length === 1 ? '' : 's'} of record the estimates cannot place`}>
              <AttentionList items={exceptions} />
            </Panel>
          )}

          {reviewId && computed && !reviewed && (
            <Banner tone="warn" title="Depositor not in this view">
              No open accounts were found for that {t.customer}, so there is nothing to insure here.{' '}
              <button type="button" className="font-semibold underline" onClick={() => setReview(null)}>Close</button>
            </Banner>
          )}
          {reviewed && <ReviewPanel d={reviewed} readAt={book.readAt} onClose={() => setReview(null)} />}

          <Panel
            title="Depositor coverage"
            meta="Largest uninsured amount first, then largest not-determined amount."
            bodyClassName=""
          >
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
              <TabRow
                label="Which depositors"
                tabs={FILTERS.map((f) => ({ id: f.id, label: f.label, count: (counts[f.id] ?? 0).toLocaleString() }))}
                value={filter}
                onChange={setFilter}
              />
              <label className="relative w-full sm:ml-auto sm:w-auto">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name or reference"
                  aria-label="Filter depositors by name or reference"
                  className="min-h-9 w-full rounded-lg border border-line py-1.5 pl-8 pr-2 text-sm sm:w-60"
                />
              </label>
            </div>

            {rows.length === 0 ? (
              <p className="p-6 text-sm text-ink-muted">No depositor matches. Try another tab or clear the search.</p>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-ink-muted">
                      <tr className="border-b border-line">
                        <th className="px-5 py-2.5 font-medium">Depositor</th>
                        <th className="px-5 py-2.5 text-right font-medium">Accounts</th>
                        <th className="px-5 py-2.5 text-right font-medium">Balance</th>
                        <th className="px-5 py-2.5 text-right font-medium">Estimated insured</th>
                        <th className="px-5 py-2.5 text-right font-medium">Estimated uninsured</th>
                        <th className="px-5 py-2.5 font-medium">Status</th>
                        <th className="hidden px-5 py-2.5 2xl:table-cell"><span className="sr-only">Action</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, shown).map((d) => (
                        <tr key={d.entity.id} className={`border-b border-line last:border-0 ${d.entity.id === reviewId ? 'bg-[#f3f7ff]' : ''}`}>
                          <td className="min-w-56 max-w-xs px-5 py-3"><DepositorCell d={d} onReview={() => setReview(d.entity.id)} /></td>
                          <td className="px-5 py-3 text-right tabular-nums">{d.accountCount}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">{formatCents(d.balanceCents)}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums"><Money d={d} field="insuredCents" /></td>
                          <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums"><Money d={d} field="uninsuredCents" /></td>
                          <td className="px-5 py-3"><StatusChip status={d.status} overLimit={d.uninsuredCents > 0} /></td>
                          <td className="hidden px-5 py-3 text-right 2xl:table-cell">
                            <button type="button" onClick={() => setReview(d.entity.id)} className={`${buttonClass.secondary} whitespace-nowrap`}>
                              {d.status === 'determined' ? 'View calculation' : 'Review missing information'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-line md:hidden">
                  {rows.slice(0, shown).map((d) => (
                    <li key={d.entity.id} className="space-y-2 px-5 py-4">
                      <DepositorCell d={d} onReview={() => setReview(d.entity.id)} />
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                        <span className="text-ink-muted">Balance</span><span className="text-right tabular-nums">{formatCents(d.balanceCents)}</span>
                        <span className="text-ink-muted">Est. insured</span><span className="text-right tabular-nums"><Money d={d} field="insuredCents" /></span>
                        <span className="text-ink-muted">Est. uninsured</span><span className="text-right tabular-nums"><Money d={d} field="uninsuredCents" /></span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusChip status={d.status} overLimit={d.uninsuredCents > 0} />
                        <button type="button" onClick={() => setReview(d.entity.id)} className={buttonClass.secondary}>
                          {d.status === 'determined' ? 'View calculation' : 'Review missing information'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                {rows.length > shown && (
                  <div className="border-t border-line p-3 text-center">
                    <button onClick={() => setShown((n) => n + PAGE)} className="text-sm font-medium text-accent hover:text-accent-deep">
                      Show {Math.min(PAGE, rows.length - shown)} more of {(rows.length - shown).toLocaleString()}
                    </button>
                  </div>
                )}
              </>
            )}
          </Panel>

          <Panel title="Calculation basis and records">
            <div className="space-y-2 px-5 py-4 text-sm text-ink-muted">
              <p>
                Coverage is evaluated by depositor, insured institution and ownership category, to{' '}
                {formatCents(STANDARD_MAX_CENTS)} each under {ins.insurer} {ins.kind}. Separate account
                names or sub-accounts do not create separate coverage, and balances never pool across depositors.
              </p>
              <p>
                Businesses wait on an independent-activity review and trusts on their beneficiaries. The core
                does not hold either yet, so that money is shown as not determined rather than guessed.
                {totals.closedAccounts > 0 && <> {totals.closedAccounts.toLocaleString()} closed accounts are left out, as the Call Report leaves them out.</>}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <Pill tone="info">Calculated in this browser</Pill>
                <span>Read {formatWhen(book.readAt)} from the core&rsquo;s {t.customer} and account records.</span>
              </p>
            </div>
          </Panel>
        </div>
      )}
    </MainLayout>
  );
}
