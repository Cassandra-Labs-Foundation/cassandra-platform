// src/pages/members/[id].jsx
//
// One customer's record: balance, accounts and status at the top, then three
// views — Overview (what needs attention, identity, ownership, who can act,
// insurance coverage), Accounts, and Activity.
//
// Reads go through the proxy in pages/api/core/ (GETs against an allowlist).
// The one control here is the records export, a staff action sent as the
// signed-in person (pages/api/staff/record-export.js).
//
// What the core does not hold is said in words, never filled in:
//   - who may act for a business, trust or joint customer (signers, authorized
//     users, the controlling person) has no record yet; GET /entities/{id}/roles
//     is only proposed in core/core-api.yaml. The page says the service is not
//     connected. It never implies that nobody is authorized, and nothing on it
//     grants authority.
//   - beneficial ownership is kept apart from authority: owning a share of a
//     business does not make someone a signer.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import MainLayout from '../../components/layout/MainLayout';
import { CoverageCard, TabRow } from '../../components/coverage/CoverageParts';
import { AttentionList, Banner, Field, LoadingPanel, Panel, Pill, StatTile, buttonClass } from '../../components/ui/Console';
import { exportRecords, fetchEntityNames, fetchMemberProfile, fetchWires, formatCents, formatWhen } from '../../lib/api';
import { WireTable } from '../../components/wires/WireParts';
import { useSession } from '../../lib/context/SessionContext';
import { coverageForEntity, isHeld, summarizeDepositor } from '../../lib/coverage';
import { attentionFor, shortRef, statusLabel, statusTone, TYPE_LABEL, heldAccountsPhrase } from '../../lib/attention';
import { useCharter } from '../../lib/context/CharterContext';

const KYC_PILL = {
  approved: { tone: 'good', label: 'Verified' },
  denied: { tone: 'bad', label: 'Verification denied' },
  none: { tone: 'warn', label: 'No verification on file' },
  unavailable: { tone: 'muted', label: 'Verification unavailable' },
};

/** A taxpayer id as its last four digits only, in words, not an SSN-shaped mask. */
function lastFour(tin) {
  if (!tin) return null;
  const digits = String(tin).replace(/\D/g, '');
  if (digits.length < 4) return 'On file';
  return `Ending ${digits.slice(-4)}`;
}

function formatAddress(address) {
  if (!address || typeof address !== 'object') return null;
  const { line1, line2, city, state, postal_code, country } = address;
  const street = [line1, line2].filter(Boolean).join(', ');
  const region = [city, state, postal_code].filter(Boolean).join(' ');
  const all = [street, region, country].filter(Boolean);
  return all.length ? all.join(' · ') : null;
}

