// Sweep access and payment access on a business record, for the bank reviewer:
// the board resolution the bank holds, each signer it names, and the bank's
// decision on each signer's claim (core: GET /accounts/{id}/sweep-access or
// payment-access, and POST /sweep-access/{id}/approve or /payment-access/{id}/approve,
// cu_admin only). The two are separate records and neither grants the other.
//
// The page asks for this file only when the signed-in seat may approve, and
// both server routes check the seat again. A business with no resolution on
// file shows nothing here; a failed read says so.
import React, { useId, useState } from 'react';
import Link from 'next/link';
import { Field, Panel, Pill, buttonClass } from '../ui/Console';
import { approvePaymentAccess, approveSweepAccess, fetchAccess } from '../../lib/api';
import { useSession } from '../../lib/context/SessionContext';

const ROLE = { administrator: 'Administrator', approver: 'Approver' };
const STATUS = { pending: { tone: 'warn', label: 'Pending' }, active: { tone: 'good', label: 'Active' } };
const NOTICE_TONE = { good: 'text-emerald-700', warn: 'text-amber-800', bad: 'text-rose-700' };
const REASON_LIMIT = 1024;
// What each payment scope allows (core: POST /client-sessions).
const SCOPE = {
  wire_prepare: 'Prepare, withdraw and, once approved, send wires',
  wire_approve: 'Approve or decline wires',
};

const KINDS = {
  sweep: {
    title: 'Sweep access',
    approve: approveSweepAccess,
    meta: 'Approval lets a signer use the sweep on this account only. It grants no payment or other account rights.',
    unread: 'Any sweep on this business is not shown either. ',
  },
  payment: {
    title: 'Payment access',
    approve: approvePaymentAccess,
    meta: 'Approval lets a signer do one part of a wire from this account. It grants no sweep or other account rights. After the first approval, only this business’s own people can prepare and approve its wires.',
    unread: '',
  },
};

export function When({ value }) {
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      })}
    </time>
  );
}

/** Why the core refused, in words. Its 404 covers every rule about the account and the signer. */
function refusal(err) {
  if (err.status === 400) {
    return 'The reason was not accepted. Leave out passwords, tokens and sign-in identifiers, and keep it under 1,024 characters.';
  }
  if (err.status === 401) return 'Your sign-in has ended. Sign in again.';
  if (err.status === 404) {
    return 'The core refused it. The account may be restricted, or the signer may no longer be an owner on file.';
  }
  return `${err.message.replace(/[.\s]*$/, '')}.`;
}

/**
 * What to say after an approval, from the core's answer and the record read
 * again. A lost answer is never reported as a refusal: the record decides, and
 * if it cannot be read the outcome is stated as unknown. `locked` takes the
 * form away until the page is reloaded.
 */
function approvalNotice({ err, claim, reason, isMine }) {
  const refused = err?.status >= 400 && err.status < 500;
  if (claim?.status === 'active') {
    if (!err || (isMine && claim.reason === reason)) return { tone: 'good', text: 'Your decision is saved.' };
    return { tone: 'bad', text: 'This access was already approved, so your reason was not saved. The saved decision is shown here.', kept: reason };
  }
  if (!err) {
    return { tone: 'warn', locked: true, text: 'The core accepted your approval, but the saved record could not be confirmed. Reload the page to see it.' };
  }
  if (!claim) {
    return {
      tone: 'bad',
      locked: true,
      kept: reason,
      text: refused
        ? `Not approved. ${refusal(err)} The record could not be read again, so reload the page before trying again.`
        : 'We could not confirm whether this was approved. Reload the page and check the record before trying again.',
    };
  }
  return {
    tone: 'bad',
    text: refused
      ? `Not approved. ${refusal(err)}`
      : 'The approval did not go through, and the claim is still pending. Your reason is kept, so you can try again.',
  };
}

function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div className={NOTICE_TONE[notice.tone]} role={notice.tone === 'good' ? 'status' : 'alert'}>
      <p>{notice.text}</p>
      {notice.kept && (
        <p className="mt-1 whitespace-pre-wrap break-words text-xs text-ink-muted">Your reason, to copy: {notice.kept}</p>
      )}
    </div>
  );
}

function ApprovalForm({ noun, describedBy, saving, disabled, onApprove }) {
  const id = useId();
  const [reason, setReason] = useState('');
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled && reason.trim()) onApprove(reason.trim());
      }}
    >
      <label htmlFor={id} className="block text-xs font-medium text-ink-muted">Review reason</label>
      <textarea
        id={id}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        required
        maxLength={REASON_LIMIT}
        readOnly={saving}
        aria-describedby={`${describedBy} ${id}-hint`}
        className="w-full rounded-lg border border-line px-3 py-2 text-sm"
      />
      <p id={`${id}-hint`} className="text-xs text-ink-muted">
        Compare the claim with the resolution first. Your name, the time and this reason are kept, and the decision cannot be edited.
      </p>
      <button type="submit" disabled={disabled || !reason.trim()} aria-describedby={describedBy} className={buttonClass.primary}>
        {saving ? 'Saving…' : `Approve ${noun}`}
      </button>
    </form>
  );
}

