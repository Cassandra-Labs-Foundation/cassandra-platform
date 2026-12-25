// Wires on staff screens: status in words, the limit-exception record, and the
// two staff decisions on a wire held for a limit exception.
//
// The order is the core's (PAY-3): a TFE analyst recommends release or
// decline with a reason, then someone at the bank decides. The core enforces
// it: only a TFE token can recommend, only a bank token can decide, and the
// person who recommended cannot decide. The controls here are drawn from the
// signed-in seat, and the core's refusal, if any, is shown in its own words.
import React, { useState } from 'react';
import Link from 'next/link';
import { Panel, Pill, buttonClass } from '../ui/Console';
import { cancelWire, decideWire, formatCents, formatWhen, recommendWire } from '../../lib/api';
import { useSession } from '../../lib/context/SessionContext';

export const WIRE_STATUS = {
  pending_approval: { tone: 'muted', label: 'Prepared' },
  in_review: { tone: 'warn', label: 'Held for review' },
  submitted: { tone: 'muted', label: 'Submitted' },
  completed: { tone: 'good', label: 'Sent' },
  return_requested: { tone: 'warn', label: 'Return requested' },
  returned: { tone: 'muted', label: 'Returned' },
  rejected: { tone: 'bad', label: 'Rejected' },
  canceled: { tone: 'muted', label: 'Canceled' },
};

/** What the second-approver rule (EPS-06) says about this wire, in words. */
export function dualControlText(w) {
  if (w.status === 'in_review') return 'Waiting for limit review before the second approver';
  // Approved over the limit but never handed to the ledger: the client's
  // approval opens only after that, so it is not waiting on the client.
  if (w.status === 'pending_approval' && w.limit_exception?.outcome === 'approve') {
    return 'Not reached: the money is not set aside yet';
  }
  // A stopped wire has no next approval, whatever the rule said before it stopped.
  if (['rejected', 'canceled'].includes(w.status) && w.dual_control_status === 'required') {
    return 'None: the wire was stopped before approval';
  }
  switch (w.dual_control_status) {
    case 'required':
      return ['submitted', 'pending_approval'].includes(w.status)
        ? "Waiting for the client's second approver"
        : 'Second approver required';
    case 'approved': return 'Second approver approved';
    case 'rejected': return 'Second approver rejected';
    case 'not_required': return 'No second approver needed';
    case 'unassessed': return 'Second-approver rule never assessed';
    default: return null;
  }
}

export function WireStatusPill({ status }) {
  const s = WIRE_STATUS[status] ?? { tone: 'muted', label: status };
  return <Pill tone={s.tone}>{s.label}</Pill>;
}

export function beneficiaryName(w) {
  const b = w?.beneficiary;
  return (b && typeof b === 'object' && (b.name || b.account_name)) || 'Payee not named';
}

/** A person from the staff directory, or the core token id when unknown. */
export function Who({ tokenId }) {
  const { whoIs } = useSession();
  if (!tokenId) return null;
  const p = whoIs(tokenId);
  return p
    ? <span><span className="font-medium text-ink">{p.name}</span> <span className="text-ink-muted">({p.seatLabel})</span></span>
    : <span className="font-mono text-xs" title="Not on this console's staff roster">{tokenId}</span>;
}

// Use the original hold even after the decision. An amount alone cannot
// distinguish a per-wire breach from a cumulative one.
function limitLabel(exception) {
  switch (exception?.hold_reason) {
    case 'per_wire_limit': return 'Per-wire limit';
    case 'daily_outbound_limit': return 'Daily sending limit';
    default: return 'Sending limit';
  }
}

export function heldReason(w) {
  const ex = w.limit_exception;
  const amount = ex?.limit_cents == null ? '' : ` of ${formatCents(ex.limit_cents)}`;
  return `${limitLabel(ex)}${amount} exceeded`;
}

