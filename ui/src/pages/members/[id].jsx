// src/pages/members/[id].jsx
//
// One customer's record: balance, accounts and status at the top, then three
// views — Overview (what needs attention, identity, ownership, who can act,
// insurance coverage), Accounts, and Activity.
//
// Reads go through the proxy in pages/api/core/ (GETs against an allowlist).
// Due diligence sits on the Overview: ownership traced through every layer, the
// risk rating with its reasons, and EDD files. The bank BSA officer can sign
// off an EDD review or file an exam request. Filing produces no export.
// The bank reviewer can approve a signer's claim to sweep or payment access, and run and
// check the end-of-day sweep.
//
// A recorded trustee or control person identifies a party for due diligence.
// Keep both roles and beneficial ownership separate from signing authority.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import MainLayout from '../../components/layout/MainLayout';
import { CoverageCard, TabRow } from '../../components/coverage/CoverageParts';
import { AttentionList, Banner, Field, LoadingPanel, Panel, Pill, StatTile, buttonClass } from '../../components/ui/Console';
import { fetchEntityNames, fetchMemberProfile, fetchWires, formatCents, formatWhen } from '../../lib/api';
import { WireTable } from '../../components/wires/WireParts';
import { SupportInbox } from '../../components/Support';
import { ExamRequestPanel } from '../../components/ExamRequests';
import { EddPanel, OwnershipChainPanel, RiskPanel } from '../../components/members/DiligenceParts';
import { CashPermissionsPanel } from '../../components/members/CashPermissions';
import { SweepPanel } from '../../components/members/Sweep';
import { AccessPanel } from '../../components/members/SweepAccess';
import { useSession } from '../../lib/context/SessionContext';
import { coverageForEntity, isHeld, summarizeDepositor } from '../../lib/coverage';
import { attentionFor, shortRef, statusLabel, statusTone, TYPE_LABEL, heldAccountsPhrase, verificationPill } from '../../lib/attention';
import { useCharter } from '../../lib/context/CharterContext';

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
const VERIFY_TEXT = { approved: 'Verified', denied: 'Denied', pending: 'Waiting for the provider', expired: 'Expired before a decision' };

const EXHIBIT = {
  formation_document: 'Formation document', board_resolution: 'Board resolution',
  signed_agreement: 'Signed checking agreement', invoice: 'Wire invoice',
};
const ROLE = {
  trustee: 'Trustee', controlling_person: 'Control person',
  administrator: 'Administrator', approver: 'Approver', viewer: 'Viewer',
};

function ReceiptTime({ value }) {
  if (!value) return 'Pending';
  return <time dateTime={value}>{new Date(value).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    second: '2-digit', fractionalSecondDigits: 3, timeZoneName: 'short',
  })}</time>;
}

function CheckingAgreement({ receipt, roles, documents }) {
  if (!receipt) return null;
  if (receipt.unavailable) return (
    <p role="alert" className="text-sm text-rose-700">Could not read the checking agreement. Reload to try again.</p>
  );
  const applicant = roles?.find(role => role.person_entity_id === receipt.person_entity_id);
  const copy = documents?.find(doc => doc.id === receipt.document_id);
  const matches = copy && copy.type === 'signed_agreement' && copy.subject_ref === receipt.entity_id &&
    copy.signed_by === receipt.signed_by && receipt.signed_by === receipt.person_entity_id &&
    copy.agreement_version === receipt.version && copy.content_text === receipt.content_text &&
    copy.content_sha256 === receipt.content_sha256 && Date.parse(copy.signed_at) === Date.parse(receipt.signed_at);
  return (
    <Panel title="Checking account agreement">
      <section aria-label="Checking account agreement" className="px-5 py-4 text-sm space-y-3 [overflow-wrap:anywhere]">
        <p className="font-semibold">{applicant?.name || receipt.person_entity_id} · Checking · {receipt.version}</p>
        <p className="text-ink-muted">{receipt.consent_text}</p>
        <div className="space-y-1">
          <p>E-sign consent · <ReceiptTime value={receipt.consented_at} /></p>
          <p>Electronic delivery · <ReceiptTime value={receipt.delivered_at} /></p>
          <p>Signature · <ReceiptTime value={receipt.signed_at} /></p>
        </div>
        {receipt.signed_at && (matches ? (
          <a className="inline-block text-accent underline" href={`#${copy.id}`} onClick={() => {
            const exhibit = document.getElementById(copy.id);
            if (exhibit) exhibit.open = true;
          }}>Read signed checking terms</a>
        ) : <p role="alert" className="text-rose-700">The signed copy could not be matched to the delivery. Review the file before proceeding.</p>)}
        <p className="text-xs text-ink-muted">These receipts do not verify identity or authorize account access.</p>
      </section>
    </Panel>
  );
}

