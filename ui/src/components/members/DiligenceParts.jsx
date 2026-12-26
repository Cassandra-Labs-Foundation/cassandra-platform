// Due diligence on a client's record: ownership traced through every layer,
// the CDD risk rating with its reasons, and enhanced due diligence (EDD) files
// with the bank BSA officer's sign-off.
//
// What the core returns is shown as it is. A failed read says so; it is never
// shown as "nothing on file".
import React, { useState } from 'react';
import Link from 'next/link';
import { Field, Panel, Pill, buttonClass } from '../ui/Console';
import { approveEdd, fetchEddFiles, formatCents, formatWhen } from '../../lib/api';
import { useSession } from '../../lib/context/SessionContext';

const pct = (n) => n == null ? 'Share unknown' : `${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
const TYPE = { business: 'Company', trust: 'Trust', person: 'Person', joint: 'Joint' };

/** The path to a party, through the companies between it and the client. */
function pathText(paths) {
  return paths.map((p) => (p.via.length
    ? `${pct(p.percent)} through ${p.via.map((v) => `${v.name ?? v.entity_id} (${pct(v.percent)})`).join(' → ')}`
    : `${pct(p.percent)} direct`)).join(' + ');
}

/**
 * Who ends up owning the client once each layer is multiplied through: every
 * party the trace stops on, its effective share, and why it stops there.
 */
export function OwnershipChainPanel({ entity }) {
  const lines = Array.isArray(entity?.ownership_chain) ? entity.ownership_chain : null;
  if (!lines) {
    // A business or trust whose trace could not be read says so.
    if (entity?.ownership_chain !== null || !['business', 'trust'].includes(entity?.type)) return null;
    return (
      <Panel title="Ownership traced through every layer">
        <p className="px-5 py-4 text-sm text-rose-700" role="alert">The traced ownership could not be read.</p>
      </Panel>
    );
  }
  if (!lines.length) {
    // A business or trust with no owners recorded: its beneficial owners are unknown.
    if (entity.ownership_owners_recorded !== false || entity.type === 'trust') return null;
    return (
      <Panel title="Ownership traced through every layer" action={<Pill tone="bad">No owners recorded</Pill>}>
        <p className="px-5 py-4 text-sm text-rose-700" role="alert" data-testid="ownership-chain">
          No owners are recorded for this {entity.type === 'trust' ? 'trust' : 'business'}, so its beneficial owners
          are unknown.
        </p>
      </Panel>
    );
  }
  const owners = lines.filter((l) => l.beneficial_owner);
  const layered = lines.some((l) => l.paths?.some((p) => p.via.length));
  return (
    <Panel
      title="Ownership traced through every layer"
      meta={`${owners.length} beneficial ${owners.length === 1 ? 'owner' : 'owners'} at 25% or more`}
      action={entity.ownership_complete === false ? <Pill tone="bad">Ownership incomplete</Pill> : null}
    >
      {entity.ownership_complete === false && (
        <p className="border-b border-line px-5 py-3 text-sm text-rose-700" role="alert">
          A company holding 25% or more has no owners recorded, or a trust holding 25% or more has no trustee on file,
          so the beneficial owners are unknown. The core refuses an account until they are recorded.
        </p>
      )}
      <ul className="divide-y divide-line" data-testid="ownership-chain">
        {lines.map((l) => (
          <li key={l.entity_id} className="px-5 py-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <Link href={`/members/${l.entity_id}`} className="font-semibold text-accent hover:text-accent-deep">{l.name ?? l.entity_id}</Link>
                {' '}<span className="text-xs text-ink-muted">{TYPE[l.type] ?? 'Unknown'}</span>
                {l.trustees?.map((t) => (
                  <div key={t.entity_id} className="mt-1 text-xs text-ink-muted">
                    Trustee{' '}
                    <Link href={`/members/${t.entity_id}`} className="font-semibold text-accent hover:text-accent-deep">{t.name}</Link>
                  </div>
                ))}
                {l.trace_stopped_reason && (
                  <span className="text-xs text-ink-muted"> · trace stops here: {l.trace_stopped_reason}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tabular-nums">{pct(l.effective_percent)}</span>
                {l.beneficial_owner && (
                  <Pill tone="good">{l.type === 'trust' ? 'Beneficial owner (through its trustee)' : 'Beneficial owner'}</Pill>
                )}
                {l.owners_unknown && <Pill tone="bad">{l.type === 'trust' ? 'Trustee not recorded' : 'Owners not recorded'}</Pill>}
              </div>
            </div>
            {layered && <div className="mt-0.5 text-xs text-ink-muted">{pathText(l.paths ?? [])}</div>}
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">
        Shares multiply through each layer and add across paths. A company whose owners are recorded is looked
        through. Trustees represent the trust’s share and do not add a separate share.
      </p>
    </Panel>
  );
}

const TIER = { low: { tone: 'good', label: 'Low' }, moderate: { tone: 'warn', label: 'Moderate' }, high: { tone: 'bad', label: 'High' } };

/** The CDD profile: risk rating, why, and what the client is expected to do. */
export function RiskPanel({ cdd }) {
  if (cdd === null) {
    return (
      <Panel title="Risk rating">
        <p className="px-5 py-4 text-sm text-rose-700" role="alert">The risk rating could not be read.</p>
      </Panel>
    );
  }
  const p = cdd?.[0];
  if (!p) {
    return (
      <Panel title="Risk rating">
        <p className="px-5 py-4 text-sm text-ink-muted">No risk rating is on file.</p>
      </Panel>
    );
  }
  const activity = p.expected_activity;
  const tier = TIER[p.risk_tier] ?? { tone: 'muted', label: p.risk_tier };
  return (
    <Panel title="Risk rating" action={<Pill tone={tier.tone}>{tier.label} risk</Pill>} meta={`Rated ${formatWhen(p.last_refreshed_at)}`}>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-2">
        <Field label="Risk rating" value={tier.label} />
        <Field label="Next review due" value={formatWhen(p.refresh_due_at)} />
        <Field label="Reasons for the rating" value={p.reasons} empty="No reasons recorded" />
        {activity && typeof activity === 'object' ? (
          <>
            <Field label="Expected funding round" value={formatCents(activity.funding_round_cents)} />
            <Field label="Monthly payroll" value={formatCents(activity.monthly_payroll_cents)} />
            <Field label="Vendor payments" value={activity.vendors === 'both' ? 'Domestic and international' : activity.vendors} />
            <Field label="Recorded per-wire limit" value={formatCents(p.per_wire_limit_cents)} />
          </>
        ) : <Field label="Expected activity" value={activity} empty="Not recorded" />}
        <Field label="Source of funds" value={p.source_of_funds} empty="Not recorded" />
      </dl>
    </Panel>
  );
}

const CATEGORY = {
  complex_ownership: 'Layered ownership',
  pep: 'Politically exposed person',
  correspondent: 'Correspondent account',
  msb: 'Money services business',
  cash_intensive: 'Cash-intensive business',
  nonresident_alien: 'Nonresident alien',
  privately_owned_atm: 'Privately owned ATM',
};

const sentence = (m) => String(m).trim().replace(/\.?$/, '.');

/**
 * What to tell the officer after a sign-off attempt, from what the core
 * answered and what the file says when read again. A lost answer is never
 * reported as "not signed off": the file read back decides, and if it cannot
 * be read the outcome is stated as unknown.
 */
function signOffNotice({ err, findings, fresh, fileId }) {
  const file = fresh?.find((f) => f.id === fileId) ?? null;
  const refused = err && err.status >= 400 && err.status < 500;
  if (!err) return fresh ? null : { tone: 'warn', text: 'Signed off. The EDD files could not be read again; reload the page to see the file.' };
  if (refused && err.code === 'edd_already_completed') {
    return { tone: 'bad', text: 'Not signed off: the file was already signed off, so your findings were not saved.', kept: findings };
  }
  if (refused) return { tone: 'bad', text: `Not signed off: ${sentence(err.message)} Your findings are kept; you can try again.` };
  // No answer, or a server error: the sign-off may or may not have been recorded.
  if (!fresh) {
    return { tone: 'bad', text: `Could not confirm whether the file was signed off: ${sentence(err.message)} Reload the page to see the file before acting again.`, kept: findings };
  }
  if (file?.completed_at && file.findings === findings) return { tone: 'good', text: 'Signed off. The answer was lost, but the file shows your sign-off.' };
  if (file?.completed_at) return { tone: 'bad', text: 'Not signed off by you: the file was signed off by someone else first, so your findings were not saved.', kept: findings };
  return { tone: 'bad', text: `Not signed off: ${sentence(err.message)} The file is still open; your findings are kept, so you can try again.` };
}

const NOTICE_TONE = { good: 'text-emerald-700', warn: 'text-amber-700', bad: 'text-rose-700' };

/** The result of a sign-off attempt; shown even after the form goes away. */
function SignOffNotice({ notice }) {
  if (!notice) return null;
  return (
    <div className={`mt-3 text-sm ${NOTICE_TONE[notice.tone]}`} role={notice.tone === 'good' ? 'status' : 'alert'}>
      <p>{notice.text}</p>
      {notice.kept && (
        <p className="mt-1 whitespace-pre-wrap text-xs text-ink-muted">Your findings, to copy: {notice.kept}</p>
      )}
    </div>
  );
}

/** One open EDD file's sign-off form, for the bank BSA officer only. */
function SignOff({ file, entityId, onResult }) {
  const [findings, setFindings] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    onResult(null, null);
    let err = null;
    try {
      await approveEdd(file.id, findings);
    } catch (caught) {
      err = caught;
    }
    // Read again either way, so the file shows what the core recorded.
    const fresh = await fetchEddFiles(entityId).catch(() => null);
    const notice = signOffNotice({ err, findings, fresh, fileId: file.id });
    if (!err) setFindings('');
    onResult(fresh, notice);
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-3 space-y-2 rounded-lg border border-line px-4 py-3">
      <label htmlFor={`findings-${file.id}`} className="block text-xs font-medium text-ink-muted">
        Findings the approval rests on (purpose, source of funds, structure)
      </label>
      <textarea
        id={`findings-${file.id}`}
        value={findings}
        onChange={(e) => setFindings(e.target.value)}
        rows={3}
        required
        className="w-full rounded-lg border border-line px-3 py-2 text-sm"
      />
      <button type="submit" disabled={busy || !findings.trim()} className={buttonClass.primary}>
        {busy ? 'Saving…' : 'Approve the EDD file'}
      </button>
    </form>
  );
}

/** Enhanced due diligence files: why each opened, its due date, and who signed it off. */
export function EddPanel({ edd, entityId }) {
  const { can, whoIs } = useSession();
  const [files, setFiles] = useState(edd);
  const [notices, setNotices] = useState({});
  if (files === null) {
    return (
      <Panel title="Enhanced due diligence (EDD)">
        <p className="px-5 py-4 text-sm text-rose-700" role="alert">The EDD files could not be read.</p>
      </Panel>
    );
  }
  if (!files.length) return null;
  const open = files.filter((f) => !f.completed_at).length;
  return (
    <Panel title="Enhanced due diligence (EDD)" meta={open ? `${open} open` : 'All signed off'}>
      <ul className="divide-y divide-line" data-testid="edd-files">
        {files.map((f) => (
          <li key={f.id} className="px-5 py-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{CATEGORY[f.category] ?? f.category}</span>
              {f.completed_at
                ? <Pill tone="good">Approved {formatWhen(f.completed_at)}</Pill>
                : <Pill tone="warn">Open · due {formatWhen(f.due_at)}</Pill>}
            </div>
            <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <Field label="Why it opened" value={f.trigger_reason} />
              <Field label="Opened" value={formatWhen(f.opened_at)} />
              <Field
                label="Sign-off"
                value={f.senior_approval_required ? "The bank's BSA officer" : 'Compliance; no senior sign-off needed'}
              />
              {f.completed_at && (
                <Field label="Approved by" value={whoIs?.(f.approver_id)?.name ?? f.approved_by} empty="Not recorded" />
              )}
              {f.findings && <Field label="Findings" value={f.findings} />}
            </dl>
            <SignOffNotice notice={notices[f.id]} />
            {!f.completed_at && (can('edd.approve')
              ? (
                <SignOff
                  file={f}
                  entityId={entityId}
                  onResult={(fresh, notice) => {
                    if (fresh) setFiles(fresh);
                    setNotices((n) => ({ ...n, [f.id]: notice }));
                  }}
                />
              )
              : <p className="mt-3 text-xs text-ink-muted">Waiting for the bank&rsquo;s BSA officer to sign it off in the console.</p>)}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