/** The limit-exception record: the limit, the recommendation, the decision. */
export function LimitException({ wire }) {
  const ex = wire.limit_exception;
  if (!ex) return null;
  return (
    <div className="rounded-lg border border-line bg-canvas px-4 py-3 text-sm" data-testid="limit-exception">
      <div className="font-semibold text-ink">Limit exception</div>
      <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        <div><dt className="text-xs text-ink-muted">Wire</dt><dd>{formatCents(ex.amount_cents ?? wire.amount_cents)}</dd></div>
        <div><dt className="text-xs text-ink-muted">{limitLabel(ex)}</dt><dd>{formatCents(ex.limit_cents)}</dd></div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-muted">TFE recommendation</dt>
          <dd>
            {ex.recommendation ? (
              <>
                <span className="font-medium">{ex.recommendation === 'release' ? 'Release' : 'Decline'}</span>
                {' · '}<Who tokenId={ex.recommended_by} />{' · '}{formatWhen(ex.recommended_at)}
                <div className="text-ink-muted">Reason: <span className="whitespace-pre-wrap">{ex.recommendation_reason}</span></div>
              </>
            ) : <span className="text-ink-soft">Waiting for a TFE analyst</span>}
          </dd>
        </div>
        {wire.invoice && (
          <div className="sm:col-span-2 [overflow-wrap:anywhere]">
            <dt className="text-xs text-ink-muted">{ex.document_id ? 'Invoice cited by the analyst' : 'Invoice on file'}</dt>
            <dd>
              <details>
                <summary className="cursor-pointer font-medium text-accent">{wire.invoice.attached}</summary>
                <p className="my-2 whitespace-pre-wrap">{wire.invoice.content_text}</p>
                <Link className="text-accent underline" href={`/members/${wire.invoice.subject_ref}#${wire.invoice.id}`}>
                  Open company file
                </Link>
              </details>
            </dd>
          </div>
        )}
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-muted">Bank decision</dt>
          <dd>
            {ex.outcome ? (
              <>
                <span className="font-medium">{ex.outcome === 'approve' ? 'Exception approved' : 'Declined'}</span>
                {' · '}<Who tokenId={ex.decided_by} />{' · '}{formatWhen(ex.decided_at)}
                {ex.decision_reason && <div className="text-ink-muted">Reason: <span className="whitespace-pre-wrap">{ex.decision_reason}</span></div>}
              </>
            ) : <span className="text-ink-soft">{ex.recommendation ? 'Waiting for the bank' : 'After the recommendation'}</span>}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * The next staff step on a held wire, if the signed-in seat takes it:
 * recommend (TFE) when there is no recommendation yet, decide (bank) after.
 */
export function WireActions({ wire, onDone }) {
  return <Acting onDone={onDone}>{(props) => <WireActionsBody wire={wire} {...props} />}</Acting>;
}

/** Runs a staff action and says what happened when it fails. */
function Acting({ onDone, children }) {
  // A failed save may still have recorded something (the core records the
  // decision before it moves the wire), so a failure reloads the wire and the
  // message stays above whatever the reloaded state shows next.
  // `reloaded` false: the follow-up read failed too, so what the core recorded
  // is unknown and no action built on the old state is offered.
  // A save that worked but whose reload failed is the same unknown: the
  // screen still shows the wire as it was before the save.
  const [failure, setFailure] = useState(null); // { message, reloaded, saved }
  const failed = async (message) => {
    const reloaded = (await onDone?.()) !== false;
    setFailure({ message, reloaded, saved: false });
  };
  const saved = async () => {
    const reloaded = (await onDone?.()) !== false;
    setFailure(reloaded ? null : { message: '', reloaded: false, saved: true });
  };
  return (
    <>
      {failure && (
        <p className="mb-2 text-sm text-rose-700" role="alert">
          {failure.saved
            ? 'Saved, but the wire could not be reloaded, so this screen may be out of date. Reload the page before acting again.'
            : <>Could not save: {failure.message.replace(/[.\s]*$/, '.')}{' '}
              {failure.reloaded
                ? 'The wire was reloaded to show what the core recorded.'
                : 'The wire could not be reloaded either, so what the core recorded is unknown. Reload the page before acting again.'}</>}
        </p>
      )}
      {failure && !failure.reloaded ? null : children({ onDone: saved, onFailed: failed })}
    </>
  );
}

function WireActionsBody({ wire, onDone, onFailed }) {
  const { can } = useSession();
  const [choice, setChoice] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const ex = wire.limit_exception ?? {};
  if (ex.outcome && ['pending_approval', 'in_review'].includes(wire.status)) {
    return <UnfinishedDecision wire={wire} onDone={onDone} onFailed={onFailed} />;
  }
  if (wire.status !== 'in_review') return null;
  const step = !ex.recommendation ? 'recommend' : 'decide';
  const allowed = can(step === 'recommend' ? 'wire.recommend' : 'wire.decide');
  if (!allowed) {
    return (
      <p className="text-sm text-ink-muted" data-testid="wire-next-step">
        {step === 'recommend' ? 'Next: a TFE analyst recommends release or decline.' : 'Next: the bank decides the exception.'}
      </p>
    );
  }
  const options = step === 'recommend'
    ? [['release', 'Recommend release'], ['decline', 'Recommend decline']]
    : [['approve', 'Approve exception'], ['decline', 'Decline wire']];

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (step === 'recommend') await recommendWire(wire.id, choice, reason, invoiceId || undefined);
      else await decideWire(wire.id, choice, reason);
      setChoice('');
      setReason('');
      await onDone?.();
    } catch (err) {
      setChoice('');
      await onFailed?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-line px-4 py-3" aria-label={step === 'recommend' ? 'Recommend' : 'Decide the exception'}>
      <div className="text-sm font-semibold">{step === 'recommend' ? 'Your recommendation' : "The bank's decision"}</div>
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {options.map(([value, label]) => (
          <label key={value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-1 ${choice === value ? 'border-accent bg-[#edf3ff] font-medium' : 'border-line'}`}>
            <input type="radio" name={`choice-${wire.id}`} value={value} checked={choice === value} onChange={() => setChoice(value)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
      {step === 'recommend' && wire.invoice && (
        <label className="block text-sm">
          <span className="text-ink-muted">Invoice</span>
          <select aria-label="Invoice" required={choice === 'release'} value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm">
            <option value="">{choice === 'release' ? 'Select the invoice you reviewed' : 'No invoice cited'}</option>
            <option value={wire.invoice.id}>{wire.invoice.attached}</option>
          </select>
        </label>
      )}
      <label className="block text-sm">
        <span className="text-ink-muted">Reason (kept on the wire)</span>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} required className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm" />
      </label>
      <button type="submit" disabled={busy || !choice || !reason.trim()} className={buttonClass.primary}>
        {busy ? 'Saving…' : step === 'recommend' ? 'Record recommendation' : 'Record decision'}
      </button>
    </form>
  );
}

const CHOICES = {
  approve: 'Approve again',
  decline: 'Decline wire',
  cancel: 'Cancel wire',
};

/** Choose, say why, send. One choice needs no choosing. */
function ReasonForm({ name, label, options, submit, act, onDone, onFailed, children }) {
  const [choice, setChoice] = useState(options.length === 1 ? options[0] : '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await act(choice, reason);
      await onDone?.();
    } catch (err) {
      await onFailed?.(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={send} className="space-y-3 rounded-lg border border-line px-4 py-3" aria-label={label}>
      {children}
      {options.length > 1 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
          {options.map((value) => (
            <label key={value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-1 ${choice === value ? 'border-accent bg-[#edf3ff] font-medium' : 'border-line'}`}>
              <input type="radio" name={name} value={value} checked={choice === value} onChange={() => setChoice(value)} className="sr-only" />
              {CHOICES[value]}
            </label>
          ))}
        </div>
      )}
      <label className="block text-sm">
        <span className="text-ink-muted">Reason (only bank and TFE staff can read it)</span>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} required className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm" />
      </label>
      <button type="submit" disabled={busy || !choice || !reason.trim()} className={buttonClass.primary}>
        {busy ? 'Working…' : submit}
      </button>
    </form>
  );
}