function formatDay(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '·';

const shortAcct = (id) => (id ?? '').replace(/^acct_/, '').slice(0, 8);

const TRANSFER_TONE = { completed: 'good', rejected: 'bad', pending: 'warn', returned: 'muted', canceled: 'muted' };
const OFAC_TEXT = { clear: 'No sanctions match', hit: 'Possible sanctions match' };
const VERIFY_TEXT = { approved: 'Verified', denied: 'Denied' };

/** Every identity check on file: who ran it, the result, the OFAC screen, when. */
function VerificationPanel({ rows }) {
  if (rows === null) {
    return (
      <Panel title="Identity and sanctions checks">
        <p className="px-5 py-4 text-sm text-rose-700" role="alert">Could not read the identity checks. Reload to try again; this does not mean none are on file.</p>
      </Panel>
    );
  }
  return (
    <Panel title="Identity and sanctions checks" meta={`${rows.length} ${rows.length === 1 ? 'check' : 'checks'} on file, newest first`}>
      {rows.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ink-muted">No identity check is on file.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((v) => (
            <li key={v.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium">
                  {VERIFY_TEXT[v.status] ?? v.status ?? 'Result not recorded'}
                  <span className="font-normal text-ink-muted">{v.provider ? ` · ${v.provider}` : ''}{v.method ? ` · ${v.method}` : ''}</span>
                </div>
                <div className={v.ofac_result === 'hit' ? 'text-rose-700' : 'text-ink-muted'}>
                  OFAC: {OFAC_TEXT[v.ofac_result] ?? (v.ofac_result ? v.ofac_result : 'not recorded')}
                </div>
              </div>
              <div className="whitespace-nowrap text-ink-muted">Checked {v.created_at ? new Date(v.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'at an unrecorded time'}</div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/**
 * Export this client's records with a stated purpose (core: POST
 * /members/{id}/records/export). Staff seats that may export see the control;
 * the core records who ran it and why.
 */
function RecordExport({ entityId }) {
  const { can } = useSession();
  const [purpose, setPurpose] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const allowed = can('records.export');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await exportRecords(entityId, purpose);
      setDone({ id: r?.data?.id ?? null, purpose, at: new Date().toISOString() });
      setPurpose('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Records export" meta="Logs that this record was exported, with the purpose, for an examiner or the bank">
      <div className="space-y-3 px-5 py-4 text-sm">
        {allowed ? (
          <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
            <label className="min-w-64 flex-1">
              <span className="text-ink-muted">Purpose</span>
              <input value={purpose} onChange={(e) => setPurpose(e.target.value)} required placeholder="e.g. Bank exam request, December 2026" className="mt-1 w-full rounded-lg border border-line px-3 py-2" />
            </label>
            <button type="submit" disabled={busy || !purpose.trim()} className={buttonClass.secondary}>
              {busy ? 'Exporting…' : 'Export records'}
            </button>
          </form>
        ) : (
          <p className="text-ink-muted">TFE staff run exports. Your seat cannot run one.</p>
        )}
        {error && <p className="text-rose-700" role="alert">{error}</p>}
        {done && (
          <p className="text-emerald-700" role="status">
            Export logged{done.id ? <> as <span className="font-mono">{done.id}</span></> : null} · {formatWhen(done.at)} · purpose: {done.purpose}.
            {' '}<span className="text-ink-muted">The export is on the record; the console does not produce the file itself yet.</span>
          </p>
        )}
      </div>
    </Panel>
  );
}

const VIEWS = ['overview', 'accounts', 'activity'];

export default function CustomerRecord() {
  const { t: terms, productLabel } = useCharter();
  const router = useRouter();
  const { id } = router.query;

  // What was loaded, and for which id. Anything held for another id is never
  // rendered, so following a link between records cannot show one customer's
  // data under another customer's address, not even for one frame.
  const [loaded, setLoaded] = useState({ forId: null, profile: null, error: '' });
  const [ownerNames, setOwnerNames] = useState({});
  const [activityFilter, setActivityFilter] = useState('all');

  // The open view lives in the address (#accounts, #activity) so the back
  // button and a shared link land on the same view.
  const [view, setViewState] = useState('overview');
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.replace('#', '');
      setViewState(VIEWS.includes(h) ? h : 'overview');
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);
  const setView = (v) => {
    setViewState(v);
    const url = `${window.location.pathname}${window.location.search}${v === 'overview' ? '' : `#${v}`}`;
    // Next keeps its own copy of the address in history.state.as and restores
    // that on Back, so the tab must go into it too or Back drops the #view.
    const st = window.history.state;
    window.history.replaceState(st && typeof st === 'object' && 'as' in st ? { ...st, as: url } : st, '', url);
  };

  useEffect(() => {
    // router.query is empty on the first render of a dynamic route; waiting for
    // the id avoids firing GET /entities/undefined and rendering its 404.
    if (!id) return;
    let cancelled = false;
    setOwnerNames({});
    fetchMemberProfile(id)
      .then((result) => { if (!cancelled) setLoaded({ forId: id, profile: result, error: '' }); })
      .catch((err) => { if (!cancelled) setLoaded({ forId: id, profile: null, error: err.message }); });
    return () => { cancelled = true; };
  }, [id]);

  // Next changes the address before it re-renders this page with the new id,
  // so hide the record the moment a move to another record starts and show it
  // again only if that move is cancelled. A link starts the move before the
  // address changes (routeChangeStart); Back and Forward change the address
  // first and only then tell the router (popstate), so both are watched, and
  // both compare against the record on screen, not the address bar.
  const [leaving, setLeaving] = useState(false);
  const shownPath = useRef(null);
  useEffect(() => {
    shownPath.current = window.location.pathname;
    const hideIfElsewhere = (path) => {
      if (path !== shownPath.current) flushSync(() => setLeaving(true));
    };
    const start = (url) => hideIfElsewhere(url.split(/[?#]/)[0]);
    const pop = () => hideIfElsewhere(window.location.pathname);
    const done = () => { shownPath.current = window.location.pathname; setLeaving(false); };
    const cancelled = () => setLeaving(false);
    window.addEventListener('popstate', pop);
    router.events.on('routeChangeStart', start);
    router.events.on('routeChangeError', cancelled);
    router.events.on('routeChangeComplete', done);
    return () => {
      window.removeEventListener('popstate', pop);
      router.events.off('routeChangeStart', start);
      router.events.off('routeChangeError', cancelled);
      router.events.off('routeChangeComplete', done);
    };
  }, [router.events]);
  const current = !leaving && id && loaded.forId === id ? loaded : null;
  const profile = current?.profile ?? null;
  const error = current?.error ?? '';
  const isLoading = !current;
  const entity = profile?.entity;
  const owners = Array.isArray(entity?.owners) ? entity.owners : [];
  const isPerson = entity?.type === 'person';

  // Owners arrive as ids and percentages; the names are one GET each.
  useEffect(() => {
    if (!owners.length) return;
    let cancelled = false;
    fetchEntityNames(owners.map((o) => o.entity_id)).then((m) => { if (!cancelled) setOwnerNames(m); });
    return () => { cancelled = true; };
  }, [entity?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coverage from the record's own accounts: every account this customer
  // holds, so the per-depositor limit applies across all of them.
  const coverage = useMemo(() => {
    if (!entity || !profile) return null;
    if (profile.accountsError || profile.accountsTruncated) {
      return { status: null, rows: [], uninsuredCents: 0, error: profile.accountsError || 'The account list was cut short.' };
    }
    const raw = profile.accounts.map((a) => ({ id: a.id, balance: a.balanceCents, account_type: a.type, status: a.status }));
    return summarizeDepositor(entity, coverageForEntity(entity, raw));
  }, [entity, profile]);

  const accountsKnown = profile && !profile.accountsError && !profile.accountsTruncated;
  const openAccounts = useMemo(() => (profile?.accounts ?? []).filter((a) => isHeld({ status: a.status })), [profile]);
  const openBalance = openAccounts.reduce((s, a) => s + (Number(a.balanceCents) || 0), 0);
  const held = heldAccountsPhrase(openAccounts);

  const transfers = useMemo(() => {
    const list = [...(profile?.transactions ?? [])];
    return list.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
  }, [profile]);
  const transferCounts = useMemo(() => {
    const c = { all: transfers.length };
    for (const x of transfers) c[x.status] = (c[x.status] ?? 0) + 1;
    return c;
  }, [transfers]);
  const capped = Object.values(profile?.transactionsByAccount ?? {}).some((l) => l.length >= 50);

  const attention = useMemo(() => {
    if (!entity) return [];
    return attentionFor({
      entity,
      kyc: profile?.kyc,
      coverageStatus: coverage?.error ? null : coverage?.status,
      insuranceKind: terms.insurance.kind,
    }).map((it) => {
      if (it.id === 'authority') return { ...it, linkLabel: 'See who can act', onSelect: () => document.getElementById('who-can-act')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) };
      if (it.id === 'coverage') return { ...it, linkLabel: 'Open coverage review', href: `/coverage?review=${encodeURIComponent(entity.id)}` };
      return it;
    });
  }, [entity, profile, coverage, terms]);

  const backHref = entity && !isPerson ? '/business' : '/member-services';
  const backLabel = entity && !isPerson ? 'Back to Business banking' : `Back to ${terms.customerServices}`;
  const typeLabel = TYPE_LABEL[entity?.type] ?? terms.Customer;
  const kycPill = KYC_PILL[profile?.kyc?.status];

  return (
    <MainLayout
      eyebrow={entity && !isPerson ? `Business banking / ${terms.Customer} record` : `${terms.customerServices} / ${terms.Customer} record`}
      title={entity?.name || (isLoading ? `Loading ${terms.customer}…` : terms.Customer)}
      subtitle={entity ? (
        <span>{typeLabel} · Ref. <span className="font-mono">{shortRef(entity.id)}</span> · Synthetic demo record</span>
      ) : null}
    >
      <Link href={backHref} className="mb-4 inline-flex items-center text-sm font-medium text-accent hover:text-accent-deep">
        <ArrowLeft size={16} className="mr-1" aria-hidden="true" />
        {backLabel}
      </Link>

      {error && <Banner tone="bad" title={`Could not load this ${terms.customer}`}>{error}</Banner>}
      {isLoading && !error && <LoadingPanel>Loading the {terms.customer} record…</LoadingPanel>}

      {profile && entity && !error && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile
              label="Total account balance"
              value={accountsKnown ? formatCents(openBalance) : 'Unavailable'}
              tone={accountsKnown ? 'default' : 'muted'}
              note={accountsKnown ? (held.allOpen ? 'Open accounts only' : `Includes ${held.detail}; closed not counted`) : 'The account list could not be read in full'}
            />
            <StatTile
              label={held.allOpen ? 'Open accounts' : 'Accounts held'}
              value={accountsKnown ? openAccounts.length : 'Unavailable'}
              tone={accountsKnown ? 'default' : 'muted'}
              note={accountsKnown ? [held.allOpen ? null : held.detail, profile.accounts.length > openAccounts.length ? `${profile.accounts.length - openAccounts.length} closed not counted` : null].filter(Boolean).join(' · ') || null : null}
            />
            <div className="min-w-0 rounded-xl border border-line bg-white px-4 py-3.5">
              <div className="text-xs font-medium text-ink-muted">{terms.Customer} status</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Pill tone={statusTone(entity.status)} className="text-sm">{statusLabel(entity.status)}</Pill>
                {kycPill && <Pill tone={kycPill.tone}>{kycPill.label}</Pill>}
              </div>
            </div>
          </div>

          <TabRow
            label={`${terms.Customer} record`}
            tabs={[
              { id: 'overview', label: 'Overview' },
              { id: 'accounts', label: 'Accounts', count: profile.accountsError ? '—' : profile.accounts.length },
              { id: 'activity', label: 'Activity', count: transfers.length + (profile.wires?.length ?? 0) },
            ]}
            value={view}
            onChange={setView}
          />

          {view === 'overview' && (
            <div className="space-y-4">
              <Panel
                title="Needs attention"
                meta={attention.length ? `${attention.length} ${attention.length === 1 ? 'item' : 'items'} to review` : null}
              >
                <AttentionList items={attention} emptyText="Nothing on this record needs attention." />
              </Panel>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <Panel title={isPerson ? 'Personal details' : `${typeLabel} details`}>
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-2">
                    <Field label={isPerson ? 'Legal name' : `Legal ${typeLabel.toLowerCase()} name`} value={entity.name} />
                    <Field label={terms.customerSince} value={formatDay(entity.created_at)} />
                    {/* Date of birth belongs to a person, never to a business, trust or joint record. */}
                    {isPerson && <Field label="Date of birth" value={entity.date_of_birth} />}
                    <Field label={isPerson ? 'Taxpayer ID' : 'Tax ID'} value={lastFour(entity.tin)} hint={entity.tin ? 'Last four digits only' : null} />
                    <Field label="Jurisdiction" value={entity.jurisdiction} />
                    <Field label={isPerson ? 'Address' : `${typeLabel} address`} value={formatAddress(entity.address)} />
                    <Field label="Contact email" value={entity.email} />
                    <Field label={isPerson ? 'Phone' : `${typeLabel} phone`} value={null} empty="Not held in this record" />
                  </dl>
                </Panel>

                <div className="space-y-4">
                  {(owners.length > 0 || !isPerson) && (
                    <Panel title="Beneficial ownership" meta={`${owners.length} ${owners.length === 1 ? 'owner' : 'owners'} recorded`}>
                      {owners.length === 0 ? (
                        <p className="px-5 py-4 text-sm text-ink-muted">
                          No owners are on file.{entity.type === 'business' && ' Owners of 25% or more are certified when a business account opens.'}
                        </p>
                      ) : (
                        <ul className="divide-y divide-line">
                          {owners.map((o, i) => {
                            const name = ownerNames[o.entity_id]?.name || o.name || null;
                            const pct = o.percent ?? o.percentage;
                            return (
                              <li key={o.entity_id ?? i} className="flex items-center gap-3 px-5 py-3">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#edf3ff] text-xs font-semibold text-[#1749d6]" aria-hidden="true">{initials(name ?? '')}</span>
                                <div className="min-w-0 text-sm">
                                  {o.entity_id ? (
                                    <Link href={`/members/${o.entity_id}`} className="font-semibold text-accent hover:text-accent-deep">{name ?? shortRef(o.entity_id)}</Link>
                                  ) : <span className="font-semibold">{name ?? 'Unnamed owner'}</span>}
                                  <div className="text-xs text-ink-muted">
                                    {pct != null ? `${pct}% ownership` : 'Share not recorded'}
                                    {o.entity_id && ownerNames[o.entity_id] === null && <span className="text-rose-700"> · not found in the core</span>}
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">
                        Ownership does not establish signing authority. A recorded total below 100% is not, by itself, an error.
                      </p>
                    </Panel>
                  )}

                  {!isPerson && (
                    <Panel id="who-can-act" title="Who can act" action={<Pill tone="muted">Service not connected</Pill>} className="scroll-mt-4">
                      <div className="space-y-2 px-5 py-4 text-sm text-ink-muted">
                        <p>Signer, authorized-user and controlling-person records will appear here once that service is connected.</p>
                        <p className="font-medium text-ink">Authority is unknown in this view. Nothing on this page grants payment or account access.</p>
                      </div>
                    </Panel>
                  )}
                </div>
              </div>

              <VerificationPanel rows={profile.verifications} />

              <CoverageCard summary={coverage} entityType={entity.type} />

              <RecordExport entityId={entity.id} />

              <p className="text-xs text-ink-muted">
                Record reference <span className="font-mono">{entity.id}</span> · synthetic demo data
              </p>
            </div>
          )}

          {view === 'accounts' && (
            <Panel
              title="Accounts"
              meta={accountsKnown ? `${held.label} · ${formatCents(openBalance)}` : null}
            >
              {profile.accountsError ? (
                <p className="px-5 py-4 text-sm text-rose-700">Could not read the accounts: {profile.accountsError}</p>
              ) : profile.accounts.length === 0 ? (
                <p className="px-5 py-4 text-sm text-ink-muted">No account in the core names this {terms.customer} as its holder.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-ink-muted">
                      <tr className="border-b border-line">
                        <th scope="col" className="px-5 py-2.5 font-medium">Account reference</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                        <th scope="col" className="px-5 py-2.5 text-right font-medium">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {profile.accounts.map((a) => (
                        <tr key={a.id}>
                          <td className="px-5 py-3">
                            <Link href={`/accounts/${a.id}`} title={a.id} className="font-mono text-accent hover:text-accent-deep">{shortAcct(a.id)}</Link>
                          </td>
                          <td className="px-4 py-3" title={a.type ?? undefined}>{productLabel(a.type)}</td>
                          <td className="px-4 py-3"><Pill tone={a.status === 'open' ? 'good' : a.status === 'closed' ? 'muted' : 'warn'}>{statusLabel(a.status)}</Pill></td>
                          <td className="px-5 py-3 text-right tabular-nums">{a.balance}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {profile.accountsTruncated && (
                <Banner tone="warn" className="m-4">The account list was cut short, so it may be incomplete.</Banner>
              )}
            </Panel>
          )}

          {view === 'activity' && (
            <Panel
              title="Wires"
              meta={`${profile.wiresTruncated ? 'At least ' : ''}${profile.wires.length} ${profile.wires.length === 1 ? 'wire' : 'wires'} · ${formatCents(profile.wires.filter((w) => w.status === 'completed').reduce((t, w) => t + Number(w.amount_cents || 0), 0))} sent in all`}
            >
              {profile.wiresError && (
                <p className="px-5 py-4 text-sm text-rose-700" role="alert">Could not read every account&rsquo;s wires: {profile.wiresError}</p>
              )}
              {profile.wires.length === 0 ? (profile.wiresError ? null : (
                <p className="px-5 py-4 text-sm text-ink-muted">No wires sent from this {terms.customer}&rsquo;s accounts.</p>
              )) : (
                <WireTable wires={profile.wires} />
              )}
            </Panel>
          )}

          {view === 'activity' && (
            <Panel
              title="Transfer activity"
              meta={`${transfers.length} ${transfers.length === 1 ? 'record' : 'records'} · amounts from this ${terms.customer}'s side`}
            >
              <div className="border-b border-line px-4 py-3">
                <TabRow
                  label="Transfer status"
                  tabs={['all', 'completed', 'rejected', 'pending', 'returned', 'canceled']
                    .filter((s) => s === 'all' || s === 'completed' || s === 'rejected' || transferCounts[s])
                    .map((s) => ({ id: s, label: s === 'all' ? 'All' : statusLabel(s), count: transferCounts[s] ?? 0 }))}
                  value={activityFilter}
                  onChange={setActivityFilter}
                />
              </div>
              {(() => {
                const list = transfers.filter((x) => activityFilter === 'all' || x.status === activityFilter);
                if (!list.length) {
                  return <p className="px-5 py-4 text-sm text-ink-muted">{transfers.length ? 'No transfer has this status.' : `No transfers are recorded against this ${terms.customer}'s accounts.`}</p>;
                }
                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-ink-muted">
                        <tr className="border-b border-line">
                          <th scope="col" className="px-5 py-2.5 font-medium">Date</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">Counterparty ref.</th>
                          <th scope="col" className="px-5 py-2.5 text-right font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {list.map((x) => {
                          const moved = x.status === 'completed';
                          return (
                            <tr key={x.id}>
                              <td className="whitespace-nowrap px-5 py-3">{x.date}</td>
                              <td className="px-4 py-3"><Pill tone={TRANSFER_TONE[x.status] ?? 'muted'}>{statusLabel(x.status)}</Pill></td>
                              <td className="px-4 py-3">
                                {x.counterpartyAccountId
                                  ? <Link href={`/accounts/${x.counterpartyAccountId}`} title={x.counterpartyAccountId} className="font-mono text-accent hover:text-accent-deep">{shortAcct(x.counterpartyAccountId)}</Link>
                                  : <span className="text-ink-soft">—</span>}
                              </td>
                              <td className={`whitespace-nowrap px-5 py-3 text-right tabular-nums ${moved ? 'text-ink' : 'text-ink-soft'}`}>
                                {x.amount}
                                {!moved && <span className="ml-1.5 text-xs">{x.status === 'pending' ? 'not yet posted' : 'not posted'}</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
              {capped && (
                <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">The newest 50 transfers per account are shown.</p>
              )}
            </Panel>
          )}
        </div>
      )}
    </MainLayout>
  );
}
