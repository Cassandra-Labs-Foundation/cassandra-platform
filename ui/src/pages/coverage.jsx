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
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Search } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { StatusChip, TabRow } from '../components/coverage/CoverageParts';
import { Banner, LoadingPanel, Panel, Pill, StatTile, buttonClass } from '../components/ui/Console';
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

/** What each undetermined status is waiting for, as a noun. */
const MISSING = {
  needs_independent_activity_review: 'independent-activity review',
  needs_beneficiaries: 'beneficiaries',
  needs_co_owners: 'co-owners',
  needs_co_owner_aggregation: 'co-owner totals',
  unknown_category: 'entity type',
};

/** What is missing for an undetermined depositor, in one sentence. */
function missingLine(d) {
  const open = d.rows.filter((r) => r.status !== 'determined');
  if (open.length === 0) return null;
  const what = [...new Set(open.map((r) => MISSING[r.status] ?? STATUS[r.status]?.label ?? r.status))].join('; ');
  return `Missing: ${what}. Insured and uninsured amounts remain undetermined.`;
}

/** The step that settles each undetermined status. */
const NEXT_ACTION = {
  needs_independent_activity_review: 'Confirm the independent-activity review and supporting evidence in the institution’s records. Record the review outcome before recalculating coverage.',
  needs_beneficiaries: 'Record the trust’s eligible beneficiaries, then recalculate coverage.',
  needs_co_owners: 'Record each co-owner on the joint accounts, then recalculate coverage.',
  needs_co_owner_aggregation: 'Total each co-owner’s share across all of their joint accounts here, then recalculate coverage.',
  unknown_category: 'Record the depositor’s type so its ownership category can be set, then recalculate coverage.',
  determined: 'Verify the depositor’s identity, ownership category and accounts in the institution’s records before relying on this estimate.',
};

const Def = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-xs font-medium text-ink-muted">{label}</dt>
    <dd className="mt-0.5 text-sm text-ink">{children}</dd>
  </div>
);

const notDetermined = <span className="text-ink-soft">Not determined</span>;

/**
 * One depositor: who, what it holds, where coverage stands, and (opened) the
 * working per ownership category. `open` and `onToggle` let ?review=<id> open
 * one card from another page.
 */