function ApplicationEvidence({ rows }) {
  // Link to exact submissions, even if a newer exhibit covers the same line.
  const byId = new Map((rows || []).map((row) => [row.id, row]));
  return (
    <Panel title="Application documents and wire invoices" meta={rows?.length ? String(rows.length) : null}>
      <section data-testid="documents" aria-label="Application documents" className="divide-y divide-line">
        {rows === null ? (
          <p role="alert" className="px-5 py-4 text-sm text-rose-700">Could not read the application documents. Reload to try again.</p>
        ) : rows.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-muted">No supporting evidence on file.</p>
        ) : rows.map((row) => (
          <details key={row.id} id={row.id} className="scroll-mt-24 px-5 py-3 text-sm [overflow-wrap:anywhere]">
            <summary className="cursor-pointer font-semibold">
              {EXHIBIT[row.type] || (row.certifier ? `Ownership chart certified by ${row.certifier}` : `${row.holder} owns ${row.percent}% of ${row.parent}`)}
              <span className="mt-1 block text-xs font-normal text-ink-muted">
                {row.type === 'trust_certification' && 'Trust certification · '}{row.attached}
              </span>
            </summary>
            <p className="mt-3 text-xs text-ink-muted">
              {row.certifier ? 'Certification recorded ' : 'Received '}
              <time dateTime={row.certified_at || row.created_at}>
                {new Date(row.certified_at || row.created_at).toLocaleString('en-US', { timeZoneName: 'short' })}
              </time>
            </p>
            {row.type === 'invoice' && (
              <Link className="mt-2 inline-block text-accent underline" href={`/wires/${row.wire_id}`}>
                Review wire {row.wire_id}
              </Link>
            )}
            {row.type === 'signed_agreement' && (
              <div className="mt-3">
                <p className="font-semibold">Version {row.agreement_version}</p>
                <p>Signed by {row.signedBy} · <ReceiptTime value={row.signed_at} /></p>
              </div>
            )}
            {row.type === 'board_resolution' && (
              <div className="mt-3 rounded border border-line p-3">
                <p className="font-semibold">Account signers</p>
                <ul aria-label="Account signers" className="mb-2 list-inside list-disc">
                  {row.signers.map((name, index) => <li key={row.signer_ids[index]}>{name}</li>)}
                </ul>
                <p>Signed by {row.signedBy} on{' '}
                  <time dateTime={row.signed_at}>
                    {new Date(row.signed_at).toLocaleString('en-US', { timeZoneName: 'short' })}
                  </time>
                </p>
                <p className="mt-1 text-xs text-ink-muted">The partner supplied these details. The signature has not been independently verified.</p>
              </div>
            )}
            <p className="mt-2 whitespace-pre-wrap leading-relaxed">{row.content_text}</p>
            {row.evidence_ids.length > 0 && (
              <div className="mt-3 text-xs">
                <p className="font-semibold">Supporting exhibits at certification</p>
                <ul className="mt-1 space-y-1">
                  {row.evidence_ids.map((id) => (
                    <li key={id}>
                      {byId.has(id) ? (
                        <a className="underline" href={`#${id}`} onClick={() => {
                          const exhibit = document.getElementById(id);
                          if (exhibit) exhibit.open = true;
                        }}>{byId.get(id).holder} · {byId.get(id).percent}% of {byId.get(id).parent}</a>
                      ) : <span role="alert">Exhibit unavailable</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </details>
        ))}
      </section>
    </Panel>
  );
}

/** Every identity check on file: who ran it, the result, the OFAC screen, when. */
const EVIDENCE_TEXT = {
  simulated: 'Simulated result. No provider was asked, and it cannot support an account opening.',
  partner_attested: 'Vouched for by the partner. No provider was asked.',
};

/** The result in words. An approval of somebody else's details verifies nobody here. */
function verifyText(v) {
  if (v.status === 'approved' && v.details_match === false) return 'Not verified: details do not match';
  if (v.status === 'approved' && v.environment === 'test') return 'Verified in test only';
  if (v.status === 'expired' && v.result === 'inquiry_missing') return 'Expired: the provider no longer has this check';
  return VERIFY_TEXT[v.status] ?? v.status ?? 'Result not recorded';
}

const checkTime = (iso) => (iso
  ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  : 'at an unrecorded time');

/** A provider's check carries the provider's own time. When we filed it is a separate line. */
function CheckTimes({ v }) {
  if (!v.provider_checked_at) return <>Checked {checkTime(v.created_at)}</>;
  const word = v.status === 'pending' ? 'Last changed'
    : v.status !== 'expired' ? 'Checked'
    : v.result === 'inquiry_missing' ? 'Found missing' : 'Expired';
  return (
    <>
      <div>{word} {checkTime(v.provider_checked_at)}</div>
      <div className="text-xs">Filed here {checkTime(v.created_at)}</div>
    </>
  );
}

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
                  {verifyText(v)}
                  <span className="font-normal text-ink-muted">{v.provider ? ` · ${v.provider}` : ''}{v.method ? ` · ${v.method}` : ''}</span>
                </div>
                {EVIDENCE_TEXT[v.evidence_kind] && <div className="text-ink-muted">{EVIDENCE_TEXT[v.evidence_kind]}</div>}
                {v.environment === 'test' && <div className="text-ink-muted">Provider test environment. No real person was checked.</div>}
                {v.details_match === false && <div className="text-rose-700">The name or birth date the provider decided on is not the one on file.</div>}
                <div className={v.ofac_result === 'hit' ? 'text-rose-700' : 'text-ink-muted'}>
                  OFAC: {OFAC_TEXT[v.ofac_result] ?? (v.ofac_result ? v.ofac_result : 'not recorded')}
                </div>
              </div>
              <div className="whitespace-nowrap text-ink-muted"><CheckTimes v={v} /></div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}


const VIEWS = ['overview', 'accounts', 'activity'];

export default function CustomerRecord() {
  const { user, can } = useSession();
  const staff = Boolean(user.seat);
  const sweep = can('sweep.approve');
  const payments = can('payment.approve');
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
    fetchMemberProfile(id, { staff, sweep, payments })
      .then((result) => { if (!cancelled) setLoaded({ forId: id, profile: result, error: '' }); })
      .catch((err) => { if (!cancelled) setLoaded({ forId: id, profile: null, error: err.message }); });
    return () => { cancelled = true; };
  }, [id, staff, sweep, payments]);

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
  // The core reports a freeze on the account, but not a lock or restriction.
  // Those are known here only once it has refused a sweep because of one.
  const accountOf = (access) => profile?.accounts.find((a) => a.id === access?.file?.account_id);
  const sweepAccount = accountOf(profile?.sweepAccess);
  const sweptCents = profile?.sweep?.record?.sweep_balance_cents ?? 0;

  // After a sweep the account's own balance has changed too, so the figures on
  // the rest of the page follow the same read.
  const onSweepChange = (record, onHold) => setLoaded((prev) => (prev.forId === loaded.forId && prev.profile
    ? {
      ...prev,
      profile: {
        ...prev.profile,
        sweep: { record },
        sweepHeld: onHold ?? prev.profile.sweepHeld,
        accounts: prev.profile.accounts.map((a) => (a.id === record.account_id
          ? { ...a, balanceCents: record.operating_balance_cents, balance: formatCents(record.operating_balance_cents) }
          : a)),
      },
    }
    : prev));

  const capped = Object.values(profile?.transactionsByAccount ?? {}).some((l) => l.length >= 50);

  const attention = useMemo(() => {
    if (!entity) return [];
    const roleSigners = profile?.roles?.some((r) => r.status === 'active' && ['administrator', 'approver'].includes(r.role));
    const sweepSigners = Boolean(profile?.sweepAccess?.file);
    const paymentSigners = Boolean(profile?.paymentAccess?.file);
    const show = (anchor) => () => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const items = attentionFor({
      entity,
      kyc: profile?.kyc,
      coverageStatus: coverage?.error ? null : coverage?.status,
      insuranceKind: terms.insurance.kind,
      signerSources: [
        roleSigners && 'the recorded roles',
        profile?.documents?.some((d) => d.type === 'board_resolution' && d.signers.length) && 'the application documents',
        sweepSigners && 'the sweep access resolution',
        paymentSigners && 'the payment access resolution',
      ].filter(Boolean),
    }).map((it) => {
      if (it.id === 'authority' && paymentSigners && !roleSigners) return { ...it, linkLabel: 'See payment signers', onSelect: show('payment-access') };
      if (it.id === 'authority' && sweepSigners && !roleSigners) return { ...it, linkLabel: 'See sweep signers', onSelect: show('sweep-access') };
      if (it.id === 'authority') return { ...it, linkLabel: 'See recorded roles', onSelect: show('who-can-act') };
      if (it.id === 'coverage') return { ...it, linkLabel: 'Open coverage review', href: `/coverage?review=${encodeURIComponent(entity.id)}` };
      return it;
    });
    for (const [anchor, title, access] of [
      ['payment-access', 'Payment access claims', profile?.paymentAccess],
      ['sweep-access', 'Sweep access claims', profile?.sweepAccess],
    ]) {
      const claims = access?.file?.signers.filter((s) => s.claim?.status === 'pending').length ?? 0;
      if (claims) {
        items.unshift({
          id: anchor,
          title,
          body: `${claims} ${claims === 1 ? 'signer is' : 'signers are'} waiting for the bank's review.`,
          linkLabel: 'Review claims',
          onSelect: show(anchor),
        });
      }
    }
    const run = profile?.sweep?.record?.run;
    if (run?.status === 'posting') {
      items.unshift({
        id: 'sweep-run',
        title: 'Sweep not finished',
        body: `The sweep for ${run.as_of} has not finished posting.`,
        linkLabel: 'Open the sweep',
        onSelect: show('sweep'),
      });
    }
    for (const a of profile?.accounts ?? []) {
      if (a.held === true) {
        items.unshift({
          id: `held-${a.id}`,
          title: 'Account suspended',
          body: `A freeze stops money leaving account ${shortAcct(a.id)}.`,
          linkLabel: 'Open the account',
          href: `/accounts/${a.id}`,
        });
      }
    }
    return items;
  }, [entity, profile, coverage, terms]);

  const backHref = entity && !isPerson ? '/business' : '/member-services';
  const backLabel = entity && !isPerson ? 'Back to Business banking' : `Back to ${terms.customerServices}`;
  const typeLabel = TYPE_LABEL[entity?.type] ?? terms.Customer;
  const kycPill = verificationPill(profile?.kyc);

  return (
    <MainLayout
      navSection={entity && !isPerson ? '/business' : undefined}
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
              note={accountsKnown ? `${held.allOpen ? 'Open accounts only' : `Includes ${held.detail}; closed not counted`}${sweptCents ? ` · ${formatCents(sweptCents)} in sweep not counted` : ''}` : 'The account list could not be read in full'}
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
              { id: 'activity', label: 'Activity', count: profile.wiresError || profile.wiresTruncated ? `${transfers.length + (profile.wires?.length ?? 0)}+` : transfers.length + (profile.wires?.length ?? 0) },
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

              {entity.type === 'business' && <>
                <SweepPanel
                  key={`sweep-run-${entity.id}`}
                  sweep={profile.sweep}
                  accountStatus={sweepAccount?.held ? 'suspended' : sweepAccount?.status}
                  onChange={onSweepChange}
                />
                {[['sweep', 'sweepAccess'], ['payment', 'paymentAccess']].map(([kind, key]) => (
                  <AccessPanel
                    key={`${kind}-${entity.id}`}
                    kind={kind}
                    access={profile[key]}
                    account={accountOf(profile[key])}
                    refused={Boolean(profile.sweepHeld)}
                    onChange={(file) => setLoaded((prev) => (prev.forId === loaded.forId && prev.profile
                      ? { ...prev, profile: { ...prev.profile, [key]: { file } } }
                      : prev))}
                  />
                ))}
                <ExamRequestPanel key={entity.id} business={entity} />
                {can('support.refer') && <SupportInbox key={`support-${entity.id}`} subject={entity.id} />}
              </>}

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

                  {entity.type === 'business' && <>
                    <CheckingAgreement receipt={profile.agreement} roles={profile.roles} documents={profile.documents} />
                    <ApplicationEvidence rows={profile.documents} />
                  </>}

                  {!isPerson && (
                    <Panel id="who-can-act" title="Recorded roles" className="scroll-mt-4">
                      <section aria-label="Recorded roles">
                        {profile.roles === null ? (
                          <p role="alert" className="px-5 py-4 text-sm text-rose-700">Could not read the recorded roles.</p>
                        ) : profile.roles.length === 0 ? (
                          <p className="px-5 py-4 text-sm text-ink-muted">No roles are recorded.</p>
                        ) : (
                          <ul className="divide-y divide-line">
                            {profile.roles.map((assignment) => (
                              <li key={assignment.id} className="px-5 py-3 text-sm">
                                <Link href={`/members/${assignment.person_entity_id}`} className="font-semibold text-accent hover:text-accent-deep">
                                  {assignment.name || shortRef(assignment.person_entity_id)}
                                </Link>
                                <div className="text-xs text-ink-muted">
                                  {ROLE[assignment.role] || assignment.role}
                                  {assignment.title && ` · ${assignment.title}`}
                                  {' · '}<span className={assignment.status === 'pending' ? 'font-semibold text-amber-800' : ''}>
                                    {assignment.status === 'pending' ? 'Pending · No account access' :
                                      assignment.status === 'active' ? 'Active' : assignment.status}
                                  </span>
                                  {' · Recorded '}{formatWhen(assignment.granted_at)}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                        <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">
                          Trustee and control person records identify people for due diligence. Check signing authority separately.
                        </p>
                      </section>
                    </Panel>
                  )}

                  <CashPermissionsPanel rows={profile.cashPermissions} />
                </div>
              </div>

              <OwnershipChainPanel entity={entity} />

              <VerificationPanel rows={profile.verifications} />

              {/* A person often has no profile of their own; a failed read still shows. */}
              {(!isPerson || profile.cdd === null || profile.cdd.length > 0) && <RiskPanel cdd={profile.cdd} />}

              <EddPanel key={entity.id} edd={profile.edd} entityId={entity.id} />

              <CoverageCard summary={coverage} entityType={entity.type} />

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
                          <td className="px-4 py-3"><Pill tone={a.status === 'open' ? 'good' : a.status === 'closed' ? 'muted' : 'warn'}>{statusLabel(a.status)}</Pill>{a.held === true && <> <Pill tone="bad">Suspended</Pill></>}</td>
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
              meta={profile.wiresError && profile.wires.length === 0 ? 'Could not be read' : `${profile.wiresError || profile.wiresTruncated ? 'At least ' : ''}${profile.wires.length} ${profile.wires.length === 1 ? 'wire' : 'wires'} · ${profile.wiresError || profile.wiresTruncated ? 'at least ' : ''}${formatCents(profile.wires.filter((w) => w.status === 'completed').reduce((t, w) => t + Number(w.amount_cents || 0), 0))} prepared in completed wires (a partial settlement can move less)`}
            >
              {profile.wiresError && (
                <p className="px-5 py-4 text-sm text-rose-700" role="alert">Could not read every account&rsquo;s wires: {profile.wiresError}</p>
              )}
              {profile.wires.length === 0 ? (profile.wiresError ? null : profile.wiresTruncated ? (
                <p className="px-5 py-4 text-sm text-ink-muted">No wires found in the accounts that were read, but the list was cut short, so some may be missing.</p>
              ) : (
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