const clock = (at) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Reads the wire again. The core's answer changes with time, not only with a save. */
function CheckAgain({ onDone }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy} className={buttonClass.secondary}
      onClick={async () => { setBusy(true); await onDone?.(); setBusy(false); }}>
      {busy ? 'Checking…' : 'Check again'}
    </button>
  );
}

/**
 * The bank decided a limit exception, but the wire did not move on. What can
 * be done now comes from the core (`staff_actions`), never from this screen's
 * own reading of the status.
 */
function UnfinishedDecision({ wire, onDone, onFailed }) {
  const { can } = useSession();
  const a = wire.staff_actions;
  const stopping = a?.situation === 'closing_unfinished' || wire.limit_exception.outcome === 'decline';
  const what = stopping
    ? 'The bank decided to stop this wire, but giving back what may be set aside for it did not finish. It cannot be sent.'
    : 'The bank approved the exception, but setting the money aside did not finish, so the wire has not moved on. Nothing was sent.';
  if (!a) return <p className="text-sm text-ink-muted" data-testid="wire-next-step">{what}</p>;
  if (a.wait) {
    return (
      <div className="space-y-3 text-sm" data-testid="wire-next-step">
        <p>The bank&rsquo;s decision is recorded and an attempt to act on it may still be running. Nothing else can be done until {clock(a.retry_at)}.</p>
        <CheckAgain onDone={onDone} />
      </div>
    );
  }
  const allowed = can('wire.decide') ? a.allowed : [];
  if (!allowed.length) {
    return (
      <p className="text-sm text-ink-muted" data-testid="wire-next-step">
        {what} {stopping ? 'Next: a bank reviewer finishes stopping it.' : 'Next: a bank reviewer approves it again, declines it or cancels it.'}
      </p>
    );
  }
  if (stopping) return <FinishStopping wire={wire} onDone={onDone} onFailed={onFailed}>{what}</FinishStopping>;
  return (
    <ReasonForm name={`unfinished-${wire.id}`} label="What the bank does next" options={allowed}
      submit={allowed.length === 1 ? CHOICES[allowed[0]] : 'Record decision'} onDone={onDone} onFailed={onFailed}
      act={(choice, reason) => (choice === 'cancel' ? cancelWire(wire.id, reason) : decideWire(wire.id, choice, reason))}>
      <div className="space-y-1 text-sm">
        <p>{what}</p>
        <p className="text-ink-muted">
          {allowed.includes('approve')
            ? 'Approving again tries once more to set the money aside. Declining or canceling stops the wire and gives back anything held for it.'
            : 'You prepared or recommended this wire, so another bank reviewer has to approve or decline it. You can cancel it, which gives back anything held for it.'}
        </p>
      </div>
    </ReasonForm>
  );
}