function DepositorCard({ d, open, onToggle, highlighted }) {
  const { t, institution } = useCharter();
  const missing = missingLine(d);
  const held = heldAccountsPhrase(d.rows.flatMap((r) => r.accounts));
  const name = d.entity.name || 'Name not on file';
  return (
    <li id={`depositor-${d.entity.id}`} className={`px-5 py-4 ${highlighted ? 'bg-[#f3f7ff]' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <div className="font-semibold text-ink">{name}</div>
          <div className="mt-0.5 text-xs text-ink-muted">
            {typeLabel(d.entity.type)} · Ref. <span className="font-mono">{shortRef(d.entity.id)}</span> · {held.label}
          </div>
        </div>
        <div className="text-right text-lg font-semibold tabular-nums text-ink">{formatCents(d.balanceCents)}</div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <StatusChip status={d.status} overLimit={d.uninsuredCents > 0} />
        {d.status === 'determined' && (
          <span className="text-sm text-ink-muted">
            Estimated insured {formatCents(d.insuredCents)} · uninsured{' '}
            <span className={d.uninsuredCents > 0 ? 'font-semibold text-rose-700' : ''}>{formatCents(d.uninsuredCents)}</span>
          </span>
        )}
      </div>
      {missing && <p className="mt-2 text-sm text-ink-muted">{missing}</p>}

      <details open={open} className="group mt-3 border-t border-line pt-3">
        <summary
          onClick={(e) => { e.preventDefault(); onToggle(); }}
          className="cursor-pointer list-none text-sm font-medium text-accent hover:text-accent-deep"
        >
          <span className="inline-block transition-transform group-open:rotate-90" aria-hidden="true">▸</span>{' '}
          {d.status === 'determined' ? 'View calculation' : 'Review missing information'}
        </summary>
        <div className="mt-3 space-y-4">
          {d.rows.map((r) => (
            <dl key={r.category} className="grid gap-x-6 gap-y-3 rounded-lg border border-line p-4 sm:grid-cols-2">
              <Def label={`Insured ${t.institutionKind}`}>{institution.name} · synthetic record</Def>
              <Def label="Ownership category">
                {CATEGORY_LABEL[r.category]} · {r.accounts.length} account{r.accounts.length === 1 ? '' : 's'} · {formatCents(r.balanceCents)}
                <div className="mt-1"><StatusChip status={r.status} overLimit={r.uninsuredCents > 0} /></div>
              </Def>
              <Def label="Insured amount (estimate)">
                {r.status === 'determined' ? formatCents(r.insuredCents)
                  : r.upToCents == null ? notDetermined
                    : <span className="text-ink-soft">Not determined (at most {formatCents(r.upToCents)})</span>}
              </Def>
              <Def label="Uninsured amount (estimate)">
                {r.status === 'determined'
                  ? <span className={r.uninsuredCents > 0 ? 'font-semibold text-rose-700' : ''}>{formatCents(r.uninsuredCents)}</span>
                  : notDetermined}
              </Def>
              <div className="sm:col-span-2"><Def label="Why">{r.reason}</Def></div>
              {NEXT_ACTION[r.status] && (
                <div className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2.5 sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-accent-deep">Next action</dt>
                  <dd className="mt-1 text-sm text-ink">{NEXT_ACTION[r.status]}</dd>
                </div>
              )}
            </dl>
          ))}
          <p className="text-xs text-ink-muted">
            Review record, reviewer and review date: not held in this console. This page does not record a
            decision or move funds. {t.insurance.insurer} limits apply per depositor and ownership category,{' '}
            {formatCents(STANDARD_MAX_CENTS)} each.
          </p>
          {!d.entity.missing && (
            <Link href={`/members/${d.entity.id}`} className={buttonClass.secondary}>Open {t.customer} record</Link>
          )}
        </div>
      </details>
    </li>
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
  const [openIds, setOpenIds] = useState(() => new Set());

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

  const reviewed = useMemo(
    () => (computed && reviewId ? computed.depositors.find((d) => d.entity.id === reviewId) ?? null : null),
    [computed, reviewId],
  );

  // A depositor opened by address (?review=<id>, e.g. from a record) is shown
  // first and opened. It arrives on a tab that holds it; after that the tab
  // and search rule, so it drops out like any other row that doesn't match.
  const rows = useMemo(() => {
    if (!computed) return [];
    const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
    const needle = query.trim().toLowerCase().replace(/^ent_/, '');
    const list = computed.depositors
      .filter(f.test)
      .filter((d) => !needle
        || (d.entity.name ?? '').toLowerCase().includes(needle)
        || d.entity.id.toLowerCase().includes(needle))
      .sort((a, b) => (b.uninsuredCents - a.uninsuredCents) || (b.pendingCents - a.pendingCents) || (b.balanceCents - a.balanceCents));
    return reviewed && list.includes(reviewed) ? [reviewed, ...list.filter((d) => d !== reviewed)] : list;
  }, [computed, filter, query, reviewed]);

  useEffect(() => { setShown(PAGE); }, [filter, query]);

  useEffect(() => {
    if (!reviewed) return;
    setQuery('');
    setFilter((f) => ((FILTERS.find((x) => x.id === f) ?? FILTERS[0]).test(reviewed) ? f : 'all'));
    setOpenIds((s) => new Set(s).add(reviewed.entity.id));
  }, [reviewed]);

  // Scroll once the card exists: switching to its tab mounts it a render later.
  const scrolledTo = useRef(null);
  useEffect(() => {
    if (!reviewed || scrolledTo.current === reviewed.entity.id) return;
    const el = document.getElementById(`depositor-${reviewed.entity.id}`);
    if (!el) return;
    scrolledTo.current = reviewed.entity.id;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [reviewed, rows]);

  const toggle = (id) => {
    const opening = !openIds.has(id);
    setOpenIds((s) => {
      const next = new Set(s);
      if (opening) next.add(id); else next.delete(id);
      return next;
    });
    if (!opening && id === reviewId) setReview(null);
  };

  const totals = computed?.totals;
  const counts = useMemo(() => {
    if (!computed) return {};
    return Object.fromEntries(FILTERS.map((f) => [f.id, computed.depositors.filter(f.test).length]));
  }, [computed]);

  const exceptions = useMemo(() => {
    if (!computed) return [];
    const out = [];
    if (totals.holderlessAccounts > 0) {
      out.push({
        id: 'holderless',
        amount: `${formatCents(totals.holderlessCents)} in ${totals.holderlessAccounts.toLocaleString()} account${totals.holderlessAccounts === 1 ? '' : 's'}`,
        rest: ` ${totals.holderlessAccounts === 1 ? 'has' : 'have'} no linked depositor and ${totals.holderlessAccounts === 1 ? 'is' : 'are'} outside the three coverage amounts. Link each to its holder (${t.customerServices}).`,
      });
    }
    if (totals.closedWithBalance > 0) {
      out.push({
        id: 'closed',
        amount: `${formatCents(totals.closedCents)} in ${totals.closedWithBalance.toLocaleString()} closed account${totals.closedWithBalance === 1 ? '' : 's'}`,
        rest: ' is excluded from this view. Reconcile the balances before relying on the totals (deposit operations).',
      });
    }
    const orphaned = computed.depositors.filter((d) => d.entity.missing);
    if (orphaned.length > 0) {
      out.push({
        id: 'orphaned',
        amount: `${orphaned.length.toLocaleString()} depositor${orphaned.length === 1 ? '' : 's'}`,
        rest: ` ${orphaned.length === 1 ? 'has' : 'have'} accounts pointing at a ${t.customer} record the core does not return, so the ownership category is unknown (${t.customerServices}).`,
      });
    }
    return out;
  }, [computed, totals, t]);

  const anyMissing = (counts.review ?? 0) > 0;
  const coveredCents = totals ? totals.insuredCents + totals.uninsuredCents + totals.pendingCents : 0;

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
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <Pill tone="warn">Prototype estimates</Pill>
            <span>Calculated in the browser from the core&rsquo;s records, read {formatWhen(book.readAt)}.</span>
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatTile label="Deposits in scope" value={formatCents(totals.balanceCents)}
              note={`${totals.depositors.toLocaleString()} depositors${totals.holderlessCents ? ` · includes ${formatCents(totals.holderlessCents)} awaiting depositor identification` : ''}`} />
            <StatTile label="Estimated insured" value={formatCents(totals.insuredCents)} tone="good"
              note="Calculated depositors only" />
            <StatTile label="Estimated uninsured" value={formatCents(totals.uninsuredCents)} tone={totals.uninsuredCents ? 'bad' : 'default'}
              note={`${totals.overLimitDepositors.toLocaleString()} depositors above the calculated limit`} />
            <StatTile label="Coverage not determined" value={formatCents(totals.pendingCents)} tone={totals.pendingCents ? 'warn' : 'default'}
              note={`${totals.pendingDepositors.toLocaleString()} depositors need records or review`} />
          </div>

          {exceptions.length > 0 && (
            <section className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
              <h2 className="text-base font-semibold">Data exceptions need review</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm marker:text-amber-700">
                {exceptions.map((x) => (
                  <li key={x.id}><strong className="font-semibold">{x.amount}</strong>{x.rest}</li>
                ))}
              </ul>
            </section>
          )}

          {reviewId && !reviewed && (
            <Banner tone="warn" title="Depositor not in this view">
              No held accounts were found for that {t.customer}, so there is nothing to insure here.{' '}
              <button type="button" className="font-semibold underline" onClick={() => setReview(null)}>Close</button>
            </Banner>
          )}

          <Panel
            title="Depositor review"
            meta="Largest uninsured amount first, then largest not-determined amount."
            action={filter === 'over'
              ? ((counts.over ?? 0) > 0 ? <Pill tone="warn">Exposure review</Pill> : <Pill tone="good">None over the limit</Pill>)
              : anyMissing ? <Pill tone="warn">Records missing</Pill> : <Pill tone="good">All determined</Pill>}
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
                <ul className="divide-y divide-line">
                  {rows.slice(0, shown).map((d) => (
                    <DepositorCard
                      key={d.entity.id}
                      d={d}
                      open={openIds.has(d.entity.id)}
                      onToggle={() => toggle(d.entity.id)}
                      highlighted={d === reviewed}
                    />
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

          <details className="group rounded-xl border border-line bg-white px-5 py-4">
            <summary className="cursor-pointer list-none text-sm font-semibold text-ink">
              <span className="inline-block text-ink-muted transition-transform group-open:rotate-90" aria-hidden="true">▸</span>{' '}
              Calculation basis and records
            </summary>
            <div className="mt-3 space-y-2 text-sm text-ink-muted">
              <p>
                Source: the core&rsquo;s {t.customer} and account records, read {formatWhen(book.readAt)}. Method:
                calculated in this browser. The core&rsquo;s coverage service is not connected yet, so there is no
                calculation version to show.
              </p>
              <p>
                Coverage is evaluated by depositor, insured institution and ownership category, to{' '}
                {formatCents(STANDARD_MAX_CENTS)} each under {ins.insurer} {ins.kind}. Separate account
                names or sub-accounts do not create separate coverage, and balances never pool across depositors.
                Businesses wait on an independent-activity review and trusts on their beneficiaries; the core does
                not hold either yet, so that money is shown as not determined rather than guessed.
              </p>
              <p>
                Coverage amounts total {formatCents(coveredCents)}.
                {totals.holderlessCents > 0 && <> Adding {formatCents(totals.holderlessCents)} without a linked depositor reconciles to {formatCents(totals.balanceCents)} in scope.</>}
                {totals.closedWithBalance > 0 && <> A further {formatCents(totals.closedCents)} in closed accounts is excluded and needs reconciliation.</>}
              </p>
            </div>
          </details>
        </div>
      )}
    </MainLayout>
  );
}