/** One signer the resolution names, with their claim and the bank's decision. */
function Signer({ kind, signer, suspended, notice, saving, disabled, onApprove }) {
  const { whoIs } = useSession();
  const headingId = useId();
  const { claim } = signer;
  const status = !claim ? { tone: 'muted', label: 'Not claimed' }
    : suspended && claim.status === 'active' ? { tone: 'warn', label: 'Suspended' }
      : STATUS[claim.status] ?? { tone: 'muted', label: claim.status };
  const reviewer = claim?.approved_by ? whoIs(claim.approved_by) : null;
  return (
    <article aria-labelledby={headingId} className="space-y-3 px-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="font-semibold">
          <Link href={`/members/${signer.person_entity_id}`} className="text-accent hover:text-accent-deep">{signer.name}</Link>
        </h3>
        <Pill tone={status.tone}>{status.label}</Pill>
      </header>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <Field label="Role in the resolution" value={ROLE[signer.role] ?? signer.role} />
        {kind === 'payment' && claim && (
          <Field label="Scope" value={claim.scope && (SCOPE[claim.scope] ?? claim.scope)} hint={claim.scope && <span className="font-mono">{claim.scope}</span>} empty="Not reported" />
        )}
        {claim && <Field label="Claim ID" value={<span className="break-all font-mono text-xs">{claim.id}</span>} />}
        {claim?.status === 'active' && (
          <>
            <Field label="Approved by" value={reviewer?.name ?? claim.approved_by} hint={reviewer?.seatLabel ?? 'Not in the staff directory'} />
            <Field label="Approved" value={<When value={claim.approved_at} />} />
            <div className="sm:col-span-2">
              <Field label="Reason" value={<span className="whitespace-pre-wrap">{claim.reason}</span>} />
            </div>
          </>
        )}
      </dl>
      {!claim && <p className="text-ink-muted">This signer has not claimed the role yet, so there is nothing to approve.</p>}
      <Notice notice={notice} />
      {claim?.status === 'pending' && !suspended && !notice?.locked && (
        <ApprovalForm noun={KINDS[kind].title.toLowerCase()} describedBy={headingId} saving={saving} disabled={disabled} onApprove={onApprove} />
      )}
    </article>
  );
}

/**
 * `access` is null when no account of this business has a resolution on file,
 * { file } when one does, { error } when the read failed. `onChange` receives
 * the file as read again after a decision. `account` gives the status and
 * whether a freeze is in place (`held`, undefined when the core does not say).
 * `refused` is true when the core has just refused a sweep because of a hold,
 * which may or may not suspend access as well.
 */
export function AccessPanel({ kind, access, account, refused, onChange }) {
  const { user, whoIs } = useSession();
  const [savingId, setSavingId] = useState(null);
  const [notices, setNotices] = useState({});
  if (!access) return null;
  const { title, approve: send, meta, unread } = KINDS[kind];
  const noun = title.toLowerCase();
  const frame = { id: `${kind}-access`, title, 'aria-label': title, className: 'scroll-mt-4' };
  const { file, error } = access;
  if (!file) {
    return (
      <Panel {...frame}>
        <p role="alert" className="px-5 py-4 text-sm text-rose-700">
          Could not read the {noun} file: {error.replace(/[.\s]*$/, '')}. {unread}Reload to try again; this does not mean none is on file.
        </p>
      </Panel>
    );
  }
  const frozen = account?.held === true;
  const suspended = frozen || Boolean(account && account.status !== 'open');

  async function approve(claimId, reason) {
    setSavingId(claimId);
    setNotices((n) => ({ ...n, [claimId]: null }));
    let err = null;
    try {
      await send(claimId, reason);
    } catch (caught) {
      err = caught;
    }
    // Read again either way, so the screen shows what the core recorded.
    const fresh = await fetchAccess(kind, file.entity_id, file.account_id).catch(() => null);
    const claim = fresh?.signers.find((s) => s.claim?.id === claimId)?.claim ?? null;
    const isMine = Boolean(claim?.approved_by) && whoIs(claim.approved_by)?.name === user.name;
    if (fresh) onChange(fresh);
    setNotices((n) => ({ ...n, [claimId]: approvalNotice({ err, claim, reason, isMine }) }));
    setSavingId(null);
  }

  return (
    <Panel {...frame} bodyClassName="divide-y divide-line text-sm" meta={meta}>
      <div className="space-y-2 px-5 py-4 [overflow-wrap:anywhere]">
        <h3 className="font-semibold">Board resolution on file</h3>
        <p className="text-xs text-ink-muted">
          Signed <When value={file.mandate.signed_at} /> · Account{' '}
          <Link href={`/accounts/${file.account_id}`} className="font-mono text-accent hover:text-accent-deep">{file.account_id}</Link>
        </p>
        <p className="whitespace-pre-wrap leading-relaxed">{file.mandate.content_text}</p>
        {suspended ? (
          <p className="font-medium text-amber-800">
            {title} is suspended because this account is {frozen ? 'frozen' : 'not open'}. The bank&rsquo;s saved decisions stay on file, and no claim can be approved until {frozen ? 'the freeze is released' : 'the account is open again'}.
          </p>
        ) : refused ? (
          <p className="font-medium text-amber-800">
            The core has just refused a sweep because of a hold. An account freeze or restriction also suspends {noun}, whatever each signer&rsquo;s status says below. The core does not say which hold it is.
          </p>
        ) : (
          <p className="text-xs text-ink-muted">
            {account?.held === false
              ? 'No freeze is on this account. A lock, restriction or identity hold also suspends access, and the core does not report those to this page.'
              : 'A fraud or legal hold also suspends access. The core does not report those holds to this page.'}
          </p>
        )}
      </div>
      {file.signers.map((signer) => (
        <Signer
          key={signer.person_entity_id}
          kind={kind}
          signer={signer}
          suspended={suspended}
          notice={signer.claim ? notices[signer.claim.id] : null}
          saving={Boolean(signer.claim) && savingId === signer.claim.id}
          disabled={savingId !== null}
          onApprove={(reason) => approve(signer.claim.id, reason)}
        />
      ))}
    </Panel>
  );
}