/** Finishes what the bank already decided. The core keeps the first reason, so none is asked for. */
function FinishStopping({ wire, submit = 'Finish stopping it', onDone, onFailed, children }) {
  const [busy, setBusy] = useState(false);
  async function finish() {
    setBusy(true);
    try {
      await cancelWire(wire.id, 'Finishing the recorded decision');
      await onDone?.();
    } catch (err) {
      await onFailed?.(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 rounded-lg border border-line px-4 py-3 text-sm">
      <p>{children} The recorded decision and its reason stay as they are.</p>
      <button type="button" onClick={finish} disabled={busy} className={buttonClass.primary}>
        {busy ? 'Finishing…' : submit}
      </button>
    </div>
  );
}

/**
 * Sending started, money came back from the program banks, and then it
 * stopped. The bank can undo it once the core says so. It never sends.
 */
export function InterruptedRelease({ wire, onDone }) {
  const { can } = useSession();
  const a = wire.staff_actions;
  if (a?.situation !== 'release_interrupted') return null;
  const reviewer = can('wire.decide');
  const canUndo = reviewer && a.allowed.includes('undo');
  const why = {
    running: `The last attempt may still be running, so it is too early to undo it. Check again after ${clock(a.retry_at)}.`,
    unknown: 'The ledger cannot say yet whether the payment went out, so it cannot be undone. Check again in a minute.',
    paid: 'The ledger shows the payment went out, so it can no longer be undone. Sending the wire again finishes its record and does not pay twice.',
  }[a.wait];
  const where = (
    <>
      {formatCents(a.to_operating_cents)} will be in the client&rsquo;s operating account.
      {a.placed_cents > 0 && <> {formatCents(a.placed_cents)} stays at the program banks.</>}
    </>
  );
  return (
    <Panel title="Sending has not finished">
      <div className="space-y-3 px-5 py-4 text-sm [overflow-wrap:anywhere]">
        <p>
          {a.undo_started
            ? 'The bank started to undo this release and that has not finished. The wire can no longer be sent.'
            : a.wait === 'paid' ? 'Sending this wire stopped before its record was finished.'
              : 'Sending this wire started but has not finished. The money for it is still set aside.'}
        </p>
        {why && <p className="font-medium text-amber-800" data-testid="undo-wait">{why}</p>}
        {!why && !canUndo && <p className="text-ink-muted">Next: {a.undo_started ? 'a bank reviewer finishes the undo.' : 'the client sends it again, or a bank reviewer undoes it.'}</p>}
        <Acting onDone={onDone}>
          {(props) => (canUndo && a.undo_started ? (
            <FinishStopping wire={wire} submit="Finish returning the money" {...props}>{where}</FinishStopping>
          ) : canUndo ? (
            <ReasonForm key={wire.id} name={`undo-${wire.id}`} label="Undo the release" options={['undo']} submit="Undo and return the money"
              act={(_, reason) => cancelWire(wire.id, reason)} {...props}>
              <div className="space-y-1">
                <p className="font-medium">If you undo it, nothing is sent to {beneficiaryName(wire)} and the wire is canceled.</p>
                <p>{where}</p>
              </div>
            </ReasonForm>
          ) : a.wait ? <CheckAgain {...props} /> : null)}
        </Acting>
      </div>
    </Panel>
  );
}

const PARTY = { bank: 'The bank', operations: 'TFE operations', partner: "The client's platform", client: 'The client' };
/** Who stopped the wire, or null when the core did or did not say. */
export const stoppedBy = (wire) => PARTY[wire.closed_by_party] ?? null;

/** Wires in a table: date, payee, amount, status, second approver, link. */
export function WireTable({ wires, showAccount = false }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-ink-muted">
          <tr className="border-b border-line">
            <th scope="col" className="px-5 py-2.5 font-medium">Date</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Payee</th>
            {showAccount && <th scope="col" className="px-4 py-2.5 font-medium">From account</th>}
            <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Second approver</th>
            <th scope="col" className="px-5 py-2.5 text-right font-medium" title="The amount the wire was prepared for. A partial settlement can move less.">Amount prepared</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {wires.map((w) => (
            <tr key={w.id} className="align-top">
              <td className="whitespace-nowrap px-5 py-3">{formatWhen(w.created_at)}</td>
              <td className="px-4 py-3">
                <Link href={`/wires/${w.id}`} className="font-medium text-accent hover:text-accent-deep">{beneficiaryName(w)}</Link>
                {w.limit_exception && <div className="text-xs text-ink-muted">Limit exception{w.limit_exception.outcome ? `: ${w.limit_exception.outcome === 'approve' ? 'approved' : 'declined'}` : ''}</div>}
              </td>
              {showAccount && (
                <td className="px-4 py-3">
                  {w.account_id ? <Link href={`/accounts/${w.account_id}`} className="font-mono text-xs text-accent">{w.account_id}</Link> : '—'}
                </td>
              )}
              <td className="px-4 py-3"><WireStatusPill status={w.status} /></td>
              <td className="px-4 py-3 text-ink-muted">{dualControlText(w) ?? '—'}</td>
              <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">{formatCents(w.amount_cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
